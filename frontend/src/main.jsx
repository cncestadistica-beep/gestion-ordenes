import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import TarjetaGestion from "./components/TarjetaGestion.jsx";
import HistorialOrden from "./components/HistorialOrden.jsx";
import OtrasOrdenes from "./components/OtrasOrdenes.jsx";
import Login from "./components/Login.jsx";
import { descargarExcel } from "./utilidades/excel.js";
import { ordenesIniciales, historialInicial } from "./datos/ejemplos.js";
import {
  ESTADOS,
  SERVICIOS,
  CAMPOS_GESTION,
  infoEstado,
  verFecha,
  TARJETAS,
  DIAS_TARDE,
  enTarjeta,
  resumenTarjeta,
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

function Panel({ onSalir }) {
  const [ordenes, setOrdenes] = useState(ordenesIniciales);
  const [historial, setHistorial] = useState(historialInicial);
  // Aquí guardamos el id de la orden que el usuario eligió (null = ninguna)
  const [seleccionadaId, setSeleccionadaId] = useState(null);

  // Filtros
  const [grupoFiltro, setGrupoFiltro] = useState(""); // '' = todos
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [servicioFiltro, setServicioFiltro] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [bajando, setBajando] = useState(false);

  const seleccionada = ordenes.find((o) => o.id === seleccionadaId);
  const historialDeEsta = historial.filter((h) => h.ordenId === seleccionadaId);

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

  // Por ahora "guardar" solo cambia los datos en pantalla (no hay base de datos)
  function guardarGestion(id, datos) {
    const antes = ordenes.find((o) => o.id === id);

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
      guardarGestion(idDestino, { ...destino, ...llamada });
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
          <button className="active">Órdenes externas</button>
        </nav>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            Clínica <span>/</span> <b>Órdenes externas</b>
          </div>
        </header>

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
              <button className="button">Actualizar</button>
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

          {/* Tarjetas: la primera solo cuenta, las otras 3 filtran la tabla */}
          <section className="kpis">
            <div className="kpi blue">
              <div className="kpi-top">Total de órdenes</div>
              <strong>{ordenes.length}</strong>
            </div>
              {TARJETAS.map((t) => {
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
                  {r.tardes > 0 && (
                    <div className="kpi-espera">
                      {r.tardes} con más de {DIAS_TARDE} días
                    </div>
                  )}
                </button>
              );
            })}
          </section>

          {/* Filtros: buscador, estado, servicio y fechas de egreso */}
          <section className="card filtros-card">
            <div className="filtros-fila">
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
                  {ESTADOS.map((e) => (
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
                  {SERVICIOS.map((s) => (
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
              <table>
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th>Teléfono</th>
                    <th>Orden</th>
                    <th>Unidad</th>
                    <th>Médico</th>
                    <th>Egreso</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.length === 0 && (
                    <tr>
                      <td colSpan={7} className="sin-resultados">
                        No hay órdenes con esos filtros.
                      </td>
                    </tr>
                  )}
                  {visibles.map((o) => {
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
                        <td>{o.telefono}</td>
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="pending-table-note">
              {seleccionada
                ? `Orden seleccionada: ${seleccionada.paciente} - ${seleccionada.examen}${seleccionadaOculta ? " (no se ve en la tabla por los filtros)" : ""}`
                : "Haz clic en una fila para seleccionarla."}
            </div>
          </section>

          {/* El "key" hace que la tarjeta se reinicie al cambiar de orden */}
          <TarjetaGestion
            key={seleccionadaId}
            orden={seleccionada}
            onGuardar={guardarGestion}
          />

          <div className="abajo-grid">
            <HistorialOrden orden={seleccionada} historial={historialDeEsta} />
              <OtrasOrdenes
              orden={seleccionada}
              ordenes={ordenes}
              onSeleccionar={setSeleccionadaId}
              onCopiarLlamada={copiarLlamada}
            />
          </div>
        </main>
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
