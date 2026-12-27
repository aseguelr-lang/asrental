"""Graba la parte Android del video de la entrega. Registra un pago real en la demo pública: Tomás debe tener deuda.

Uso: python3 video.py asrental.apk carpeta_de_salida
"""

import json
import subprocess
import time

from emulador import APK, SALIDA, abrir_app, adb, cobros_abiertos, esperar, tocar

if not any(c["arrendatario"] == "Tomás Herrera" for c in cobros_abiertos()):
    raise SystemExit("Tomás ya no debe. Toca «Reiniciar demo» antes de grabar.")

SALIDA.mkdir(parents=True, exist_ok=True)
adb("install", "-r", APK)
adb("shell", "settings", "put", "system", "show_touches", "1")
abrir_app()
esperar("Recaudación de")
time.sleep(2)

inicio, marcas = time.time(), []
grabacion = subprocess.Popen(["adb", "shell", "screenrecord", "--bit-rate", "10000000", "/sdcard/demo.mp4"])


def marcar(nombre: str, pausa: float) -> None:
    marcas.append([round(time.time() - inicio, 1), nombre])
    time.sleep(pausa)


marcar("inicio", 4)
tocar("Registrar un pago")
tocar("Arrendatario: Elige quién pagó")
marcar("lista", 1)
tocar("Tomás Herrera")
esperar("Saldo por pagar")
marcar("detalle", 3)
tocar("comprobante de ejemplo")
marcar("leyendo", 0)
esperar("Revisa los datos", 60)
marcar("leido", 6)
adb("shell", "input", "swipe", "540", "1700", "540", "700", "900")
time.sleep(2)
tocar("Guardar pago")
esperar("Recaudación de")
marcar("guardado", 5)
tocar("Cobranza", ultimo=True)
esperar("Deuda total")
marcar("cobranza", 5)

adb("shell", "pkill", "-INT", "screenrecord")
grabacion.wait(30)
time.sleep(2)
adb("pull", "/sdcard/demo.mp4", str(SALIDA / "demo-android.mp4"))
(SALIDA / "marcas.json").write_text(json.dumps(marcas))
print("Marcas:", json.dumps(marcas))
