import csv

import pytest

from app import config, main
from app.gemini import Uso
from app.modelos import Comprobante, RespuestaRag


def test_health(api):
    r = api.get("/api/health")
    assert r.status_code == 200
    assert r.json()["estado"] == "ok"


def test_panel_calcula_totales_y_comision_solo_sobre_arriendo(api):
    p = api.get("/api/panel").json()
    assert p["recaudado"] == 695000 + 350000
    assert p["atrasado"] == {"monto": 1150000, "cantidad": 3}
    assert p["comision"] == round((620000 + 300000) * 0.08)


def test_pago_parcial_y_sobrepago(api):
    pago = {"cobro_id": "c5", "monto": 25000, "fecha": "2026-12-09", "medio": "efectivo"}
    r = api.post("/api/pagos", json=pago)
    assert (r.status_code, r.json()["estado"], r.json()["saldo"]) == (201, "parcial", 400000)
    assert api.post("/api/pagos", json=pago | {"monto": 400001}).status_code == 400
    assert api.post("/api/pagos", json=pago | {"fecha": "2026-12-10"}).status_code == 400


def test_gestion_aparece_primero_en_cobranza(api):
    api.post("/api/gestiones", json={"cobro_id": "c2", "tipo": "llamada", "detalle": "Paga el viernes"})
    tomas = next(c for c in api.get("/api/cobranza").json()["morosos"] if c["id"] == "c2")
    assert tomas["gestiones"][0]["detalle"] == "Paga el viernes"


def test_comprobante(api, modelo):
    modelo.salidas.append(Comprobante(
        es_comprobante=True, monto=425000, fecha="2026-12-09", medio="transferencia", pagador=None, numero_operacion="1"
    ))
    assert api.post("/api/comprobantes/leer", files={"imagen": ("a.png", b"x", "image/png")}).json()["monto"] == 425000
    assert api.post("/api/comprobantes/leer", files={"imagen": ("a.pdf", b"x", "application/pdf")}).status_code == 415


def test_rag_descarta_citas_que_no_se_recuperaron(api, modelo):
    ruta, pregunta = "/api/rag/consultar", {"pregunta": "¿Cuál es el tope de la multa por atraso?"}
    modelo.salidas.append(
        RespuestaRag(respuesta="10%", citas=["04-multas-por-atraso#2", "99-falso#1"], encontrada=True)
    )
    assert [c["id"] for c in api.post(ruta, json=pregunta).json()["citas"]] == ["04-multas-por-atraso#2"]
    modelo.salidas.append(RespuestaRag(respuesta="Invento", citas=["99-falso#1"], encontrada=True))
    assert api.post(ruta, json=pregunta).json()["encontrada"] is False


def test_limites_de_gasto(api, servicios, monkeypatch):
    monkeypatch.setattr(config, "LIMITE_POR_MINUTO", 0)
    assert api.post("/api/rag/consultar", json={"pregunta": "multa"}).status_code == 429
    monkeypatch.setattr(config, "LIMITE_POR_MINUTO", 99)
    servicios.almacen.sumar_tokens(config.LIMITE_TOKENS_DIA)
    assert api.post("/api/rag/consultar", json={"pregunta": "multa"}).status_code == 429
    servicios.llm = None
    assert api.post("/api/rag/consultar", json={"pregunta": "multa"}).status_code == 503


def test_prompt_no_reemplaza_variables_dentro_de_los_valores():
    texto = config.cargar_prompt("06_evaluacion", pregunta="{respuesta}", evidencia="", respuesta="ok")
    assert "<pregunta>{respuesta}</pregunta>" in texto
    assert "IMAGENES" not in config.cargar_prompt("03_contenido", canal="whatsapp", cobro="{}")


def test_base_de_conocimiento():
    docs = {f.documento for f in main.Buscador(main.almacen_mod.Almacen()).fragmentos}
    assert len(docs) >= 15
    with (config.RAIZ / "eval/preguntas_rag.csv").open(encoding="utf-8") as f:
        assert {q["documento_esperado"] for q in csv.DictReader(f)} <= docs


@pytest.mark.parametrize("ruta", ["/api/propiedades", "/api/propiedades/p2", "/api/cobros"])
def test_lecturas(api, ruta):
    assert api.get(ruta).status_code == 200


def test_entrega_un_documento_y_404_si_no_existe(api):
    d = api.get("/api/documentos/16-contrato-irarrazaval-1104").json()
    assert "Tomás Herrera" in d["titulo"] and d["secciones"]
    assert api.get("/api/documentos/no-existe").status_code == 404


def test_el_borrador_recibe_montos_y_fechas_legibles(api, modelo, monkeypatch):
    pedidos = []

    def redactar(instruccion, esquema, modelo="", imagen=None):
        pedidos.append(instruccion)
        return esquema(mensaje="Hola"), Uso(1, 1, 0)

    monkeypatch.setattr(modelo, "estructurado", redactar)
    assert api.post("/api/recordatorios/borrador", json={"cobro_id": "c2"}).json() == {"mensaje": "Hola"}
    assert "$532.000" in pedidos[0] and "5 de diciembre" in pedidos[0]


def test_rechaza_un_pago_con_el_ano_equivocado(api):
    pago = {"cobro_id": "c2", "monto": 1000, "fecha": "2019-12-05", "medio": "efectivo"}
    assert api.post("/api/pagos", json=pago).status_code == 400
    assert api.post("/api/pagos", json=pago | {"fecha": "2026-11-28"}).status_code == 201
