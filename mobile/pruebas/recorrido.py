"""Instala el APK en un emulador, recorre las 4 pantallas contra el backend público y guarda capturas.

Uso: python3 recorrido.py asrental.apk carpeta_de_capturas
"""

from emulador import APK, abrir_app, adb, capturar, cobros_abiertos, esperar, tocar

adb("install", "-r", APK)
abrir_app()

esperar("Recaudación de")
capturar("1-inicio")
tocar("Ver cuándo vence un contrato")
esperar("El contrato vence el")
capturar("2-propiedad")
tocar("Inicio", ultimo=True)
tocar("Dejar un recordatorio")
esperar("Deuda total")
capturar("3-cobranza")
tocar("Dejar recordatorio")
esperar("Registrar recordatorio")  # Se abre la hoja; no se guarda nada en la demo.
capturar("3-recordatorio")
tocar("Cerrar", ultimo=True)
tocar("Pago", ultimo=True)
# La demo es pública: alguien pudo registrar pagos. Se elige según lo que está abierto, sin reiniciarle los datos.
abiertos = cobros_abiertos()
ajeno = next(c for c in abiertos if c["arrendatario"] != "Tomás Herrera")
tomas_debe = any(c["arrendatario"] == "Tomás Herrera" for c in abiertos)
tocar("Arrendatario: Elige quién pagó")
tocar(f"debe ${ajeno['saldo']:,}".replace(",", "."))
esperar("Saldo por pagar")
tocar("comprobante de ejemplo")
esperar(f"pero elegiste a {ajeno['arrendatario']}", 60)  # El comprobante es de Tomás: la app debe avisar.
capturar("4-pago-ajeno")
if tomas_debe:
    tocar("Cambiar a Tomás Herrera")
    esperar("Tomás Herrera · diciembre")
    esperar("Revisa los datos")
print("Aviso de comprobante ajeno probado" + (", con cambio de cobro" if tomas_debe else "; Tomás ya no debe, no hay cambio que probar"))
capturar("4-pago")
tocar("Asistente", ultimo=True)
tocar("Cuánto debe Tomás")
esperar("1. ", 60)  # La primera fuente aparece al terminar la respuesta.
capturar("5-asistente")
print("Recorrido completo")
