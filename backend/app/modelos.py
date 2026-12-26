from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

Medio = Literal["transferencia", "deposito", "efectivo", "cheque"]
TipoGestion = Literal["whatsapp", "llamada", "correo", "compromiso", "nota"]
EstadoCobro = Literal["pagado", "parcial", "pendiente", "atrasado"]


# Entradas de la API y argumentos de las herramientas del agente
class PagoNuevo(BaseModel):
    cobro_id: str = Field(description="Id del cobro, por ejemplo c2")
    monto: int = Field(gt=0, description="Pesos chilenos, entero sin puntos")
    fecha: date = Field(description="Fecha del pago, AAAA-MM-DD")
    medio: Medio
    nota: str = Field(default="", max_length=300)


class GestionNueva(BaseModel):
    cobro_id: str = Field(description="Id del cobro, por ejemplo c2")
    tipo: TipoGestion
    detalle: str = Field(min_length=3, max_length=600, description="Mensaje o resumen de la gestión")


class BuscarDocumentos(BaseModel):
    consulta: str = Field(min_length=2, max_length=300, description="Qué regla, política o cláusula buscar")


class ConsultarCobros(BaseModel):
    estado: EstadoCobro | None = Field(default=None, description="Omitir para ver todos")
    arrendatario: str | None = Field(default=None, description="Nombre o parte del nombre")


class VerPropiedad(BaseModel):
    busqueda: str = Field(min_length=2, max_length=120, description="Dirección, id o nombre de una persona")


class Pregunta(BaseModel):
    sesion_id: str = Field(pattern=r"^[A-Za-z0-9-]{8,64}$")
    mensaje: str = Field(min_length=1, max_length=1000)


class Consulta(BaseModel):
    pregunta: str = Field(min_length=2, max_length=500)


class SesionRef(BaseModel):
    sesion_id: str = Field(pattern=r"^[A-Za-z0-9-]{8,64}$")


class RecordatorioPedido(BaseModel):
    cobro_id: str
    canal: Literal["whatsapp", "correo"] = "whatsapp"


# Salidas estructuradas del modelo
class RespuestaRag(BaseModel):
    respuesta: str
    citas: list[str] = Field(description="Ids exactos de los fragmentos usados")
    encontrada: bool = Field(description="false si los fragmentos no responden la pregunta")


class Evaluacion(BaseModel):
    aprobada: bool
    problemas: list[str]


class Recordatorio(BaseModel):
    mensaje: str


class Comprobante(BaseModel):
    es_comprobante: bool
    monto: int | None
    fecha: str | None
    medio: Medio | None
    pagador: str | None
    numero_operacion: str | None
