import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import TarjetaGestion from "./components/TarjetaGestion.jsx";
import DetallesOrden from "./components/DetallesOrden.jsx";
import Login from "./components/Login.jsx";
import Indicadores from "./components/Indicadores.jsx";
import { descargarExcel } from "./utilidades/excel.js";
import { adaptarOrden, adaptarParaGuardar } from "./datos/adaptador.js";
import {
  ESTADOS,
  CAMPOS_GESTION,
  infoEstado,
  verFecha,
  TARJETAS,
  DIAS_TARDE,
  enTarjeta,
  resumenTarjeta,
  cargarListas,
  ordenarOpciones,
  contarPorGrupo,
} from "./datos/listas.js";

// Convierte un valor en texto corto para el historial
function ver(valor) {
  if (!valor) return "(vacío)";
  const texto = String(valor).replace(/^(\d{4}-\d{2}-\d{2})T/, "$1 ");
  return texto.length > 40 ? texto.slice(0, 40) + "…" : texto;
}

// Quita tildes y mayúsculas, para que "ecografia" encuentre "Ecografía"
function limpiar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// El mes de hoy en el formato del selector de mes: '2026-12'
function mesActual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Arma los números de página que se muestran: 1 ... 4 5 6 ... 20
function numerosPagina(actual, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, actual - 1, actual, actual + 1]);
  const lista = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const salida = [];
  lista.forEach((n, i) => {
    if (i > 0 && n - lista[i - 1] > 1) salida.push("…");
    salida.push(n);
  });
  return salida;
}

function Panel({ onSalir }) {
  const [ordenes, setOrdenes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [historialBD, setHistorialBD] = useState([]); // historial que viene de la base
  const historialRef = useRef(0); // para ignorar respuestas viejas
  // Aquí guardamos el id de la orden que el usuario eligió (null = ninguna)
  const [seleccionadaId, setSeleccionadaId] = useState(null);
  // Id de la orden cuya ventana "Detalles" está abierta (null = ninguna)
  const [detallesId, setDetallesId] = useState(null);
  // Id de la orden cuya ventana "Editar" está abierta (null = ninguna)
  const [editarId, setEditarId] = useState(null);

  // Carga de datos desde el backend
  const [mes, setMes] = useState(mesActual());
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [unidades, setUnidades] = useState([]); // nombres de las unidades
  const pedidoRef = useRef(0); // para ignorar respuestas viejas
  const [, setVersionListas] = useState(0); // solo sirve para redibujar cuando llegan las listas

  // Filtros
  const [grupoFiltro, setGrupoFiltro] = useState(""); // '' = todos
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [servicioFiltro, setServicioFiltro] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [bajando, setBajando] = useState(false);

  // Paginación de la tabla
  const [paginaElegida, setPaginaElegida] = useState(1);
  const [porPagina, setPorPagina] = useState(10);

  // Pantalla que se ve en la zona central: "ordenes" | "indicadores"
  const [vista, setVista] = useState("ordenes");

  // Si cambian los filtros, el mes o el tamaño de página, volvemos a la página 1
  useEffect(() => {
    setPaginaElegida(1);
  }, [grupoFiltro, estadoFiltro, servicioFiltro, busqueda, desde, hasta, mes, porPagina]);

  // Pide al backend todas las órdenes del mes (de 200 en 200)
  async function cargar(mesPedido) {
    const miPedido = ++pedidoRef.current;
    setCargando(true);
    setError("");
    try {
      const todas = [];
      let pagina = 1;
      let paginas = 1;
      while (pagina <= paginas) {
        const r = await fetch(
          `/api/ordenes?mes=${mesPedido}&pagina=${pagina}&por_pagina=200`,
        );
        if (r.status === 401) {
          onSalir(); // la sesión se venció: volvemos al login
          return;
        }
        if (!r.ok) throw new Error(`Error ${r.status}`);
        const datos = await r.json();
        todas.push(...datos.ordenes);
        paginas = datos.paginas;
        pagina++;
      }
      if (miPedido !== pedidoRef.current) return;
      setOrdenes(todas.map(adaptarOrden));
    } catch (e) {
      console.error(e);
      if (miPedido === pedidoRef.current) {
        setError(
          "No se pudieron cargar las órdenes. Revisa que el backend esté encendido.",
        );
      }
    }
    if (miPedido === pedidoRef.current) setCargando(false);
  }

  // Botón "Actualizar": primero revisa qué órdenes gestionadas ya no salen
  // en la clínica (POST /api/ordenes/revisar) y luego vuelve a pedir la lista.
  async function actualizar() {
    try {
      const r = await fetch("/api/ordenes/revisar", { method: "POST" });
      if (r.status === 401) {
        onSalir();
        return;
      }
      if (r.ok) {
        const d = await r.json();
        const n = (d.marcadas_ya_no_aparece || []).length;
        if (n > 0) {
          alert(
            `${n} orden(es) que ya habías gestionado ya no aparecen en la clínica. Quedaron marcadas.`,
          );
        }
      }
    } catch (e) {
      // Si la revisión falla, igual recargamos la lista
      console.error(e);
    }
    cargar(mes);
  }

  // Cada vez que cambia el mes, se vuelven a pedir las órdenes
  useEffect(() => {
    cargar(mes);
  }, [mes]);

  // Las unidades para el filtro "Servicio" (se piden una sola vez)
  useEffect(() => {
    fetch("/api/ordenes/filtros")
      .then((r) => (r.ok ? r.json() : null))
      .then((datos) => {
        if (datos) setUnidades(datos.unidades.map((u) => u.nombre));
      })
      .catch(() => { });
  }, []);

  // Las listas (estados, gestoras, frases...) salen de la base
  useEffect(() => {
    fetch("/api/listas")
      .then((r) => (r.ok ? r.json() : null))
      .then((datos) => {
        if (datos) {
          cargarListas(datos);
          setVersionListas((v) => v + 1);
        }
      })
      .catch(() => { });
  }, []);
  const seleccionada = ordenes.find((o) => o.id === seleccionadaId);
  const historialDeEsta = historialBD;
  // Lee el historial de una orden desde la base (GET /api/historial)
  async function cargarHistorial(formula, item) {
    const miPedido = ++historialRef.current;
    try {
      const r = await fetch(
        `/api/historial?formula=${encodeURIComponent(formula)}&item=${item}`,
      );
      if (r.status === 401) {
        onSalir();
        return;
      }
      if (!r.ok) throw new Error(`Error ${r.status}`);
      const filas = await r.json();
      if (miPedido !== historialRef.current) return;
      setHistorialBD(
        filas.map((h) => {
          // El backend manda "gestionado_por"; CAMPOS_GESTION usa "gestionadoPor"
          const campoPantalla = h.campo.replace(/_([a-z])/g, (_, l) =>
            l.toUpperCase(),
          );
          return {
            id: h.id,
            cambio: `${CAMPOS_GESTION[campoPantalla] || h.campo}: ${ver(h.anterior)} → ${ver(h.nuevo)}`,
            fecha: new Date(h.fecha_hora).toLocaleString("es-CO", {
              dateStyle: "short",
              timeStyle: "short",
            }),
            usuario: h.usuario || "Sin nombre",
          };
        }),
      );
    } catch (e) {
      console.error(e);
      if (miPedido === historialRef.current) setHistorialBD([]);
    }
  }

  // Cada vez que eliges otra orden, se lee su historial
  useEffect(() => {
    if (seleccionadaId === null) {
      setHistorialBD([]);
      return;
    }
    setHistorialBD([]); // así no se ve por un instante el historial de la orden anterior
    const o = ordenes.find((x) => x.id === seleccionadaId);
    if (o) cargarHistorial(o.formula, o.item);
  }, [seleccionadaId]);

  // Las órdenes que se ven en la tabla, según los filtros
  const visibles = ordenes.filter((o) => {
    if (grupoFiltro) {
      const tarjeta = TARJETAS.find((t) => t.id === grupoFiltro);
      if (!enTarjeta(o, tarjeta)) return false;
    }
    if (estadoFiltro && o.estado !== estadoFiltro) return false;
    if (servicioFiltro && o.servicio !== servicioFiltro) return false;
    if (busqueda.trim()) {
      const texto = limpiar(
        [o.paciente, o.documento, o.examen, o.tipoOrden, o.medico].join(" "),
      );
      if (!texto.includes(limpiar(busqueda.trim()))) return false;
    }
    if (desde && o.fechaEgreso < desde) return false;
    if (hasta && o.fechaEgreso > hasta) return false;
    return true;
  });

  const hayFiltros =
    grupoFiltro || estadoFiltro || servicioFiltro || busqueda || desde || hasta;
  const seleccionadaOculta =
    seleccionada && !visibles.some((o) => o.id === seleccionada.id);

  // Solo las órdenes de la página actual (el Excel sigue usando "visibles", que es todo lo filtrado)
  const totalPaginas = Math.max(1, Math.ceil(visibles.length / porPagina));
  const paginaActual = Math.min(paginaElegida, totalPaginas);
  const inicio = (paginaActual - 1) * porPagina;
  const enPagina = visibles.slice(inicio, inicio + porPagina);

  // --- Datos del panel de "Sin gestión" ---
  const tarjetaSin = TARJETAS.find((t) => t.id === "sin");
  const otrasTarjetas = TARJETAS.filter((t) => t.id !== "sin");
  const resumenSin = resumenTarjeta(ordenes, tarjetaSin);
  const totalOrdenes = ordenes.length;
  const fraccionSin = totalOrdenes ? resumenSin.cantidad / totalOrdenes : 0;
  const largoAro = 2 * Math.PI * 46;
  const { grupos: gruposUnidad, otras: otrasUnidades } = contarPorGrupo(
    ordenes.filter((o) => enTarjeta(o, tarjetaSin)),
  );
  const maxGrupo = Math.max(1, ...gruposUnidad.map((g) => g.cantidad), otrasUnidades);


  function limpiarFiltros() {
    setGrupoFiltro("");
    setEstadoFiltro("");
    setServicioFiltro("");
    setBusqueda("");
    setDesde("");
    setHasta("");
  }

  // Baja a Excel lo que se ve ahora en la tabla (con los filtros puestos)
  async function bajarExcel() {
    setBajando(true);
    try {
      await descargarExcel(visibles, historial);
    } catch (e) {
      console.error(e);
      alert(
        "No se pudo crear el Excel. Abre la consola (F12) para ver el error.",
      );
    }
    setBajando(false);
  }

  // Guarda en la base (PUT /api/gestion). Si sale bien, actualiza la pantalla.
  // Devuelve true si se guardó y false si falló (así la tarjeta sabe qué hacer).
  async function guardarGestion(id, datos) {
    const antes = ordenes.find((o) => o.id === id);

    // El backend pide quién guarda; usamos el nombre de "Gestionado por"
    if (!(datos.gestionadoPor || "").trim()) {
      alert('Elige quién gestiona ("Gestionado por") antes de guardar.');
      return false;
    }

    try {
      const r = await fetch("/api/gestion", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adaptarParaGuardar({ ...antes, ...datos })),
      });
      if (r.status === 401) {
        onSalir(); // la sesión se venció
        return false;
      }
      if (!r.ok) {
        let motivo = `Error ${r.status}`;
        try {
          const j = await r.json();
          if (typeof j.detail === "string") motivo = j.detail;
        } catch { }
        alert(`No se pudo guardar: ${motivo}`);
        return false; // no tocamos la pantalla si falló
      }
    } catch (e) {
      console.error(e);
      alert("No se pudo guardar. Revisa que el backend esté encendido.");
      return false;
    }

    // Ya se guardó: volvemos a leer el historial de la base
    cargarHistorial(antes.formula, antes.item);

    // Comparamos lo de antes con lo nuevo y armamos una línea por cada cambio
    const cambios = Object.keys(CAMPOS_GESTION)
      .filter((campo) => (antes[campo] || "") !== (datos[campo] || ""))
      .map(
        (campo) =>
          `${CAMPOS_GESTION[campo]}: ${ver(antes[campo])} → ${ver(datos[campo])}`,
      );

    setOrdenes((lista) =>
      lista.map((o) => (o.id === id ? { ...o, ...datos } : o)),
    );

    if (cambios.length > 0) {
      const ahora = new Date().toLocaleString("es-CO", {
        dateStyle: "short",
        timeStyle: "short",
      });
      const nuevas = cambios.map((texto, i) => ({
        id: `${Date.now()}-${id}-${i}`,
        ordenId: id,
        fecha: ahora,
        cambio: texto,
        usuario: datos.gestionadoPor || "Sin nombre",
      }));
      // Las más nuevas van arriba
      setHistorial((h) => [...nuevas, ...h]);
    }
    return true;
  }

  // Copia los datos de la llamada de una orden a otras del mismo paciente.
  // NO copia el estado ni las observaciones.
  function copiarLlamada(idOrigen, idsDestino) {
    const origen = ordenes.find((o) => o.id === idOrigen);
    const llamada = {
      seLlamo: "Sí",
      llamadaPor: origen.llamadaPor,
      llamadaFecha: origen.llamadaFecha,
      llamadaTiempo: origen.llamadaTiempo,
      llamadaRecibe: origen.llamadaRecibe,
      llamadaNombre: origen.llamadaNombre,
    };
    idsDestino.forEach((idDestino) => {
      const destino = ordenes.find((o) => o.id === idDestino);
      guardarGestion(idDestino, {
        ...destino,
        // Si la orden destino aún no tiene quién gestiona, usamos el de la origen
        gestionadoPor: destino.gestionadoPor || origen.gestionadoPor,
        ...llamada,
      });
    });
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img
            className="clinic-logo"
            src="/logosolo.png"
            alt="Logo"
            style={{ maxHeight: 60, objectFit: "contain" }}
          />
        </div>
        <p className="nav-heading">MENÚ</p>
        <nav>
          <button
            className={vista === "ordenes" ? "active" : ""}
            onClick={() => setVista("ordenes")}
          >
            Órdenes externas
          </button>
          <button
            className={vista === "indicadores" ? "active" : ""}
            onClick={() => setVista("indicadores")}
          >
            Indicadores
          </button>
        </nav>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            Clínica <span>/</span>{" "}
            <b>{vista === "indicadores" ? "Indicadores" : "Órdenes externas"}</b>
          </div>
        </header>

        {vista === "indicadores" ? (
          <main>
            <Indicadores />
          </main>
        ) : (
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">GESTIÓN DE PACIENTES</div>
              <h1>
                Órdenes <span>externas</span>
              </h1>
              <p>Citas y exámenes pendientes de pacientes con salida.</p>
            </div>
            <div className="heading-actions">
              <button
                className="button"
                onClick={actualizar}
                disabled={cargando}
              >
                {cargando ? "Actualizando..." : "Actualizar"}
              </button>
              <button className="button" onClick={onSalir}>
                Cerrar sesión
              </button>
              <button
                className="button primary"
                onClick={bajarExcel}
                disabled={bajando || visibles.length === 0}
              >
                {bajando
                  ? "Creando..."
                  : `Descargar Excel (${visibles.length})`}
              </button>{" "}
            </div>
          </div>


          {/* Panel de "Sin gestión" (dona + unidades) y las otras 6 tarjetas */}
          <section className="kpis-d">
            <button
              type="button"
              className={`panel-sin${grupoFiltro === "sin" ? " activa" : ""}`}
              aria-pressed={grupoFiltro === "sin"}
              onClick={() => setGrupoFiltro(grupoFiltro === "sin" ? "" : "sin")}
            >
              <div className="panel-sin-arriba">
                <svg
                  width="84"
                  height="84"
                  viewBox="0 0 120 120"
                  role="img"
                  aria-label={`${resumenSin.cantidad} de ${totalOrdenes} órdenes sin gestión`}
                >
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#2e9b6a" strokeWidth="14" />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#dc3c3d"
                    strokeWidth="14"
                    strokeDasharray={`${largoAro * fraccionSin} ${largoAro}`}
                    transform="rotate(-90 60 60)"
                  />
                  <text x="60" y="60" textAnchor="middle" className="dona-num">
                    {totalOrdenes}
                  </text>
                  <text x="60" y="76" textAnchor="middle" className="dona-txt">
                    total
                  </text>
                </svg>
                <div>
                  <div className="panel-sin-titulo">Sin gestión</div>
                  <div className="panel-sin-numero">{resumenSin.cantidad}</div>
                  <div className="panel-sin-sub">
                    {Math.round(fraccionSin * 100)} %
                    {resumenSin.cantidad > 0 &&
                      ` · más antigua ${resumenSin.masAntigua} ${resumenSin.masAntigua === 1 ? "día" : "días"}`}
                  </div>
                </div>
              </div>

              {resumenSin.tardes > 0 && (
                <div className="panel-sin-pill">
                  {resumenSin.tardes} con más de {DIAS_TARDE} días
                </div>
              )}

              <div className="panel-sin-unidades">
                <div className="panel-sin-titulo">Dónde se concentran</div>
                {gruposUnidad.map((g) => (
                  <div className="fila-unidad" key={g.id}>
                    <div className="fila-unidad-top">
                      <span>{g.nombre}</span>
                      <b>{g.cantidad}</b>
                    </div>
                    <div className="barra-unidad">
                      <div style={{ width: `${(g.cantidad / maxGrupo) * 100}%` }} />
                    </div>
                  </div>
                ))}
                {otrasUnidades > 0 && (
                  <div className="fila-unidad">
                    <div className="fila-unidad-top">
                      <span>Otras unidades</span>
                      <b>{otrasUnidades}</b>
                    </div>
                    <div className="barra-unidad">
                      <div style={{ width: `${(otrasUnidades / maxGrupo) * 100}%` }} />
                    </div>
                  </div>
                )}
              </div>
            </button>

            {otrasTarjetas.map((t) => {
              const r = resumenTarjeta(ordenes, t);
              return (
                <button
                  key={t.id}
                  className={`kpi semaforo-${r.semaforo}${grupoFiltro === t.id ? " activa" : ""}`}
                  aria-pressed={grupoFiltro === t.id}
                  onClick={() => setGrupoFiltro(grupoFiltro === t.id ? "" : t.id)}
                >
                  <div className="kpi-top">{t.nombre}</div>
                  <strong>{r.cantidad}</strong>
                  <div className="kpi-espera">
                    {r.cantidad === 0
                      ? "Sin órdenes"
                      : `Más antigua: ${r.masAntigua} ${r.masAntigua === 1 ? "día" : "días"}`}
                  </div>
                  <div className="kpi-espera">
                    {r.tardes > 0
                      ? `${r.tardes} con más de ${DIAS_TARDE} días`
                      : r.cantidad === 0
                        ? "\u00A0"
                        : "Ninguna atrasada"}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Filtros: mes, buscador, estado, servicio y fechas de egreso */}
          <section className="card filtros-card">
            <div className="filtros-fila">
              <label className="campo">
                <span>Mes de la orden</span>
                <input
                  type="month"
                  value={mes}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSeleccionadaId(null);
                      setMes(e.target.value);
                    }
                  }}
                />
              </label>
              <label className="campo buscar">
                <span>Buscar</span>
                <input
                  type="text"
                  placeholder="Paciente, documento, examen, médico..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </label>
              <label className="campo">
                <span>Estado</span>
                <select
                  value={estadoFiltro}
                  onChange={(e) => setEstadoFiltro(e.target.value)}
                >
                  <option value="">Todos</option>
                  {ordenarOpciones(ESTADOS, (e) => e.nombre).map((e) => (
                    <option key={e.nombre} value={e.nombre}>
                      {e.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="campo">
                <span>Servicio</span>
                <select
                  value={servicioFiltro}
                  onChange={(e) => setServicioFiltro(e.target.value)}
                >
                  <option value="">Todos</option>
                  {ordenarOpciones(unidades).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="campo">
                <span>Egreso desde</span>
                <input
                  type="date"
                  value={desde}
                  onChange={(e) => setDesde(e.target.value)}
                />
              </label>
              <label className="campo">
                <span>Egreso hasta</span>
                <input
                  type="date"
                  value={hasta}
                  onChange={(e) => setHasta(e.target.value)}
                />
              </label>
            </div>
            <div className="filtros-pie">
              <span>
                Mostrando {visibles.length} de {ordenes.length} órdenes
              </span>
              <button
                className="button subtle"
                onClick={limpiarFiltros}
                disabled={!hayFiltros}
              >
                Limpiar filtros
              </button>
            </div>
          </section>

          <section className="card data-card">
            <div className="data-heading">
              <h2>Tabla de ordenamientos</h2>
            </div>
            <div className="table-scroll">
              <table className="tabla-ordenes">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th>Orden</th>
                    <th>Unidad</th>
                    <th>Médico</th>
                    <th>Egreso</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {cargando && (
                    <tr>
                      <td colSpan={7} className="sin-resultados">
                        Cargando órdenes...
                      </td>
                    </tr>
                  )}
                  {!cargando && error && (
                    <tr>
                      <td colSpan={7} className="sin-resultados">
                        {error}
                      </td>
                    </tr>
                  )}
                  {!cargando && !error && visibles.length === 0 && (
                    <tr>
                      <td colSpan={7} className="sin-resultados">
                        No hay órdenes con esos filtros.
                      </td>
                    </tr>
                  )}
                  {enPagina.map((o) => {
                    const estado = infoEstado(o.estado);
                    return (
                      <tr
                        key={o.id}
                        className={
                          o.id === seleccionadaId
                            ? "fila-seleccionada"
                            : "fila-clic"
                        }
                        onClick={() => setSeleccionadaId(o.id)}
                      >
                        <td>
                          <b>{o.paciente}</b>
                          <span className="celda-sub">
                            {o.tipoDocumento} {o.documento}
                          </span>
                        </td>
                        <td>
                          {o.examen}
                          <span className="celda-sub">{o.tipoOrden}</span>
                        </td>
                        <td>{o.unidad}</td>
                        <td>{o.medico}</td>
                        <td>{verFecha(o.fechaEgreso)}</td>
                        <td>
                          <span className={`time-badge ${estado.clase}`}>
                            {estado.nombre}
                          </span>
                        </td>
                        <td className="col-acciones">
                          <button
                            className="button btn-fila btn-detalles"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSeleccionadaId(o.id); // así se lee su historial
                              setDetallesId(o.id);
                            }}
                          >
                            Detalles
                          </button>
                          <button
                            className="button primary btn-fila btn-editar"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditarId(o.id);
                            }}
                          >
                            Editar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {!cargando && !error && visibles.length > 0 && (
              <div className="paginacion">
                <span className="paginacion-info">
                  Mostrando {inicio + 1}–
                  {Math.min(inicio + porPagina, visibles.length)} de{" "}
                  {visibles.length}
                </span>
                <div className="paginacion-botones">
                  <button
                    className="pag-btn"
                    onClick={() => setPaginaElegida(paginaActual - 1)}
                    disabled={paginaActual === 1}
                  >
                    ‹ Anterior
                  </button>
                  {numerosPagina(paginaActual, totalPaginas).map((n, i) =>
                    n === "…" ? (
                      <span key={`puntos-${i}`} className="pag-puntos">
                        …
                      </span>
                    ) : (
                      <button
                        key={n}
                        className={`pag-btn${n === paginaActual ? " activa" : ""}`}
                        aria-current={n === paginaActual ? "page" : undefined}
                        onClick={() => setPaginaElegida(n)}
                      >
                        {n}
                      </button>
                    ),
                  )}
                  <button
                    className="pag-btn"
                    onClick={() => setPaginaElegida(paginaActual + 1)}
                    disabled={paginaActual === totalPaginas}
                  >
                    Siguiente ›
                  </button>
                </div>
                <label className="paginacion-tam">
                  <span>Por página</span>
                  <select
                    value={porPagina}
                    onChange={(e) => setPorPagina(Number(e.target.value))}
                  >
                    {[5, 10, 20].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="pending-table-note">
              {seleccionada
                ? `Orden seleccionada: ${seleccionada.paciente} - ${seleccionada.examen}${seleccionadaOculta ? " (no se ve en la tabla por los filtros)" : ""}`
                : "Haz clic en una fila para seleccionarla."}
            </div>
          </section>




          {/* Ventana "Detalles": datos fijos de la orden + su historial */}
          {detallesId && ordenes.some((o) => o.id === detallesId) && (
            <DetallesOrden
              orden={ordenes.find((o) => o.id === detallesId)}
              historial={historialDeEsta}
              onCerrar={() => setDetallesId(null)}
            />
          )}

          {/* Ventana "Editar": formulario de gestión + otras órdenes */}
          {editarId && ordenes.some((o) => o.id === editarId) && (
            <TarjetaGestion
              key={editarId}
              orden={ordenes.find((o) => o.id === editarId)}
              ordenes={ordenes}
              onGuardar={guardarGestion}
              onCopiarLlamada={copiarLlamada}
              onSeleccionar={setEditarId}
              onCerrar={() => setEditarId(null)}
            />
          )}
        </main>
        )}
      </div>
    </div>
  );
}

function App() {
  // 'cargando' | 'si' | 'no'
  const [sesion, setSesion] = useState("cargando");

  // Al abrir la página, preguntamos al backend si ya hay sesión
  useEffect(() => {
    fetch("/api/yo")
      .then((r) => setSesion(r.ok ? "si" : "no"))
      .catch(() => setSesion("no"));
  }, []);

  async function salir() {
    await fetch("/api/logout", { method: "POST" });
    setSesion("no");
  }

  if (sesion === "cargando") return null;
  if (sesion === "no") return <Login onEntrar={() => setSesion("si")} />;
  return <Panel onSalir={salir} />;
}

createRoot(document.getElementById("root")).render(<App />);