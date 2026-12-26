SESION = "sesion-de-prueba"


def correr(servicios, mensaje="hola"):
    return list(servicios.agente.responder(SESION, mensaje))


def de_tipo(eventos, tipo):
    return [e for e in eventos if e["tipo"] == tipo]


def proponer_pago(servicios, modelo, **cambios):
    datos = {"cobro_id": "c5", "monto": 425000, "fecha": "2026-12-09", "medio": "transferencia"} | cambios
    modelo.llama("proponer_pago", **datos)
    modelo.dice("Quedó listo para confirmar.")
    return correr(servicios)


def test_proponer_no_escribe_y_confirmar_escribe_una_sola_vez(servicios, modelo, api):
    accion = de_tipo(proponer_pago(servicios, modelo), "accion")[0]["accion"]
    assert servicios.negocio.cobro("c5")["saldo"] == 425000

    ruta = f"/api/acciones/{accion['id']}/confirmar"
    assert api.post(ruta, json={"sesion_id": "otra-sesion-1"}).status_code == 404
    assert api.post(ruta, json={"sesion_id": SESION}).status_code == 200
    assert servicios.negocio.cobro("c5")["estado"] == "pagado"
    assert api.post(ruta, json={"sesion_id": SESION}).status_code == 404
    assert len(servicios.almacen.listar("pagos")) == 1


def test_rechazar_descarta_la_propuesta(servicios, modelo, api):
    accion = de_tipo(proponer_pago(servicios, modelo), "accion")[0]["accion"]
    assert api.post(f"/api/acciones/{accion['id']}/rechazar", json={"sesion_id": SESION}).status_code == 200
    assert api.post(f"/api/acciones/{accion['id']}/confirmar", json={"sesion_id": SESION}).status_code == 404


def test_argumentos_invalidos_vuelven_al_modelo_sin_accion(servicios, modelo):
    for cambios in ({"monto": 900000}, {"cobro_id": "c99"}, {"medio": "bitcoin"}):
        assert not de_tipo(proponer_pago(servicios, modelo, **cambios), "accion")
        respuesta = modelo.recibidos[-1][-1].parts[0].function_response.response
        assert "error" in respuesta


def test_cita_inventada_se_corrige(servicios, modelo):
    modelo.llama("buscar_documentos", consulta="tope multa por atraso")
    modelo.dice("El tope es 10% [99-inventado#1].")
    modelo.dice("El tope es 10% [04-multas-por-atraso#2].")
    eventos = correr(servicios)
    assert de_tipo(eventos, "reemplazo")[0]["texto"].endswith("[04-multas-por-atraso#2].")
    assert [c["id"] for c in eventos[-1]["citas"]] == ["04-multas-por-atraso#2"]
    assert eventos[-1]["aprobada"] is True


def test_memoria_de_sesion_es_por_sesion(servicios, modelo):
    modelo.dice("Hola.")
    correr(servicios, "soy Andrés")
    modelo.dice("Hola de nuevo.")
    correr(servicios, "¿quién soy?")
    assert [c.parts[0].text for c in modelo.recibidos[-1]] == ["soy Andrés", "Hola.", "¿quién soy?"]
    assert servicios.almacen.historial("otra-sesion-1") == []


def test_ciclo_de_herramientas_tiene_limite(servicios, modelo):
    for _ in range(6):
        modelo.llama("consultar_cobros")
    eventos = correr(servicios)
    assert eventos[-1]["tipo"] == "fin"
    assert "No pude completar" in de_tipo(eventos, "reemplazo")[0]["texto"]


def test_suma_tokens_aunque_el_modelo_falle(servicios, modelo, api):
    modelo.llama("consultar_cobros")
    r = api.post("/api/chat", json={"sesion_id": SESION, "mensaje": "hola"})
    assert '"tipo": "error"' in r.text
    assert servicios.almacen.tokens_hoy() == 110


def test_reconoce_citas_agrupadas(servicios, modelo):
    modelo.llama("buscar_documentos", consulta="tope multa por atraso")
    modelo.dice("El tope es 10% [04-multas-por-atraso#1, 04-multas-por-atraso#2].")
    eventos = correr(servicios)
    assert [c["id"] for c in eventos[-1]["citas"]] == ["04-multas-por-atraso#1", "04-multas-por-atraso#2"]


def test_no_propone_recordar_un_cobro_pagado(servicios, modelo):
    args = {"cobro_id": "c1", "tipo": "whatsapp", "detalle": "Recordatorio de pago"}
    resultado, accion = servicios.agente._ejecutar("sesion-prueba", "proponer_gestion", args)
    assert accion is None
    assert "ya está pagado" in resultado["error"]
    resultado, accion = servicios.agente._ejecutar("sesion-prueba", "proponer_gestion", args | {"tipo": "nota"})
    assert accion
