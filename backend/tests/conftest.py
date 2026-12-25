import pytest
from fastapi.testclient import TestClient
from google.genai import types

from app.almacen import Almacen
from app.gemini import Turno, Uso
from app.main import Servicios, crear_app
from app.modelos import Evaluacion


class ModeloGuionado:
    """Reemplaza a Gemini en las pruebas: entrega respuestas escritas, en orden."""

    def __init__(self):
        self.turnos, self.salidas, self.recibidos = [], [], []

    def dice(self, texto):
        self.turnos.append((texto, []))

    def llama(self, nombre, **args):
        self.turnos.append(("", [types.FunctionCall(id="1", name=nombre, args=args)]))

    def turno(self, contenidos, sistema, funciones):
        self.recibidos.append(list(contenidos))
        texto, llamadas = self.turnos.pop(0)
        if texto:
            yield texto
        partes = [types.Part(function_call=x) for x in llamadas] or [types.Part(text=texto)]
        yield Turno(types.Content(role="model", parts=partes), llamadas, Uso(100, 10, 0.001))

    def estructurado(self, instruccion, esquema, modelo="", imagen=None):
        if self.salidas:
            return self.salidas.pop(0), Uso(50, 5, 0.0005)
        assert esquema is Evaluacion
        return Evaluacion(aprobada=True, problemas=[]), Uso(50, 5, 0.0005)

    def embeddings(self, textos):
        raise RuntimeError("sin embeddings en pruebas")


@pytest.fixture
def modelo():
    return ModeloGuionado()


@pytest.fixture
def servicios(modelo):
    s = Servicios(modelo, Almacen())
    return s


@pytest.fixture
def api(servicios):
    return TestClient(crear_app(servicios))
