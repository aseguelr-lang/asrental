"""Prueba de carga corta contra el servicio publicado. Solo usa la biblioteca estándar.

Uso: python eval/prueba_carga.py URL [--usuarios 20] [--segundos 30] [--turnos 12]

Primero mide las lecturas con usuarios simultáneos y después el asistente, de a 3 turnos. Los turnos se mantienen
bajo el límite por minuto del servicio.
"""

import argparse
import http.client
import json
import math
import time
import urllib.parse
import uuid
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

LECTURAS = ["/api/panel", "/api/propiedades", "/api/cobros", "/api/cobranza"]
PREGUNTAS = [
    "¿Cuánto debe Tomás Herrera y corresponde multa?",
    "¿A quién debería cobrarle primero y por qué?",
    "¿Cuándo vence el contrato de Los Leones?",
    "¿Con cuántos días de anticipación se avisa el término?",
]


class Cliente:
    """Reutiliza la conexión entre solicitudes, como un navegador."""

    def __init__(self, base: str):
        self.host = urllib.parse.urlsplit(base).netloc
        self.con = http.client.HTTPSConnection(self.host, timeout=60)

    def pedir(self, ruta: str, cuerpo: dict | None = None) -> dict:
        """Mide hasta el último byte. En el chat también mide el primer texto y exige el evento final."""
        inicio, primero, completo = time.perf_counter(), None, cuerpo is None
        try:
            self.con.request(
                "POST" if cuerpo else "GET",
                ruta,
                json.dumps(cuerpo).encode() if cuerpo else None,
                {"Content-Type": "application/json"},
            )
            r = self.con.getresponse()
            for linea in r:
                if primero is None and b'"tipo": "texto"' in linea:
                    primero = time.perf_counter() - inicio
                completo = completo or b'"tipo": "fin"' in linea
            resultado = "ok" if r.status == 200 and completo else f"http {r.status}"
        except (OSError, http.client.HTTPException) as e:
            resultado = type(e).__name__
            self.con.close()
        return {
            "ms": (time.perf_counter() - inicio) * 1000,
            "primero": primero,
            "ok": resultado == "ok",
            "resultado": resultado,
        }


def resumen(filas: list[dict], segundos: float) -> dict:
    buenas = sorted(f["ms"] for f in filas if f["ok"])

    def p(x: float) -> int | None:
        return round(buenas[max(0, math.ceil(x * len(buenas)) - 1)]) if buenas else None

    return {
        "solicitudes": len(filas),
        "por_segundo": round(len(filas) / segundos, 1),
        "exito": round(len(buenas) / len(filas), 4),
        "fallas": dict(Counter(f["resultado"] for f in filas if not f["ok"])),
        "p50_ms": p(0.5),
        "p95_ms": p(0.95),
        "maximo_ms": p(1),
    }


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("url")
    a.add_argument("--usuarios", type=int, default=20)
    a.add_argument("--segundos", type=int, default=30)
    a.add_argument("--turnos", type=int, default=12)
    o = a.parse_args()
    base = o.url.rstrip("/")
    Cliente(base).pedir("/api/health")  # Despierta la instancia: el arranque en frío no se mezcla con la carga.

    limite = time.perf_counter() + o.segundos

    def usuario(n: int) -> list[dict]:
        filas, cliente = [], Cliente(base)
        while time.perf_counter() < limite:
            filas.append(cliente.pedir(LECTURAS[(n + len(filas)) % len(LECTURAS)]))
        return filas

    inicio = time.perf_counter()
    with ThreadPoolExecutor(o.usuarios) as hilos:
        lecturas = [f for filas in hilos.map(usuario, range(o.usuarios)) for f in filas]
    salida = {
        "fecha": datetime.now(UTC).isoformat(timespec="seconds"),
        "usuarios": o.usuarios,
        "lecturas": resumen(lecturas, time.perf_counter() - inicio),
    }

    inicio = time.perf_counter()
    with ThreadPoolExecutor(3) as hilos:
        turnos = list(hilos.map(
            lambda n: Cliente(base).pedir(
                "/api/chat",
                {"sesion_id": f"carga-{uuid.uuid4()}", "mensaje": PREGUNTAS[n % len(PREGUNTAS)]},
            ),
            range(o.turnos),
        ))
    primeros = sorted(t["primero"] for t in turnos if t["primero"])
    salida["asistente"] = resumen(turnos, time.perf_counter() - inicio) | {
        "primer_texto_p50_ms": round(primeros[len(primeros) // 2] * 1000) if primeros else None
    }

    destino = Path(__file__).parent / "resultados/carga.json"
    destino.write_text(json.dumps(salida, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(salida, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
