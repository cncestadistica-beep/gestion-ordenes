"""
conexiones.py
Abre las dos conexiones a PostgreSQL:
  - ICO: icosalud_quinta (base real de la clinica) -> SOLO LECTURA
  - EST: bd_estadistica (nuestra base)             -> lectura y escritura

Lee las claves del archivo backend\\.env. Nunca imprime contrasenas.
Compatible con PostgreSQL 10, 13 y 14.
"""

import os
from pathlib import Path

import psycopg

RUTA_ENV = Path(__file__).resolve().parent / ".env"

# Si una consulta pasa de 2 minutos, PostgreSQL la corta solo.
TIEMPO_MAXIMO_MS = 120000


def _leer_env():
    """Lee el .env sin librerias extra. Lo que ya este en el
    sistema (variables de entorno) tiene prioridad."""
    valores = {}
    if RUTA_ENV.exists():
        for linea in RUTA_ENV.read_text(encoding="utf-8").splitlines():
            linea = linea.strip()
            if not linea or linea.startswith("#") or "=" not in linea:
                continue
            clave, valor = linea.split("=", 1)
            valores[clave.strip()] = valor.strip().strip('"').strip("'")
    valores.update({k: v for k, v in os.environ.items() if k in valores})
    return valores


def _datos(prefijo):
    """prefijo = 'ICO' o 'EST'. Devuelve los datos de esa conexion."""
    env = _leer_env()
    campos = ["HOST", "PORT", "NAME", "USER", "PASSWORD"]
    faltan = [f"{prefijo}_DB_{c}" for c in campos
              if not env.get(f"{prefijo}_DB_{c}")]
    if faltan:
        raise RuntimeError(
            "Faltan estas variables en backend\\.env: " + ", ".join(faltan)
        )
    usuario = env[f"{prefijo}_DB_USER"]
    if usuario.lower() == "postgres":
        raise RuntimeError(
            f"{prefijo}_DB_USER no puede ser 'postgres'. "
            "La aplicacion usa app_gestion_ordenes."
        )
    return {
        "host": env[f"{prefijo}_DB_HOST"],
        "port": int(env[f"{prefijo}_DB_PORT"]),
        "dbname": env[f"{prefijo}_DB_NAME"],
        "user": usuario,
        "password": env[f"{prefijo}_DB_PASSWORD"],
    }


def abrir_ico():
    """Conexion a icosalud_quinta. SOLO LECTURA (la sesion queda
    en modo solo-lectura ademas de los permisos del usuario)."""
    return psycopg.connect(
        **_datos("ICO"),
        connect_timeout=10,
        autocommit=True,
        application_name="gestion_ordenes_ico",
        options=(
            "-c default_transaction_read_only=on "
            f"-c statement_timeout={TIEMPO_MAXIMO_MS}"
        ),
    )


def abrir_est(autocommit=True):
    """Conexion a bd_estadistica (lee y escribe en el esquema
    gestion_ordenes). Para guardar varias cosas juntas usa
    autocommit=False y luego conn.commit()."""
    return psycopg.connect(
        **_datos("EST"),
        connect_timeout=10,
        autocommit=autocommit,
        application_name="gestion_ordenes_est",
        options=f"-c statement_timeout={TIEMPO_MAXIMO_MS}",
    )


# ---------------------------------------------------------------
# Prueba rapida: python conexiones.py
# ---------------------------------------------------------------
if __name__ == "__main__":
    print("=== Prueba de conexiones ===")

    with abrir_ico() as c:
        cur = c.cursor()
        cur.execute("SELECT current_user, current_database()")
        print("ICO  usuario y base ->", cur.fetchone())
        cur.execute("SHOW server_version")
        print("ICO  version        ->", cur.fetchone()[0])
        cur.execute("SELECT count(*) FROM unidad_servicio")
        print("ICO  unidad_servicio (conteo) ->", cur.fetchone()[0])
        try:
            cur.execute("CREATE TEMP TABLE prueba_x (a int)")
            print("ICO  MALO: dejo escribir (avisame)")
        except psycopg.Error as e:
            print("ICO  escribir -> bloqueado OK:", str(e).splitlines()[0])

    with abrir_est() as c:
        cur = c.cursor()
        cur.execute("SELECT current_user, current_database()")
        print("EST  usuario y base ->", cur.fetchone())
        cur.execute("SELECT count(*) FROM gestion_ordenes.listas")
        print("EST  listas (conteo) ->", cur.fetchone()[0])
        cur.execute("SELECT count(*) FROM gestion_ordenes.unidad_incluida")
        print("EST  unidad_incluida (conteo) ->", cur.fetchone()[0])

    print("Fin de la prueba.")