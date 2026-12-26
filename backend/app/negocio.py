"""Reglas de arriendo. Los datos base son sintéticos; lo que registra el usuario vive en Redis."""

import json
import unicodedata
import uuid
from datetime import date, timedelta
from pathlib import Path

from . import config
from .almacen import Almacen
from .modelos import GestionNueva, PagoNuevo

COMISION = 0.08
DIAS_ANTICIPO = timedelta(days=60)
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()


class ErrorNegocio(ValueError):
    pass


def normalizar(texto: str) -> str:
    plano = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in plano if unicodedata.category(c) != "Mn")


def en_pesos(monto: int) -> str:
    return f"${monto:,}".replace(",", ".")


def en_palabras(fecha: str) -> str:
    """2026-12-05 → 5 de diciembre"""
    _, mes, dia = fecha.split("-")
    return f"{int(dia)} de {MESES[int(mes) - 1]}"


class Negocio:
    def __init__(self, almacen: Almacen, hoy: date = config.FECHA_DEMO):
        self.almacen = almacen
        self.hoy = hoy
        self.base = json.loads((Path(__file__).parent / "data/semilla.json").read_text(encoding="utf-8"))

    def _pagos(self) -> list[dict]:
        return self.base["pagos"] + self.almacen.listar("pagos")

    def _gestiones(self) -> list[dict]:
        return self.base["gestiones"] + self.almacen.listar("gestiones")

    def cobros(self, estado: str | None = None, arrendatario: str | None = None) -> list[dict]:
        pagos, gestiones = self._pagos(), self._gestiones()
        direcciones = {p["id"]: p["direccion"] for p in self.base["propiedades"]}
        salida = []
        for c in self.base["cobros"]:
            total = c["arriendo"] + c["gastos_comunes"] + c["multa"]
            propios = [p for p in pagos if p["cobro_id"] == c["id"]]
            pagado = sum(p["monto"] for p in propios)
            saldo = total - pagado
            atraso = max(0, (self.hoy - date.fromisoformat(c["vence"])).days) if saldo > 0 else 0
            if saldo <= 0:
                situacion = "pagado"
            elif atraso:
                situacion = "atrasado"
            else:
                situacion = "parcial" if pagado else "pendiente"
            salida.append({
                **c,
                "direccion": direcciones[c["propiedad_id"]],
                "total": total,
                "pagado": pagado,
                "saldo": saldo,
                "dias_atraso": atraso,
                "estado": situacion,
                "pagos": propios,
                "gestiones": sorted(
                    (g for g in gestiones if g["cobro_id"] == c["id"]), key=lambda g: g["fecha"], reverse=True
                ),
            })
        if estado:
            salida = [c for c in salida if c["estado"] == estado]
        if arrendatario:
            busca = normalizar(arrendatario)
            salida = [c for c in salida if busca in normalizar(c["arrendatario"])]
        return salida

    def cobro(self, cobro_id: str) -> dict:
        for c in self.cobros():
            if c["id"] == cobro_id:
                return c
        raise ErrorNegocio(f"No existe el cobro {cobro_id}")

    def propiedades(self) -> list[dict]:
        cobros = self.cobros()
        return [
            {**p, "cobros": [c for c in cobros if c["propiedad_id"] == p["id"]]} for p in self.base["propiedades"]
        ]

    def propiedad(self, propiedad_id: str) -> dict | None:
        return next((p for p in self.propiedades() if p["id"] == propiedad_id), None)

    def buscar_propiedades(self, busqueda: str) -> list[dict]:
        q = normalizar(busqueda)
        return [
            p
            for p in self.propiedades()
            if q == p["id"]
            or q in normalizar(p["direccion"])
            or any(q in normalizar(x["nombre"]) for x in p["personas"])
        ]

    def panel(self) -> dict:
        mes = f"{self.hoy:%Y-%m}"
        todos = self.cobros()
        del_mes = [c for c in todos if c["mes"] == mes]
        abiertos = [c for c in todos if c["estado"] in ("pendiente", "parcial")]
        atrasados = [c for c in todos if c["estado"] == "atrasado"]
        # Los pagos cubren primero multa y gastos comunes; la comisión se calcula solo sobre el arriendo.
        arriendo_cobrado = sum(max(0, c["pagado"] - c["multa"] - c["gastos_comunes"]) for c in del_mes)
        propiedades = self.base["propiedades"]
        por_vencer, reajustes = [], []
        for p in propiedades:
            if not p["contrato"]:
                continue
            fila = {"propiedad_id": p["id"], "direccion": p["direccion"]}
            dias = (date.fromisoformat(p["contrato"]["fin"]) - self.hoy).days
            if 0 <= dias <= 90:
                por_vencer.append({**fila, "dias": dias})
            falta = (date.fromisoformat(p["contrato"]["proximo_reajuste"]) - self.hoy).days
            if 0 <= falta <= 30:
                reajustes.append({**fila, "dias": falta})
        return {
            "hoy": self.hoy.isoformat(),
            "mes": mes,
            "recaudado": sum(c["pagado"] for c in del_mes),
            "esperado": sum(c["total"] for c in del_mes),
            "pendiente": {"monto": sum(c["saldo"] for c in abiertos), "cantidad": len(abiertos)},
            "atrasado": {"monto": sum(c["saldo"] for c in atrasados), "cantidad": len(atrasados)},
            "comision": round(arriendo_cobrado * COMISION),
            "ocupacion": {"arrendadas": sum(bool(p["contrato"]) for p in propiedades), "total": len(propiedades)},
            "alertas": {"contratos_por_vencer": por_vencer, "reajustes": reajustes},
        }

    def cobranza(self) -> dict:
        filas = sorted(self.cobros("atrasado"), key=lambda c: c["dias_atraso"], reverse=True)
        return {"total": sum(c["saldo"] for c in filas), "morosos": filas}

    def validar_pago(self, pago: PagoNuevo) -> dict:
        cobro = self.cobro(pago.cobro_id)
        if pago.monto > cobro["saldo"]:
            raise ErrorNegocio(f"El monto supera el saldo pendiente de {en_pesos(cobro['saldo'])}")
        if pago.fecha > self.hoy:
            raise ErrorNegocio("La fecha de pago no puede ser futura")
        if pago.fecha < date.fromisoformat(cobro["vence"]) - DIAS_ANTICIPO:
            raise ErrorNegocio("La fecha de pago es muy anterior al vencimiento. Revisa el año")
        return cobro

    def registrar_pago(self, pago: PagoNuevo) -> dict:
        self.validar_pago(pago)
        self.almacen.agregar("pagos", {"id": uuid.uuid4().hex[:10], **pago.model_dump(mode="json")})
        return self.cobro(pago.cobro_id)

    def validar_gestion(self, gestion: GestionNueva) -> dict:
        cobro = self.cobro(gestion.cobro_id)
        if gestion.tipo == "whatsapp" and cobro["saldo"] <= 0:
            raise ErrorNegocio("Este cobro ya está pagado. No corresponde enviar un recordatorio")
        return cobro

    def registrar_gestion(self, gestion: GestionNueva) -> dict:
        self.validar_gestion(gestion)
        dato = {"id": uuid.uuid4().hex[:10], "fecha": self.hoy.isoformat(), **gestion.model_dump()}
        self.almacen.agregar("gestiones", dato)
        return dato
