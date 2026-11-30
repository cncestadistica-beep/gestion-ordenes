import hmac
import os
import secrets
import time

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from pydantic import BaseModel

load_dotenv()  # lee el archivo .env

# --- Configuración ---
CLAVES = [c for c in (os.getenv("CLAVE_1"), os.getenv("CLAVE_2")) if c]
if not CLAVES:
    raise RuntimeError("Faltan las contraseñas en el archivo .env")

COOKIE_SEGURA = os.getenv("COOKIE_SEGURA", "false").lower() == "true"
MAX_INTENTOS = 5        # fallos seguidos permitidos
MINUTOS_BLOQUEO = 10    # cuánto dura el bloqueo
HORAS_SESION = 8        # cuánto dura la sesión abierta

app = FastAPI()

# Memoria temporal (se borra si apagas el servidor)
sesiones = {}   # token -> hora en que vence
intentos = {}   # ip -> {"fallos": n, "bloqueado_hasta": hora}


class LoginDatos(BaseModel):
    clave: str


def clave_correcta(clave: str) -> bool:
    # compare_digest compara sin dar pistas por el tiempo que demora
    ok = False
    for c in CLAVES:
        if hmac.compare_digest(clave.encode(), c.encode()):
            ok = True
    return ok


def exigir_sesion(request: Request):
    """Sirve para proteger cualquier ruta: si no hay sesión válida, error 401."""
    token = request.cookies.get("sesion")
    vence = sesiones.get(token)
    if not vence or vence < time.time():
        sesiones.pop(token, None)
        raise HTTPException(status_code=401, detail="No has iniciado sesión.")


@app.post("/api/login")
def login(datos: LoginDatos, request: Request, response: Response):
    ip = request.client.host
    ahora = time.time()
    estado = intentos.get(ip, {"fallos": 0, "bloqueado_hasta": 0})

    # 1. ¿Está bloqueado?
    if estado["bloqueado_hasta"] > ahora:
        minutos = int((estado["bloqueado_hasta"] - ahora) // 60) + 1
        raise HTTPException(
            status_code=429,
            detail=f"Demasiados intentos. Espera {minutos} minuto(s).",
        )

    # 2. ¿La contraseña está mal?
    if not clave_correcta(datos.clave):
        estado["fallos"] += 1
        if estado["fallos"] >= MAX_INTENTOS:
            estado["bloqueado_hasta"] = ahora + MINUTOS_BLOQUEO * 60
            estado["fallos"] = 0
        intentos[ip] = estado
        raise HTTPException(status_code=401, detail="Contraseña incorrecta.")

    # 3. Correcta: borramos los fallos y abrimos sesión
    intentos.pop(ip, None)
    token = secrets.token_urlsafe(32)
    sesiones[token] = ahora + HORAS_SESION * 3600
    response.set_cookie(
        key="sesion",
        value=token,
        httponly=True,          # JavaScript no puede leer esta cookie
        samesite="lax",
        secure=COOKIE_SEGURA,
        max_age=HORAS_SESION * 3600,
    )
    return {"ok": True}


@app.get("/api/yo", dependencies=[Depends(exigir_sesion)])
def yo():
    # React lo usa para saber si ya hay sesión abierta
    return {"ok": True}


@app.post("/api/logout")
def logout(request: Request, response: Response):
    sesiones.pop(request.cookies.get("sesion"), None)
    response.delete_cookie("sesion")
    return {"ok": True}