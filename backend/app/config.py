import os
import re
from datetime import date
from pathlib import Path

RAIZ = Path(os.getenv("ASRENTAL_RAIZ", Path(__file__).resolve().parents[2]))
PROYECTO = os.getenv("GOOGLE_CLOUD_PROJECT", "")
UBICACION = os.getenv("GOOGLE_CLOUD_LOCATION", "global")
REDIS_URL = os.getenv("REDIS_URL", "")
REDIS_INDICE = os.getenv("REDIS_INDICE", "")  # Separa las claves cuando varias personas comparten la base.
MODELO = os.getenv("MODELO", "gemini-3.5-flash-lite")
MODELO_EVALUADOR = os.getenv("MODELO_EVALUADOR", MODELO)
MODELO_EMBEDDINGS = os.getenv("MODELO_EMBEDDINGS", "gemini-embedding-2")
FECHA_DEMO = date.fromisoformat(os.getenv("FECHA_DEMO", "2026-12-09"))
LIMITE_TOKENS_DIA = int(os.getenv("LIMITE_TOKENS_DIA", "500000"))
LIMITE_POR_MINUTO = int(os.getenv("LIMITE_POR_MINUTO", "20"))
CORS_ORIGINS = [o for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o]

# USD por millón de tokens (entrada, salida), endpoint global, desde el 01-01-2027.
PRECIOS = {
    "gemini-3.5-flash-lite": (0.30, 2.50),
    "gemini-3.8-flash": (1.50, 7.50),
}


def cargar_prompt(nombre: str, **valores: str) -> str:
    """Lee un prompt versionado, sin encabezado ni comentarios, y completa sus variables en una pasada."""
    texto = (RAIZ / "prompts" / f"{nombre}.md").read_text(encoding="utf-8")
    texto = re.sub(r"\A---\n.*?\n---\n", "", texto, flags=re.S)
    texto = re.sub(r"<!--.*?-->", "", texto, flags=re.S).strip()
    return re.sub(r"\{(\w+)\}", lambda m: str(valores.get(m[1], m[0])), texto)
