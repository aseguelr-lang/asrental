"""Prueba el acceso a Redis con R_HOST, R_PUERTO, R_USUARIO y R_CLAVE. Si funciona, imprime la dirección completa.

Intenta primero con cifrado (rediss) y luego sin él. Solo usa la biblioteca estándar y nunca escribe la clave en los
mensajes de error.
"""

import os
import socket
import ssl
import sys
from urllib.parse import quote


def comando(*partes: str) -> bytes:
    datos = [p.encode() for p in partes]
    return b"*%d\r\n" % len(datos) + b"".join(b"$%d\r\n%s\r\n" % (len(d), d) for d in datos)


def autenticar(con: socket.socket, usuario: str, clave: str) -> str:
    con.sendall(comando("AUTH", usuario, clave))
    return con.recv(1024).decode(errors="replace").strip()


def main() -> None:
    host, usuario, clave = (os.environ[k].strip() for k in ("R_HOST", "R_USUARIO", "R_CLAVE"))
    try:
        puerto = int(os.environ["R_PUERTO"])
    except ValueError:
        sys.exit("El puerto debe ser un número.")
    for esquema in ("rediss", "redis"):
        try:
            with socket.create_connection((host, puerto), timeout=8) as base:
                con = base
                if esquema == "rediss":
                    con = ssl.create_default_context().wrap_socket(base, server_hostname=host)
                respuesta = autenticar(con, usuario, clave)
        except socket.gaierror:
            sys.exit("No existe ese servidor. Revisa el host.")
        except OSError:
            continue
        if respuesta != "+OK":
            sys.exit("Redis respondió, pero rechazó el usuario o la clave.")
        print("Conexión correcta" + (" y cifrada." if esquema == "rediss" else ", sin cifrado."), file=sys.stderr)
        print(f"{esquema}://{quote(usuario, safe='')}:{quote(clave, safe='')}@{host}:{puerto}/0")
        return
    sys.exit("No se pudo conectar. Revisa el host y el puerto.")


if __name__ == "__main__":
    main()
