"""Genera las 3 imágenes de marca con las instrucciones de prompts/03_contenido.md."""

import os
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from google import genai
from google.genai import types

RAIZ = Path(__file__).resolve().parents[1]
MODELO = os.getenv("MODELO_IMAGENES", "gemini-3.1-flash-lite-image")
NOMBRES = ["portada", "cobranza-vacia", "comprobante"]


def main() -> None:
    bloque = re.search(r"IMAGENES\n(.*?)-->", (RAIZ / "prompts/03_contenido.md").read_text(encoding="utf-8"), re.S)[1]
    estilo, *escenas = [x for x in bloque.strip().splitlines() if x]
    # La cuota del modelo de imágenes es compartida: ante un 429 se reintenta con esperas crecientes.
    cliente = genai.Client(
        vertexai=True,
        project=os.environ["GOOGLE_CLOUD_PROJECT"],
        location="global",
        http_options=types.HttpOptions(retry_options=types.HttpRetryOptions(attempts=6, initial_delay=4, max_delay=30)),
    )

    def generar(par: tuple[str, str]) -> None:
        nombre, escena = par
        r = cliente.models.generate_content(
            model=MODELO,
            contents=f"{estilo}\nEscena: {escena.partition('. ')[2]}",
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")
            ),
        )
        imagen = next(p.inline_data for p in r.candidates[0].content.parts if p.inline_data and not p.thought)
        extension = {"image/png": "png", "image/jpeg": "jpg"}[imagen.mime_type]
        ruta = RAIZ / "assets" / f"{nombre}.{extension}"
        ruta.write_bytes(imagen.data)
        print(ruta.relative_to(RAIZ), len(imagen.data))

    with ThreadPoolExecutor(3) as grupo:
        list(grupo.map(generar, zip(NOMBRES, escenas, strict=True)))


if __name__ == "__main__":
    main()
