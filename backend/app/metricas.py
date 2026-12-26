"""Resumen de las cuatro señales del tablero: latencia, tokens, errores y costo."""

import math
import time

from . import config
from .almacen import Almacen

# SLO: 95% de las lecturas bajo 1 s y 95% de los turnos del asistente bajo 15 s, con 99% sin error de servidor.
SLO = {"lecturas_p95_ms": 1000, "asistente_p95_ms": 15000, "exito": 0.99}


def percentil(valores: list[float], p: float) -> float | None:
    """Percentil por rango más cercano."""
    if not valores:
        return None
    orden = sorted(valores)
    return orden[max(0, math.ceil(p * len(orden)) - 1)]


def resumen(almacen: Almacen, horas: int = 24) -> dict:
    desde = time.time() - horas * 3600
    http = [m for m in almacen.listar("medicion:http") if m["t"] >= desde]
    modelo = [m for m in almacen.listar("medicion:modelo") if m["t"] >= desde]
    turnos = [m for m in modelo if m["ruta"] == "chat"]
    lecturas = [m["ms"] for m in http if m["metodo"] == "GET"]
    total = len(http) + len(turnos)
    errores = sum(m["estado"] >= 500 for m in http) + sum(m["error"] for m in turnos)
    exitosos = [m for m in turnos if not m["error"]]
    costo = sum(m["costo"] for m in modelo)
    por_hora: dict[int, dict] = {}
    for m in modelo:
        h = int(m["t"] // 3600 * 3600)
        fila = por_hora.setdefault(h, {"hora": h, "tokens": 0, "costo_usd": 0.0, "llamadas": 0})
        fila["tokens"] += m["entrada"] + m["salida"]
        fila["costo_usd"] += m["costo"]
        fila["llamadas"] += 1
    return {
        "horas": horas,
        "modelo": config.MODELO,
        "latencia": {
            "lecturas_p50_ms": percentil(lecturas, 0.5),
            "lecturas_p95_ms": percentil(lecturas, 0.95),
            "asistente_p50_ms": percentil([m["ms"] for m in exitosos], 0.5),
            "asistente_p95_ms": percentil([m["ms"] for m in exitosos], 0.95),
        },
        "tokens": {
            "entrada": sum(m["entrada"] for m in modelo),
            "salida": sum(m["salida"] for m in modelo),
            "hoy": almacen.tokens_hoy(),
            "tope_diario": config.LIMITE_TOKENS_DIA,
        },
        "errores": {"solicitudes": total, "con_error": errores, "exito": 1 - errores / total if total else None},
        "costo": {
            "total_usd": round(costo, 6),
            "por_turno_usd": round(sum(m["costo"] for m in exitosos) / len(exitosos), 6) if exitosos else None,
            "turnos": len(exitosos),
        },
        "slo": SLO,
        "por_hora": [por_hora[h] for h in sorted(por_hora)],
    }
