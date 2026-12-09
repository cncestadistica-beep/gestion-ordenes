import hmac
import logging
import os
import re
import secrets
import time
from datetime import date

import psycopg
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field, field_validator

from conexiones import abrir_est, abrir_ico

load_dotenv()  # lee el archivo .env

logger = logging.getLogger("gestion_ordenes")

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


# =====================================================================
# ÓRDENES EXTERNAS (Parte 2)
# icosalud_quinta se usa SOLO PARA LEER. Lo que se guarda va en
# bd_estadistica (esquema gestion_ordenes).
# =====================================================================

# Uniones y filtro fijo de las órdenes externas (probado: sin duplicados)
UNIONES = """
FROM formula_encabezado fe
JOIN registro r              ON r.registro = fe.registro
JOIN formula_detalle fd      ON fd.formula = fe.formula
LEFT JOIN paciente p         ON p.historia = r.historia
LEFT JOIN tercero t          ON t.tercero = fe.medico
LEFT JOIN diagnostico d      ON d.diagnostico = r.diagnostico_egreso
LEFT JOIN unidad_servicio us ON us.unidad_servicio = r.unidad_servicio
LEFT JOIN concepto c         ON c.concepto = fd.concepto
"""

FILTRO_FIJO = """
WHERE fe.ind_servicio_externo = 'S'
  AND fe.ind_anulado = 'N'
  AND fe.ind_aprobada = 'S'
  AND fe.fecha_formula >= '2026-01-01'
  AND r.fecha_egreso IS NOT NULL
  AND fe.fecha_formula >= r.fecha_egreso
  AND r.unidad_servicio = ANY(%(unidades)s)
"""

COLUMNAS_GESTION = [
    "estado", "respuesta_tramite", "gestionado_por", "se_llamo",
    "llamada_por", "llamada_fecha", "llamada_tiempo", "llamada_recibe",
    "llamada_nombre", "llamada_obs", "observaciones", "ya_no_aparece",
    "actualizado_en", "actualizado_por",
]

# Campos que la enfermera puede cambiar (lista fija: protege el SQL)
CAMPOS_EDITABLES = [
    "estado", "respuesta_tramite", "gestionado_por", "se_llamo",
    "llamada_por", "llamada_fecha", "llamada_tiempo", "llamada_recibe",
    "llamada_nombre", "llamada_obs", "observaciones", "ya_no_aparece",
]


def _unidades_activas():
    with abrir_est() as c:
        cur = c.cursor()
        cur.execute(
            "SELECT unidad_servicio FROM gestion_ordenes.unidad_incluida "
            "WHERE activa ORDER BY 1"
        )
        return [f[0] for f in cur.fetchall()]


def _como(texto: str) -> str:
    """Prepara un texto para buscar 'que contenga' con ILIKE."""
    t = texto.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{t}%"


def _limpio(valor):
    return str(valor).strip() if valor not in (None, "") else ""


@app.get("/api/ordenes/filtros", dependencies=[Depends(exigir_sesion)])
def ordenes_filtros():
    """Datos para los desplegables: unidades activas y tipos de orden."""
    try:
        unidades_codigos = _unidades_activas()
        with abrir_ico() as c:
            cur = c.cursor()
            cur.execute(
                "SELECT us.unidad_servicio, us.nombre FROM unidad_servicio us "
                "WHERE us.unidad_servicio = ANY(%(u)s) ORDER BY 1",
                {"u": unidades_codigos},
            )
            unidades = [{"codigo": a, "nombre": b} for a, b in cur.fetchall()]
            cur.execute(
                "SELECT DISTINCT fd.concepto, c.nombre " + UNIONES + FILTRO_FIJO +
                " ORDER BY 1",
                {"unidades": unidades_codigos},
            )
            tipos = [{"codigo": a, "nombre": b} for a, b in cur.fetchall()]
    except psycopg.Error as e:
        logger.error("Error en /api/ordenes/filtros: %s", type(e).__name__)
        raise HTTPException(status_code=503, detail="No se pudo leer la base de datos.")
    return {"tipos": tipos, "unidades": unidades}


@app.get("/api/ordenes", dependencies=[Depends(exigir_sesion)])
def ordenes(
    mes: str | None = Query(None, description="AAAA-MM, por fecha de la fórmula"),
    unidad: str | None = None,
    tipo: str | None = None,
    medico: str | None = None,
    diagnostico: str | None = None,
    cedula: str | None = None,
    telefono: str | None = None,
    pagina: int = Query(1, ge=1),
    por_pagina: int = Query(50, ge=1, le=200),
):
    condiciones = []
    params = {}

    # Mes por FECHA DE LA FÓRMULA
    if mes:
        m = re.fullmatch(r"(\d{4})-(0[1-9]|1[0-2])", mes)
        if not m:
            raise HTTPException(status_code=422, detail="El mes debe ser AAAA-MM.")
        anio, num = int(m.group(1)), int(m.group(2))
        params["desde"] = date(anio, num, 1)
        params["hasta"] = date(anio + (num == 12), (num % 12) + 1, 1)
        condiciones.append(
            "AND fe.fecha_formula >= %(desde)s AND fe.fecha_formula < %(hasta)s"
        )

    if tipo:
        params["tipo"] = tipo
        condiciones.append("AND fd.concepto = %(tipo)s")
    if medico:
        params["medico"] = _como(medico)
        condiciones.append("AND t.nombre ILIKE %(medico)s")
    if diagnostico:
        params["diag"] = _como(diagnostico)
        condiciones.append(
            "AND (r.diagnostico_egreso::text ILIKE %(diag)s OR d.descripcion ILIKE %(diag)s)"
            
        )
    if cedula:
        params["cedula"] = _como(cedula)
        condiciones.append("AND p.cedula::text ILIKE %(cedula)s")
    if telefono:
        params["tel"] = _como(telefono)
        condiciones.append(
            "AND (r.telefono::text ILIKE %(tel)s OR r.telefono2::text ILIKE %(tel)s "
            "OR r.telefono_acompanante::text ILIKE %(tel)s "
            "OR r.telefono_responsable::text ILIKE %(tel)s)"
        )

    try:
        unidades_activas = _unidades_activas()
        if unidad:
            if unidad not in unidades_activas:
                raise HTTPException(status_code=422, detail="Unidad no incluida.")
            unidades_activas = [unidad]
        params["unidades"] = unidades_activas

        resto = FILTRO_FIJO + " ".join(condiciones)

        with abrir_ico() as c:
            cur = c.cursor()

            cur.execute(
                "SELECT count(DISTINCT fe.formula), count(*) " + UNIONES + resto,
                params,
            )
            total_ordenes, total_lineas = cur.fetchone()

            params_pagina = dict(params)
            params_pagina["limite"] = por_pagina
            params_pagina["salto"] = (pagina - 1) * por_pagina
            cur.execute(
                "SELECT fe.formula, fd.item, fe.fecha_formula, r.fecha_egreso, "
                "r.unidad_servicio, us.nombre, fd.concepto, c.nombre, "
                "fd.descripcion, fd.cantidad, t.nombre, "
                "r.diagnostico_egreso, d.descripcion, "
                "p.tipo_documento, p.cedula, "
                "p.nombre, p.nombre2, p.primer_apellido, p.segundo_apellido, "
                "r.telefono, r.telefono2, r.telefono_acompanante, "
                "r.telefono_responsable, fd.ind_aprobada "
                + UNIONES + resto +
                " ORDER BY fe.fecha_formula DESC, fe.formula DESC, fd.item "
                "LIMIT %(limite)s OFFSET %(salto)s",
                params_pagina,
            )
            filas = cur.fetchall()

        # Gestión guardada en bd_estadistica (se une aquí, en Python)
        gestiones = {}
        if filas:
            formulas = sorted({str(f[0]) for f in filas})
            with abrir_est() as c:
                cur = c.cursor()
                cur.execute(
                    "SELECT formula, item, " + ", ".join(COLUMNAS_GESTION) +
                    " FROM gestion_ordenes.gestion WHERE formula::text = ANY(%s)",
                    (formulas,),
                )
                for g in cur.fetchall():
                    gestiones[(str(g[0]), str(g[1]))] = dict(
                        zip(COLUMNAS_GESTION, g[2:])
                    )

    except psycopg.Error as e:
        logger.error("Error en /api/ordenes: %s", type(e).__name__)
        raise HTTPException(status_code=503, detail="No se pudo leer la base de datos.")

    resultado = []
    for f in filas:
        telefonos = []
        for t in f[19:23]:
            t = _limpio(t)
            if t and t not in telefonos:
                telefonos.append(t)
        nombre = " ".join(
            x for x in (_limpio(f[15]), _limpio(f[16]), _limpio(f[17]), _limpio(f[18])) if x
        )
        documento = " ".join(x for x in (_limpio(f[13]), _limpio(f[14])) if x)
        resultado.append({
            "id": f"{f[0]}-{f[1]}",
            "formula": f[0],
            "item": f[1],
            "fecha_formula": f[2],
            "fecha_egreso": f[3],
            "unidad_codigo": f[4],
            "unidad": f[5],
            "tipo_codigo": f[6],
            "tipo": f[7],
            "descripcion": f[8],
            "cantidad": f[9],
            "medico": f[10],
            "diagnostico_codigo": f[11],
            "diagnostico": f[12],
            "documento": documento,
            "paciente": nombre,
            "telefonos": telefonos,
            "aprobada_linea": f[23],   # solo informativo
            "gestion": gestiones.get((str(f[0]), str(f[1]))),
        })

    return {
        "total_ordenes": total_ordenes,
        "total_lineas": total_lineas,
        "pagina": pagina,
        "por_pagina": por_pagina,
        "paginas": (total_lineas + por_pagina - 1) // por_pagina,
        "ordenes": resultado,
    }


# =====================================================================
# LISTAS PARA LOS DESPLEGABLES (Parte 2, paso 3)
# Solo lee gestion_ordenes.listas (estados, gestoras, parentescos, frases).
# =====================================================================

@app.get("/api/listas", dependencies=[Depends(exigir_sesion)])
def listas():
    try:
        with abrir_est() as c:
            cur = c.cursor()
            cur.execute(
                "SELECT tipo, valor, grupo FROM gestion_ordenes.listas "
                "WHERE activo ORDER BY tipo, orden, valor"
            )
            filas = cur.fetchall()
    except psycopg.Error as e:
        logger.error("Error en /api/listas: %s", type(e).__name__)
        raise HTTPException(status_code=503, detail="No se pudo leer la base de datos.")

    resultado = {"estado": [], "gestora": [], "parentesco": [], "frase_llamada": []}
    for tipo, valor, grupo in filas:
        if tipo in resultado:
            resultado[tipo].append({"valor": valor, "grupo": grupo})
    return resultado


# =====================================================================
# REVISAR ÓRDENES QUE YA NO APARECEN (Parte 2, paso 4)
# Mira las órdenes con gestión guardada: si ya no cumplen el filtro en la
# clínica las marca ya_no_aparece = true (y si vuelven, las desmarca).
# La clínica se usa SOLO PARA LEER.
# =====================================================================

@app.post("/api/ordenes/revisar", dependencies=[Depends(exigir_sesion)])
def revisar_ordenes():
    try:
        # 1. Órdenes que ya tienen gestión guardada
        with abrir_est() as c:
            cur = c.cursor()
            cur.execute(
                "SELECT formula, item, ya_no_aparece FROM gestion_ordenes.gestion"
            )
            gestionadas = cur.fetchall()

        if not gestionadas:
            return {"revisadas": 0, "marcadas_ya_no_aparece": [], "reaparecieron": []}

        # 2. ¿Cuáles siguen saliendo en la clínica? (solo lectura)
        formulas = sorted({str(g[0]) for g in gestionadas})
        with abrir_ico() as c:
            cur = c.cursor()
            cur.execute(
                "SELECT fe.formula, fd.item " + UNIONES + FILTRO_FIJO +
                " AND fe.formula::text = ANY(%(formulas)s)",
                {"unidades": _unidades_activas(), "formulas": formulas},
            )
            vigentes = {(str(f), str(i)) for f, i in cur.fetchall()}

        # 3. Marcar o desmarcar, todo o nada
        marcadas = []
        reaparecieron = []
        with abrir_est(autocommit=False) as c:
            cur = c.cursor()
            for formula, item, ya_no in gestionadas:
                sigue = (str(formula), str(item)) in vigentes
                if not sigue and not ya_no:
                    nuevo = True
                    marcadas.append(f"{formula}-{item}")
                elif sigue and ya_no:
                    nuevo = False
                    reaparecieron.append(f"{formula}-{item}")
                else:
                    continue
                cur.execute(
                    "UPDATE gestion_ordenes.gestion SET ya_no_aparece = %s, "
                    "actualizado_en = now(), actualizado_por = 'sistema' "
                    "WHERE formula = %s AND item = %s",
                    (nuevo, formula, item),
                )
                cur.execute(
                    "INSERT INTO gestion_ordenes.historial "
                    "(formula, item, fecha_hora, campo, valor_anterior, "
                    "valor_nuevo, usuario, anulado) "
                    "VALUES (%s, %s, now(), 'ya_no_aparece', %s, %s, 'sistema', false)",
                    (formula, item,
                     "Sí" if ya_no else "No", "Sí" if nuevo else "No"),
                )
    except psycopg.Error as e:
        logger.error("Error en /api/ordenes/revisar: %s", type(e).__name__)
        raise HTTPException(status_code=503, detail="No se pudo revisar en la base de datos.")

    return {
        "revisadas": len(gestionadas),
        "marcadas_ya_no_aparece": marcadas,
        "reaparecieron": reaparecieron,
    }




# =====================================================================
# HISTORIAL DE UNA ORDEN (Parte 2, paso 50b)
# Solo lee gestion_ordenes.historial. Lo más nuevo primero.
# =====================================================================

@app.get("/api/historial", dependencies=[Depends(exigir_sesion)])
def historial_orden(
    formula: str = Query(..., min_length=1, max_length=40),
    item: int = Query(..., ge=0),
):
    try:
        with abrir_est() as c:
            cur = c.cursor()
            cur.execute(
                "SELECT id, fecha_hora, campo, valor_anterior, valor_nuevo, usuario "
                "FROM gestion_ordenes.historial "
                "WHERE formula = %s AND item = %s AND NOT anulado "
                "ORDER BY fecha_hora DESC, id DESC",
                (formula.strip(), item),
            )
            filas = cur.fetchall()
    except psycopg.Error as e:
        logger.error("Error en /api/historial: %s", type(e).__name__)
        raise HTTPException(status_code=503, detail="No se pudo leer el historial.")

    return [
        {
            "id": f[0],
            "fecha_hora": f[1],
            "campo": f[2],
            "anterior": f[3],
            "nuevo": f[4],
            "usuario": f[5],
        }
        for f in filas
    ]

# =====================================================================
# GUARDAR GESTIÓN (Parte 2, paso 2)
# Guarda en gestion_ordenes.gestion y anota cada cambio en historial.
# Todo o nada: si algo falla, no se guarda nada.
# =====================================================================

class GestionDatos(BaseModel):
    formula: str = Field(min_length=1, max_length=40)
    item: int = Field(ge=0)
    actualizado_por: str = Field(min_length=1, max_length=60)

    # Campos opcionales: solo se cambian los que lleguen en la petición
    estado: str | None = Field(None, max_length=60)
    respuesta_tramite: date | None = None
    gestionado_por: str | None = Field(None, max_length=60)
    se_llamo: bool | None = None
    llamada_por: str | None = Field(None, max_length=60)
    llamada_fecha: date | None = None
    llamada_tiempo: str | None = Field(None, max_length=10)
    llamada_recibe: str | None = Field(None, max_length=60)
    llamada_nombre: str | None = Field(None, max_length=120)
    llamada_obs: str | None = Field(None, max_length=300)
    observaciones: str | None = Field(None, max_length=3000)
    ya_no_aparece: bool | None = None

    @field_validator("llamada_tiempo")
    @classmethod
    def revisar_tiempo(cls, v):
        if v in (None, ""):
            return None
        if not re.fullmatch(r"\d{1,3}:[0-5]\d", v):
            raise ValueError("El tiempo debe ser mm:ss, por ejemplo 03:25")
        return v


def _a_texto(valor):
    """Convierte un valor a texto para compararlo y para el historial."""
    if valor is None or valor == "":
        return None
    if isinstance(valor, bool):
        return "Sí" if valor else "No"
    return str(valor).strip()


# "Gestionado por" NO se valida: la tarjeta deja escribir otro nombre ("Otro").
CAMPOS_CON_LISTA = {"estado": "estado"}


def _validar_contra_listas(enviados: dict):
    """Rechaza un estado o gestora que no esté activo en gestion_ordenes.listas."""
    a_revisar = {}
    for campo, tipo in CAMPOS_CON_LISTA.items():
        valor = enviados.get(campo)
        if isinstance(valor, str) and valor.strip():
            a_revisar[campo] = (tipo, valor.strip())
    if not a_revisar:
        return
    with abrir_est() as c:
        cur = c.cursor()
        for campo, (tipo, valor) in a_revisar.items():
            cur.execute(
                "SELECT 1 FROM gestion_ordenes.listas "
                "WHERE tipo = %s AND valor = %s AND activo LIMIT 1",
                (tipo, valor),
            )
            if cur.fetchone() is None:
                raise HTTPException(
                    status_code=422,
                    detail=f"El valor de '{campo}' no está en la lista.",
                )


@app.put("/api/gestion", dependencies=[Depends(exigir_sesion)])
def guardar_gestion(datos: GestionDatos):
    enviados = {
        campo: getattr(datos, campo)
        for campo in CAMPOS_EDITABLES
        if campo in datos.model_fields_set
    }
    if not enviados:
        raise HTTPException(status_code=422, detail="No enviaste ningún campo para guardar.")

    formula = datos.formula.strip()
    item = datos.item
    usuario = datos.actualizado_por.strip()

    try:
        # 0. ¿El estado y la gestora están en las listas?
        _validar_contra_listas(enviados)

        # 1. ¿Existe esa orden en la clínica? (solo lectura)
        with abrir_ico() as c:
            cur = c.cursor()
            cur.execute(
                "SELECT 1 FROM formula_detalle "
                "WHERE formula::text = %s AND item = %s LIMIT 1",
                (formula, item),
            )
            if cur.fetchone() is None:
                raise HTTPException(status_code=404, detail="Esa orden no existe.")

        # 2. Guardar gestión + historial en una sola transacción
        with abrir_est(autocommit=False) as c:
            cur = c.cursor()

            cur.execute(
                "SELECT " + ", ".join(CAMPOS_EDITABLES) +
                " FROM gestion_ordenes.gestion "
                "WHERE formula = %s AND item = %s FOR UPDATE",
                (formula, item),
            )
            fila = cur.fetchone()
            anterior = dict(zip(CAMPOS_EDITABLES, fila)) if fila else {}

            # Qué campos cambiaron de verdad
            cambios = {}
            for campo, nuevo in enviados.items():
                if isinstance(nuevo, str):
                    nuevo = nuevo.strip() or None
                viejo = anterior.get(campo)
                if _a_texto(viejo) != _a_texto(nuevo):
                    cambios[campo] = nuevo

            if cambios:
                if fila is None:
                    columnas = ["formula", "item", "creado_en", "actualizado_en",
                                "actualizado_por"] + list(cambios)
                    marcas = ["%s", "%s", "now()", "now()", "%s"] + ["%s"] * len(cambios)
                    cur.execute(
                        "INSERT INTO gestion_ordenes.gestion ("
                        + ", ".join(columnas) + ") VALUES (" + ", ".join(marcas) + ")",
                        [formula, item, usuario] + list(cambios.values()),
                    )
                else:
                    asignar = [f"{campo} = %s" for campo in cambios]
                    cur.execute(
                        "UPDATE gestion_ordenes.gestion SET "
                        + ", ".join(asignar) +
                        ", actualizado_en = now(), actualizado_por = %s "
                        "WHERE formula = %s AND item = %s",
                        list(cambios.values()) + [usuario, formula, item],
                    )

                # Una fila de historial por cada campo cambiado
                for campo, nuevo in cambios.items():
                    cur.execute(
                        "INSERT INTO gestion_ordenes.historial "
                        "(formula, item, fecha_hora, campo, valor_anterior, "
                        "valor_nuevo, usuario, anulado) "
                        "VALUES (%s, %s, now(), %s, %s, %s, %s, false)",
                        (formula, item, campo,
                         _a_texto(anterior.get(campo)), _a_texto(nuevo), usuario),
                    )

            # Con autocommit=False, al salir del "with" se guarda todo
            # (o se deshace todo si hubo un error).

            cur.execute(
                "SELECT " + ", ".join(COLUMNAS_GESTION) +
                " FROM gestion_ordenes.gestion WHERE formula = %s AND item = %s",
                (formula, item),
            )
        fila_final = cur.fetchone()
        guardada = dict(zip(COLUMNAS_GESTION, fila_final)) if fila_final else {}
    except psycopg.Error as e:
        logger.error("Error en PUT /api/gestion: %s", type(e).__name__)
        raise HTTPException(status_code=503, detail="No se pudo guardar en la base de datos.")

    return {"ok": True, "campos_cambiados": len(cambios), "gestion": guardada}