from app.metricas import percentil

SESION = "sesion-de-prueba"


def test_percentil():
    assert percentil([], 0.95) is None
    assert percentil([30, 10, 20], 0.5) == 20
    assert percentil(list(range(1, 101)), 0.95) == 95


def test_resume_las_cuatro_senales(api, modelo):
    api.get("/api/panel")
    modelo.dice("Hola.")
    api.post("/api/chat", json={"sesion_id": SESION, "mensaje": "hola"})
    api.post("/api/chat", json={"sesion_id": SESION, "mensaje": "falla"})  # el modelo de prueba no tiene más turnos
    m = api.get("/api/metricas").json()
    assert m["errores"]["con_error"] == 1
    assert m["costo"] == {"total_usd": 0.001, "por_turno_usd": 0.001, "turnos": 1}
    assert m["tokens"]["entrada"] == 100
    assert m["latencia"]["asistente_p95_ms"] is not None


def test_reiniciar_demo(api):
    api.post("/api/pagos", json={"cobro_id": "c5", "monto": 1000, "fecha": "2026-12-09", "medio": "efectivo"})
    api.post("/api/demo/reiniciar")
    c5 = next(c for c in api.get("/api/cobros").json() if c["id"] == "c5")
    assert c5["pagado"] == 0
