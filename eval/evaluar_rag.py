"""Mide las 10 preguntas. Con --solo-recuperacion no usa el modelo: solo revisa si aparece el documento correcto."""

import argparse
import csv
import json
import re

from comun import RAIZ, RESULTADOS

from app import config, gemini
from app.almacen import Almacen
from app.main import Servicios, crear_app


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--solo-recuperacion", action="store_true")
    p.add_argument("--k", type=int, default=5)
    a = p.parse_args()
    with (RAIZ / "eval/preguntas_rag.csv").open(encoding="utf-8") as f:
        preguntas = list(csv.DictReader(f))
    llm = None if a.solo_recuperacion else gemini.crear()
    if llm is None and not a.solo_recuperacion:
        p.error("Falta GOOGLE_CLOUD_PROJECT. Usa --solo-recuperacion para medir sin modelo.")
    servicios = Servicios(llm, Almacen())
    if llm:
        from fastapi.testclient import TestClient

        cliente = TestClient(crear_app(servicios))
    filas = []
    for q in preguntas:
        docs = [f.documento for f in servicios.buscador.buscar(q["pregunta"], a.k)]
        fila = {"id": q["id"], "recuperado": q["documento_esperado"] in docs, "puesto": None}
        if fila["recuperado"]:
            fila["puesto"] = docs.index(q["documento_esperado"]) + 1
        if llm:
            r = cliente.post("/api/rag/consultar", json={"pregunta": q["pregunta"]}).json()
            citado = any(c["id"].startswith(q["documento_esperado"] + "#") for c in r.get("citas", []))
            contiene = bool(re.search(q["debe_contener"], r.get("respuesta", ""), re.I))
            fila |= {"respuesta": r.get("respuesta", r), "correcta": citado and contiene}
        filas.append(fila)
        print(json.dumps(fila, ensure_ascii=False))
    clave = "correcta" if llm else "recuperado"
    total = sum(f[clave] for f in filas)
    print(f"{clave}: {total}/{len(filas)}")
    RESULTADOS.mkdir(exist_ok=True)
    nombre = "rag.json" if llm else "rag_recuperacion_lexica.json"
    resumen = {"modelo": config.MODELO if llm else None, "k": a.k, "metrica": clave, "total": total, "filas": filas}
    (RESULTADOS / nombre).write_text(json.dumps(resumen, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0 if total >= 8 else 1


if __name__ == "__main__":
    raise SystemExit(main())
