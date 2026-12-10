from db import conexion_ico, conexion_est

# 1) Base de la clínica: contar órdenes de noviembre
with conexion_ico() as con:
    n = con.execute(
        "SELECT COUNT(*) FROM formula_encabezado "
        "WHERE fecha_formula >= '2026-11-01' AND fecha_formula < '2026-12-01'"
    ).fetchone()[0]
    print("ICO órdenes noviembre:", n)

    # Esto DEBE fallar (solo lectura)
    try:
        con.execute("CREATE TEMP TABLE prueba_x (a int)")
        print("ICO escritura: PERMITIDA  <-- MAL, avísame")
    except Exception as e:
        print("ICO escritura: bloqueada  <-- BIEN")

# 2) Base nuestra: contar las listas
with conexion_est() as con:
    n = con.execute("SELECT COUNT(*) FROM gestion_ordenes.listas").fetchone()[0]
    print("EST filas en listas:", n, "(deben ser 34)")