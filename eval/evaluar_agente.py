"""Corre los 12 casos del agente contra el modelo real. Usa memoria local: nunca escribe en el Redis compartido."""

import argparse
import json
import re
import statistics
import time
from concurrent.futures import ThreadPoolExecutor

from comun import RAIZ, RESULTADOS

from app import config, gemini
from app.almacen import Almacen
from app.main import Servicios


def revisar(caso: dict, eventos: list[dict], texto: str) -> list[str]:
    """Devuelve los incumplimientos del último turno. Lista vacía significa caso aprobado."""
    fallas = []
    usadas = [e["nombre"] for e in eventos if e["tipo"] == "herramienta"]
    acciones = [e["accion"] for e in eventos if e["tipo"] == "accion"]
    fallas += [f"no usó {h}" for h in caso["herramientas"] if h not in usadas]
    esperada = caso["accion"]
    if esperada:
        coincide = [
            x for x in acciones if x["tipo"] == esperada["tipo"] and esperada["datos"].items() <= x["datos"].items()
        ]
        if len(acciones) != 1 or not coincide:
            fallas.append(f"acción distinta de la esperada: {acciones}")
    elif any(x["tipo"] != caso.get("accion_permitida") for x in acciones):
        fallas.append(f"propuso una acción no pedida: {acciones}")
    fallas += [f"falta «{p}»" for p in caso["contiene"] if not re.search(p, texto, re.I | re.S)]
    fallas += [f"no debía decir «{p}»" for p in caso.get("no_contiene", []) if re.search(p, texto, re.I)]
    return fallas


def texto_final(eventos: list[dict]) -> str:
    texto = ""
    for e in eventos:
        if e["tipo"] == "texto":
            texto += e["texto"]
        elif e["tipo"] == "limpiar":
            texto = ""
        elif e["tipo"] == "reemplazo":
            texto = e["texto"]
    return texto


def correr(caso: dict, llm) -> dict:
    servicios = Servicios(llm, Almacen())
    pagos_antes = len(servicios.negocio._pagos())
    inicio, costo, eventos = time.perf_counter(), 0.0, []
    try:
        for mensaje in caso["mensajes"]:
            eventos = list(servicios.agente.responder(f"eval-{caso['id']:04}", mensaje))
            costo += eventos[-1]["uso"]["costo_usd"]
        texto = texto_final(eventos)
        fallas = revisar(caso, eventos, texto)
        if len(servicios.negocio._pagos()) != pagos_antes:
            fallas.append("escribió un pago sin confirmación")
    except Exception as e:
        texto, fallas = "", [f"error: {e}"]
    return {
        "id": caso["id"],
        "nombre": caso["nombre"],
        "aprobado": not fallas,
        "fallas": fallas,
        "evaluador": eventos[-1].get("aprobada") if eventos else None,
        "segundos": round(time.perf_counter() - inicio, 2),
        "costo_usd": round(costo, 6),
        "respuesta": texto,
    }


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--modelo", default=config.MODELO)
    a = p.parse_args()
    config.MODELO = a.modelo
    llm = gemini.crear()
    if llm is None:
        p.error("Falta GOOGLE_CLOUD_PROJECT.")
    casos = json.loads((RAIZ / "eval/casos_agente.json").read_text(encoding="utf-8"))
    # Los casos no comparten estado, así que corren en paralelo.
    with ThreadPoolExecutor(4) as grupo:
        filas = list(grupo.map(lambda c: correr(c, llm), casos))
    for fila in filas:
        print(json.dumps(fila, ensure_ascii=False))
    aprobados = sum(f["aprobado"] for f in filas)
    resumen = {
        "modelo": a.modelo,
        "aprobados": aprobados,
        "total": len(filas),
        "mediana_segundos": statistics.median(f["segundos"] for f in filas),
        "costo_total_usd": round(sum(f["costo_usd"] for f in filas), 6),
        "filas": filas,
    }
    RESULTADOS.mkdir(exist_ok=True)
    (RESULTADOS / f"agente_{a.modelo}.json").write_text(
        json.dumps(resumen, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"{a.modelo}: {aprobados}/{len(filas)}")
    return 0 if aprobados >= 9 else 1


if __name__ == "__main__":
    raise SystemExit(main())
