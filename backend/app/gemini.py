"""Única puerta al modelo. En Google Cloud se autentica con la cuenta de servicio, sin clave de API."""

from collections.abc import Iterator
from dataclasses import dataclass, field

from google import genai
from google.genai import types
from pydantic import BaseModel

from . import config


@dataclass
class Uso:
    entrada: int = 0
    salida: int = 0
    costo: float = 0.0

    def __iadd__(self, otro: "Uso") -> "Uso":
        self.entrada += otro.entrada
        self.salida += otro.salida
        self.costo += otro.costo
        return self


@dataclass
class Turno:
    contenido: types.Content
    llamadas: list[types.FunctionCall] = field(default_factory=list)
    uso: Uso = field(default_factory=Uso)


def medir(modelo: str, meta) -> Uso:
    if meta is None:
        return Uso()
    entrada = (meta.prompt_token_count or 0) + (meta.tool_use_prompt_token_count or 0)
    salida = (meta.candidates_token_count or 0) + (meta.thoughts_token_count or 0)
    p_entrada, p_salida = config.PRECIOS.get(modelo, (0.0, 0.0))
    return Uso(entrada, salida, (entrada * p_entrada + salida * p_salida) / 1_000_000)


class Gemini:
    def __init__(self):
        self.cliente = genai.Client(
            vertexai=True,
            project=config.PROYECTO,
            location=config.UBICACION,
            # Corta a los 20 s y reintenta: se midió una llamada colgada que alargó una respuesta a 83 s.
            http_options=types.HttpOptions(timeout=20_000, retry_options=types.HttpRetryOptions(attempts=3)),
        )

    def turno(self, contenidos: list, sistema: str, funciones: list) -> Iterator[str | Turno]:
        """Entrega texto a medida que llega y, al final, el turno completo."""
        partes, llamadas, meta = [], [], None
        flujo = self.cliente.models.generate_content_stream(
            model=config.MODELO,
            contents=contenidos,
            config=types.GenerateContentConfig(
                system_instruction=sistema,
                tools=[types.Tool(function_declarations=funciones)] if funciones else None,
                automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
            ),
        )
        for trozo in flujo:
            meta = trozo.usage_metadata or meta
            contenido = trozo.candidates[0].content if trozo.candidates else None
            for parte in (contenido.parts if contenido else None) or []:
                # Las partes se devuelven intactas: llevan la firma de razonamiento que pide Gemini 3.
                partes.append(parte)
                if parte.function_call:
                    llamadas.append(parte.function_call)
                elif parte.text and not parte.thought:
                    yield parte.text
        yield Turno(types.Content(role="model", parts=partes), llamadas, medir(config.MODELO, meta))

    def estructurado[T: BaseModel](
        self, instruccion: str, esquema: type[T], modelo: str = "", imagen: tuple[bytes, str] | None = None
    ) -> tuple[T, Uso]:
        modelo = modelo or config.MODELO
        partes = [types.Part.from_text(text=instruccion)]
        if imagen:
            partes.append(types.Part.from_bytes(data=imagen[0], mime_type=imagen[1]))
        r = self.cliente.models.generate_content(
            model=modelo,
            contents=[types.Content(role="user", parts=partes)],
            config=types.GenerateContentConfig(
                response_mime_type="application/json", response_json_schema=esquema.model_json_schema()
            ),
        )
        return esquema.model_validate_json(r.text or ""), medir(modelo, r.usage_metadata)

    def embeddings(self, textos: list[str]) -> list[list[float]]:
        # Un Content por texto: si van juntos, el modelo entrega un solo vector combinado.
        r = self.cliente.models.embed_content(
            model=config.MODELO_EMBEDDINGS,
            contents=[types.Content(parts=[types.Part.from_text(text=t)]) for t in textos],
            config=types.EmbedContentConfig(output_dimensionality=768),
        )
        if len(r.embeddings) != len(textos):
            raise RuntimeError("El modelo no entregó un vector por texto")
        return [e.values for e in r.embeddings]


def crear() -> Gemini | None:
    return Gemini() if config.PROYECTO else None
