"""Instala el APK en un emulador, recorre las 4 pantallas contra el backend público y guarda capturas.

Uso: python3 recorrido.py asrental.apk carpeta_de_capturas
"""

import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

APK, SALIDA = sys.argv[1], Path(sys.argv[2])
PAQUETE = "cl.asrental.app"


def adb(*args: str) -> bytes:
    return subprocess.run(["adb", *args], check=True, capture_output=True, timeout=120).stdout


def capturar(nombre: str) -> None:
    (SALIDA / f"{nombre}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def nodos() -> list[tuple[str, tuple[int, int]]]:
    """Textos visibles y su centro. uiautomator falla si la pantalla está cambiando; en ese caso se reintenta."""
    crudo = adb("exec-out", "sh", "-c", "uiautomator dump /sdcard/v.xml >/dev/null 2>&1; cat /sdcard/v.xml").decode()
    try:
        raiz = ET.fromstring(crudo)
    except ET.ParseError:
        return []
    salida = []
    for n in raiz.iter("node"):
        x1, y1, x2, y2 = map(int, re.findall(r"-?\d+", n.get("bounds", "0 0 0 0")))
        for texto in (n.get("text"), n.get("content-desc")):
            if texto:
                salida.append((texto, ((x1 + x2) // 2, (y1 + y2) // 2)))
    return salida


def esperar(texto: str, segundos: int = 45, ultimo: bool = False) -> tuple[int, int]:
    limite = time.time() + segundos
    vistos = []
    while time.time() < limite:
        vistos = nodos()
        # El emulador recién iniciado a veces avisa que su propio lanzador no responde y tapa la app.
        # Solo se cierra ese aviso ajeno: si la que no responde es ASRental, el recorrido debe fallar.
        aviso = next((t for t, _ in vistos if t.endswith("isn't responding")), "")
        if aviso and "ASRental" not in aviso:
            for x, y in [p for t, p in vistos if t == "Wait"]:
                adb("shell", "input", "tap", str(x), str(y))
            time.sleep(1)
            continue
        encontrados = [p for t, p in vistos if texto in t]
        if encontrados:
            return encontrados[-1 if ultimo else 0]
        time.sleep(1)
    capturar("falla")
    raise SystemExit(f"No apareció «{texto}». En pantalla: {[t for t, _ in vistos]}")


def tocar(texto: str, ultimo: bool = False) -> None:
    x, y = esperar(texto, ultimo=ultimo)
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(1)


SALIDA.mkdir(parents=True, exist_ok=True)
adb("install", "-r", APK)
adb("shell", "monkey", "-p", PAQUETE, "-c", "android.intent.category.LAUNCHER", "1")

esperar("Recaudación de")
capturar("1-inicio")
tocar("Propiedad", ultimo=True)
esperar("Arriendo mensual")
capturar("2-propiedad")
tocar("Cobranza", ultimo=True)
esperar("Deuda total")
capturar("3-cobranza")
tocar("Pago", ultimo=True)
tocar("Elige quién pagó")
tocar("Rosa Díaz · noviembre")
esperar("Saldo por pagar")
tocar("comprobante de ejemplo")
esperar("Cambiar a Tomás Herrera", 60)  # El comprobante es de Tomás: la app debe avisar.
capturar("4-pago-ajeno")
tocar("Cambiar a Tomás Herrera")
esperar("Tomás Herrera · diciembre")
esperar("Revisa los datos")
capturar("4-pago")
tocar("Asistente", ultimo=True)
tocar("Cuánto debe Tomás")
esperar("1. ", 60)  # La primera fuente aparece al terminar la respuesta.
capturar("5-asistente")
print("Recorrido completo")
