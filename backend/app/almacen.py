"""Estado compartido en Redis. Todas las claves llevan prefijo porque la instancia puede ser compartida."""

import json
from datetime import UTC, datetime

import fakeredis
import redis

from . import config

PREFIJO = f"{config.REDIS_INDICE}:asrental:" if config.REDIS_INDICE else "asrental:"
TTL_SESION = 60 * 60 * 6
TTL_ACCION = 60 * 10
TTL_DEMO = 60 * 60 * 24
MAX_TURNOS = 12
MAX_MEDICIONES = 2000


class Almacen:
    def __init__(self, url: str = ""):
        self.persistente = bool(url)
        self.r = (
            redis.Redis.from_url(url, decode_responses=True, socket_timeout=5, socket_connect_timeout=5)
            if url
            else fakeredis.FakeRedis(server=fakeredis.FakeServer(), decode_responses=True)
        )

    def ok(self) -> bool:
        try:
            return bool(self.r.ping())
        except redis.RedisError:
            return False

    # Listas de dominio
    def agregar(self, lista: str, dato: dict) -> None:
        """Los registros de la demo pública se borran tras un día sin cambios."""
        with self.r.pipeline() as p:
            p.rpush(PREFIJO + lista, json.dumps(dato, ensure_ascii=False))
            p.expire(PREFIJO + lista, TTL_DEMO)
            p.execute()

    def reiniciar_demo(self) -> None:
        self.r.delete(PREFIJO + "pagos", PREFIJO + "gestiones")

    def medir(self, tipo: str, dato: dict) -> None:
        clave = f"{PREFIJO}medicion:{tipo}"
        with self.r.pipeline() as p:
            p.rpush(clave, json.dumps(dato))
            p.ltrim(clave, -MAX_MEDICIONES, -1)
            p.execute()

    def listar(self, lista: str) -> list[dict]:
        return [json.loads(x) for x in self.r.lrange(PREFIJO + lista, 0, -1)]

    # Memoria de sesión
    def historial(self, sesion: str) -> list[dict]:
        return self.listar(f"sesion:{sesion}")

    def recordar(self, sesion: str, rol: str, texto: str) -> None:
        clave = f"{PREFIJO}sesion:{sesion}"
        with self.r.pipeline() as p:
            p.rpush(clave, json.dumps({"rol": rol, "texto": texto}, ensure_ascii=False))
            p.ltrim(clave, -MAX_TURNOS, -1)
            p.expire(clave, TTL_SESION)
            p.execute()

    # Acciones que esperan confirmación
    def guardar_accion(self, sesion: str, accion: dict) -> None:
        clave = f"{PREFIJO}accion:{sesion}:{accion['id']}"
        self.r.set(clave, json.dumps(accion, ensure_ascii=False), ex=TTL_ACCION)

    def tomar_accion(self, sesion: str, accion_id: str) -> dict | None:
        """Lee y borra en un solo paso: una confirmación repetida no ejecuta dos veces."""
        dato = self.r.getdel(f"{PREFIJO}accion:{sesion}:{accion_id}")
        return json.loads(dato) if dato else None

    # Límites y métricas
    def contar(self, clave: str, cantidad: int, ttl: int) -> int:
        with self.r.pipeline() as p:
            p.incrby(PREFIJO + clave, cantidad)
            p.expire(PREFIJO + clave, ttl)
            return int(p.execute()[0])

    def _clave_tokens(self) -> str:
        return f"tokens:{datetime.now(UTC):%Y%m%d}"

    def tokens_hoy(self) -> int:
        return int(self.r.get(PREFIJO + self._clave_tokens()) or 0)

    def sumar_tokens(self, cantidad: int) -> None:
        self.contar(self._clave_tokens(), cantidad, 60 * 60 * 48)

    def leer(self, clave: str) -> str | None:
        return self.r.get(PREFIJO + clave)

    def escribir(self, clave: str, valor: str) -> None:
        self.r.set(PREFIJO + clave, valor)


def crear() -> Almacen:
    return Almacen(config.REDIS_URL)
