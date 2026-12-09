import os
from contextlib import contextmanager

import psycopg
from dotenv import load_dotenv

# Lee el archivo backend\.env
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


def _datos(prefijo):
    """Arma los datos de conexión a partir de las variables del .env."""
    return {
        "host": os.environ[f"{prefijo}_DB_HOST"],
        "port": os.environ[f"{prefijo}_DB_PORT"],
        "dbname": os.environ[f"{prefijo}_DB_NAME"],
        "user": os.environ[f"{prefijo}_DB_USER"],
        "password": os.environ[f"{prefijo}_DB_PASSWORD"],
        "connect_timeout": 10,
    }


@contextmanager
def conexion_ico():
    """Conexión a icosalud_quinta (clínica). Solo lectura."""
    with psycopg.connect(**_datos("ICO")) as con:
        # Doble seguro: aunque alguien se equivoque, esta sesión no puede escribir.
        con.read_only = True
        yield con


@contextmanager
def conexion_est():
    """Conexión a bd_estadistica (nuestra). Lee y escribe en gestion_ordenes."""
    with psycopg.connect(**_datos("EST")) as con:
        yield con