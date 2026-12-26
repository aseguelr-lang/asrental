"""Agente con herramientas, confirmación humana para escribir y un evaluador de la respuesta."""

import json
import logging
import re
import uuid
from collections.abc import Iterator

from google.genai import types
from pydantic import BaseModel, ValidationError

from . import config
from .almacen import Almacen
from .gemini import Turno, Uso
from .modelos import BuscarDocumentos, ConsultarCobros, Evaluacion, GestionNueva, PagoNuevo, VerPropiedad
from .negocio import ErrorNegocio, Negocio
from .rag import Buscador

log = logging.getLogger("asrental")
MAX_PASOS = 6
CITA = re.compile(r"\b\d{2}-[a-z0-9-]+#\d+")  # Sin exigir corchetes: el modelo a veces agrupa [a#1, b#2].

HERRAMIENTAS: dict[str, tuple[type[BaseModel], str]] = {
    "buscar_documentos": (
        BuscarDocumentos,
        "Busca reglas, políticas y cláusulas de contratos. Devuelve fragmentos con id para citar.",
    ),
    "consultar_cobros": (
        ConsultarCobros,
        "Lista cobros con total, saldo, vencimiento, días de atraso, pagos y gestiones.",
    ),
    "ver_propiedad": (VerPropiedad, "Muestra la ficha de una propiedad: personas, contrato y cobros."),
    "proponer_gestion": (
        GestionNueva,
        "Deja lista para confirmar una gestión de cobranza, como un recordatorio. No la ejecuta.",
    ),
    "proponer_pago": (PagoNuevo, "Deja listo para confirmar el registro de un pago. No lo registra."),
}


def declaraciones() -> list[types.FunctionDeclaration]:
    return [
        types.FunctionDeclaration(name=n, description=d, parameters_json_schema=m.model_json_schema())
        for n, (m, d) in HERRAMIENTAS.items()
    ]


class Agente:
    def __init__(self, llm, almacen: Almacen, negocio: Negocio, buscador: Buscador):
        self.llm, self.almacen, self.negocio, self.buscador = llm, almacen, negocio, buscador

    def _ejecutar(self, sesion: str, nombre: str, args: dict) -> tuple[dict, dict | None]:
        """Devuelve el resultado para el modelo y, si corresponde, la acción que verá el corredor."""
        if nombre not in HERRAMIENTAS:
            return {"error": f"No existe la herramienta {nombre}"}, None
        try:
            datos = HERRAMIENTAS[nombre][0].model_validate(args)
            if nombre == "buscar_documentos":
                return {"fragmentos": [f.publico() for f in self.buscador.buscar(datos.consulta)]}, None
            if nombre == "consultar_cobros":
                return {"cobros": self.negocio.cobros(datos.estado, datos.arrendatario)}, None
            if nombre == "ver_propiedad":
                return {"propiedades": self.negocio.buscar_propiedades(datos.busqueda)}, None
            if nombre == "proponer_pago":
                cobro = self.negocio.validar_pago(datos)
            else:
                cobro = self.negocio.validar_gestion(datos)
        except ValidationError as e:
            detalle = [f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()]
            return {"error": "Argumentos inválidos", "detalle": detalle}, None
        except ErrorNegocio as e:
            return {"error": str(e)}, None
        accion = {
            "id": uuid.uuid4().hex,
            "tipo": nombre.removeprefix("proponer_"),
            "datos": datos.model_dump(mode="json"),
            "arrendatario": cobro["arrendatario"],
            "direccion": cobro["direccion"],
        }
        self.almacen.guardar_accion(sesion, accion)
        return {"estado": "pendiente_de_confirmacion", "propuesta": accion["datos"]}, accion

    def _evaluar(self, pregunta: str, evidencia: list[dict], respuesta: str) -> tuple[Evaluacion, Uso]:
        vistos = {f["id"] for e in evidencia for f in e["resultado"].get("fragmentos", [])}
        falsas = sorted(set(CITA.findall(respuesta)) - vistos)
        if falsas:
            return Evaluacion(aprobada=False, problemas=[f"Cita fragmentos no consultados: {falsas}"]), Uso()
        instruccion = config.cargar_prompt(
            "06_evaluacion",
            pregunta=pregunta,
            evidencia=json.dumps(evidencia, ensure_ascii=False),
            respuesta=respuesta,
        )
        return self.llm.estructurado(instruccion, Evaluacion, config.MODELO_EVALUADOR)

    def responder(self, sesion: str, mensaje: str) -> Iterator[dict]:
        sistema = config.cargar_prompt("01_system_prompt", fecha=self.negocio.hoy.isoformat())
        contenidos = [
            types.Content(role=t["rol"], parts=[types.Part.from_text(text=t["texto"])])
            for t in self.almacen.historial(sesion)
        ]
        contenidos.append(types.Content(role="user", parts=[types.Part.from_text(text=mensaje)]))
        uso, evidencia, usadas, texto = Uso(), [], [], ""
        try:
            for paso in range(MAX_PASOS):
                turno, texto = None, ""
                # En el último paso se retiran las herramientas para obligar a cerrar con una respuesta.
                funciones = declaraciones() if paso < MAX_PASOS - 1 else []
                for parte in self.llm.turno(contenidos, sistema, funciones):
                    if isinstance(parte, Turno):
                        turno = parte
                    else:
                        texto += parte
                        yield {"tipo": "texto", "texto": parte}
                uso += turno.uso
                if not turno.llamadas:
                    break
                if texto:
                    yield {"tipo": "limpiar"}  # Era un comentario previo a la herramienta, no la respuesta.
                contenidos.append(turno.contenido)
                respuestas = []
                for llamada in turno.llamadas:
                    yield {"tipo": "herramienta", "nombre": llamada.name}
                    args = dict(llamada.args or {})
                    resultado, accion = self._ejecutar(sesion, llamada.name, args)
                    usadas.append(llamada.name)
                    evidencia.append({"herramienta": llamada.name, "args": args, "resultado": resultado})
                    if accion:
                        yield {"tipo": "accion", "accion": accion}
                    respuestas.append(types.Part(function_response=types.FunctionResponse(
                        id=llamada.id, name=llamada.name, response=resultado
                    )))
                contenidos.append(types.Content(role="user", parts=respuestas))

            if not texto.strip():
                texto = "No pude completar la respuesta. Intenta preguntarlo de otra forma."
                yield {"tipo": "reemplazo", "texto": texto}

            aprobada = None
            if evidencia or re.search(r"\d", texto):
                evaluacion, u = self._evaluar(mensaje, evidencia, texto)
                uso += u
                if not evaluacion.aprobada:
                    texto, u = self._corregir(contenidos, sistema, texto, evaluacion.problemas)
                    uso += u
                    evaluacion, u = self._evaluar(mensaje, evidencia, texto)
                    uso += u
                    yield {"tipo": "reemplazo", "texto": texto}
                aprobada = evaluacion.aprobada
                yield {"tipo": "evaluacion", "aprobada": aprobada, "problemas": evaluacion.problemas}

            self.almacen.recordar(sesion, "user", mensaje)
            self.almacen.recordar(sesion, "model", texto)
            citas = [
                self.buscador.por_id[c].publico()
                for c in dict.fromkeys(CITA.findall(texto))
                if c in self.buscador.por_id
            ]
            yield {
                "tipo": "fin",
                "citas": citas,
                "herramientas": usadas,
                "aprobada": aprobada,
                "uso": {"entrada": uso.entrada, "salida": uso.salida, "costo_usd": round(uso.costo, 6)},
            }
        finally:
            # También cuenta lo gastado si el modelo falla o el usuario cierra la conexión.
            self.almacen.sumar_tokens(uso.entrada + uso.salida)

    def _corregir(self, contenidos: list, sistema: str, texto: str, problemas: list[str]) -> tuple[str, Uso]:
        pedido = (
            "Una revisión encontró estos problemas en tu respuesta:\n- " + "\n- ".join(problemas)
            + "\nEscribe la respuesta corregida completa, solo con la evidencia ya consultada."
        )
        mensajes = [
            *contenidos,
            types.Content(role="model", parts=[types.Part.from_text(text=texto)]),
            types.Content(role="user", parts=[types.Part.from_text(text=pedido)]),
        ]
        corregida, uso = "", Uso()
        for parte in self.llm.turno(mensajes, sistema, []):
            if isinstance(parte, Turno):
                uso = parte.uso
            else:
                corregida += parte
        return corregida.strip() or texto, uso

    def confirmar(self, sesion: str, accion_id: str) -> dict | None:
        accion = self.almacen.tomar_accion(sesion, accion_id)
        if accion is None:
            return None
        if accion["tipo"] == "pago":
            return {"tipo": "pago", "cobro": self.negocio.registrar_pago(PagoNuevo(**accion["datos"]))}
        gestion = self.negocio.registrar_gestion(GestionNueva(**accion["datos"]))
        return {"tipo": "gestion", "gestion": gestion}
