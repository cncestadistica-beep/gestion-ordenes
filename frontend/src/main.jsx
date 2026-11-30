import { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import TarjetaGestion from './components/TarjetaGestion.jsx';
import HistorialOrden from './components/HistorialOrden.jsx';
import OtrasOrdenes from './components/OtrasOrdenes.jsx';
import Login from './components/Login.jsx';

// Datos inventados, solo para ver el diseño
const ordenesIniciales = [
  {
    id: 1,
    pacienteId: 1,
    paciente: "Paciente Prueba 1",
    examen: "Ecografía",
    fecha: "05/12/2026",
    estado: "Pendiente",
    fechaCita: "",
    lugar: "",
    personaNotificada: "",
    medioContacto: "",
    gestionadoPor: "",
    observaciones: "",
    motivo: "",
  },
  {
    id: 2,
    pacienteId: 2,
    paciente: "Paciente Prueba 2",
    examen: "Resonancia",
    fecha: "07/12/2026",
    estado: "Programada",
    fechaCita: "2026-12-10T08:30",
    lugar: "Clínica Norte",
    personaNotificada: "Familiar",
    medioContacto: "Teléfono",
    gestionadoPor: "Johan",
    observaciones: "Llevar orden impresa.",
    motivo: "",
  },
  {
    id: 3,
    pacienteId: 3,
    paciente: "Paciente Prueba 3",
    examen: "Radiografía",
    fecha: "28/11/2026",
    estado: "Realizada",
    fechaCita: "2026-11-29T10:00",
    lugar: "Centro de imágenes",
    personaNotificada: "Paciente",
    medioContacto: "WhatsApp",
    gestionadoPor: "Johan",
    observaciones: "",
    motivo: "",
  },
  {
    id: 4,
    pacienteId: 4,
    paciente: "Paciente Prueba 4",
    examen: "Tomografía",
    fecha: "01/12/2026",
    estado: "Cancelada",
    fechaCita: "",
    lugar: "",
    personaNotificada: "Paciente",
    medioContacto: "Teléfono",
    gestionadoPor: "Johan",
    observaciones: "",
    motivo: "El paciente ya se lo hizo por otro lado.",
  },
  {
    id: 5,
    pacienteId: 1,
    paciente: "Paciente Prueba 1",
    examen: "Laboratorio clínico",
    fecha: "09/12/2026",
    estado: "Pendiente",
    fechaCita: "",
    lugar: "",
    personaNotificada: "",
    medioContacto: "",
    gestionadoPor: "",
    observaciones: "",
    motivo: "",
  },
  {
    id: 6,
    pacienteId: 2,
    paciente: "Paciente Prueba 2",
    examen: "Consulta de control",
    fecha: "12/12/2026",
    estado: "Pendiente",
    fechaCita: "",
    lugar: "",
    personaNotificada: "",
    medioContacto: "",
    gestionadoPor: "",
    observaciones: "",
    motivo: "",
  },
];

// Historial inventado para ver cómo se ve
const historialInicial = [
  {
    id: 101,
    ordenId: 2,
    fecha: "30/11/2026 10:15",
    cambio: "Estado: Pendiente → Programada",
    usuario: "Johan",
  },
  {
    id: 102,
    ordenId: 2,
    fecha: "30/11/2026 10:15",
    cambio: "Lugar: (vacío) → Clínica Norte",
    usuario: "Johan",
  },
  {
    id: 103,
    ordenId: 3,
    fecha: "29/11/2026 16:40",
    cambio: "Estado: Programada → Realizada",
    usuario: "Johan",
  },
];

const tarjetas = [
  { estado: "Pendiente", color: "orange" },
  { estado: "Programada", color: "blue" },
  { estado: "Realizada", color: "green" },
  { estado: "Cancelada", color: "red" },
];

const colorEstado = {
  Pendiente: "middle",
  Programada: "early",
  Realizada: "",
  Cancelada: "late",
};

// Nombres bonitos de cada campo, para escribir el historial
const ETIQUETAS = {
  estado: "Estado",
  fechaCita: "Fecha y hora de la cita",
  lugar: "Lugar",
  personaNotificada: "Persona notificada",
  medioContacto: "Medio de contacto",
  gestionadoPor: "Gestionado por",
  observaciones: "Observaciones",
  motivo: "Motivo de la cancelación",
};

// Convierte un valor en texto corto para el historial
function ver(valor) {
  if (!valor) return "(vacío)";
  const texto = String(valor).replace("T", " ");
  return texto.length > 40 ? texto.slice(0, 40) + "…" : texto;
}

// Pasa '05/12/2026' a '2026-12-05' para poder comparar fechas de verdad
function fechaISO(f) {
  const [dia, mes, anio] = f.split("/");
  return `${anio}-${mes}-${dia}`;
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
  const [estadoFiltro, setEstadoFiltro] = useState(""); // '' = todos los estados
  const [busqueda, setBusqueda] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  const seleccionada = ordenes.find((o) => o.id === seleccionadaId);
  const historialDeEsta = historial.filter((h) => h.ordenId === seleccionadaId);

  // Las órdenes que se ven en la tabla, según los filtros
  const visibles = ordenes.filter((o) => {
    if (estadoFiltro && o.estado !== estadoFiltro) return false;
    if (busqueda.trim()) {
      const texto = limpiar(`${o.paciente} ${o.examen}`);
      if (!texto.includes(limpiar(busqueda.trim()))) return false;
    }
    const f = fechaISO(o.fecha);
    if (desde && f < desde) return false;
    if (hasta && f > hasta) return false;
    return true;
  });

  const hayFiltros = estadoFiltro || busqueda || desde || hasta;
  const seleccionadaOculta =
    seleccionada && !visibles.some((o) => o.id === seleccionada.id);

  function limpiarFiltros() {
    setEstadoFiltro("");
    setBusqueda("");
    setDesde("");
    setHasta("");
  }

  // Por ahora "guardar" solo cambia los datos en pantalla (no hay base de datos)
  function guardarGestion(id, datos) {
    const antes = ordenes.find((o) => o.id === id);

    // Comparamos lo de antes con lo nuevo y armamos una línea por cada cambio
    const cambios = Object.keys(ETIQUETAS)
      .filter((campo) => (antes[campo] || "") !== (datos[campo] || ""))
      .map(
        (campo) =>
          `${ETIQUETAS[campo]}: ${ver(antes[campo])} → ${ver(datos[campo])}`,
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
        id: Date.now() + i,
        ordenId: id,
        fecha: ahora,
        cambio: texto,
        usuario: datos.gestionadoPor || "Sin nombre",
      }));
      // Las más nuevas van arriba
      setHistorial((h) => [...nuevas, ...h]);
    }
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
              <button className="button primary">Descargar Excel</button>
            </div>
          </div>

          {/* Tarjetas de estado: ahora son botones que filtran la tabla */}
          <section className="kpis">
            {tarjetas.map((t) => (
              <button
                key={t.estado}
                className={`kpi ${t.color}${estadoFiltro === t.estado ? " activa" : ""}`}
                aria-pressed={estadoFiltro === t.estado}
                onClick={() =>
                  setEstadoFiltro(estadoFiltro === t.estado ? "" : t.estado)
                }
              >
                <div className="kpi-top">{t.estado}</div>
                <strong>
                  {ordenes.filter((o) => o.estado === t.estado).length}
                </strong>
              </button>
            ))}
          </section>

          {/* Filtros: buscador y fechas */}
          <section className="card filtros-card">
            <div className="filtros-fila">
              <label className="campo buscar">
                <span>Buscar</span>
                <input
                  type="text"
                  placeholder="Nombre del paciente o examen..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </label>
              <label className="campo">
                <span>Fecha desde</span>
                <input
                  type="date"
                  value={desde}
                  onChange={(e) => setDesde(e.target.value)}
                />
              </label>
              <label className="campo">
                <span>Fecha hasta</span>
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
                {estadoFiltro ? ` · Estado: ${estadoFiltro}` : ""}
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
                    <th>Examen</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.length === 0 && (
                    <tr>
                      <td colSpan={4} className="sin-resultados">
                        No hay órdenes con esos filtros.
                      </td>
                    </tr>
                  )}
                  {visibles.map((o) => (
                    <tr
                      key={o.id}
                      className={
                        o.id === seleccionadaId
                          ? "fila-seleccionada"
                          : "fila-clic"
                      }
                      onClick={() => setSeleccionadaId(o.id)}
                    >
                      <td>{o.paciente}</td>
                      <td>{o.examen}</td>
                      <td>{o.fecha}</td>
                      <td>
                        <span className={`time-badge ${colorEstado[o.estado]}`}>
                          {o.estado}
                        </span>
                      </td>
                    </tr>
                  ))}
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
            claseEstado={seleccionada ? colorEstado[seleccionada.estado] : ""}
            onGuardar={guardarGestion}
          />

          <div className="abajo-grid">
            <HistorialOrden orden={seleccionada} historial={historialDeEsta} />
            <OtrasOrdenes
              orden={seleccionada}
              ordenes={ordenes}
              colorEstado={colorEstado}
              onSeleccionar={setSeleccionadaId}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function App() {
  // 'cargando' | 'si' | 'no'
  const [sesion, setSesion] = useState('cargando');

  // Al abrir la página, preguntamos al backend si ya hay sesión
  useEffect(() => {
    fetch('/api/yo')
      .then((r) => setSesion(r.ok ? 'si' : 'no'))
      .catch(() => setSesion('no'));
  }, []);

  async function salir() {
    await fetch('/api/logout', { method: 'POST' });
    setSesion('no');
  }

  if (sesion === 'cargando') return null;
  if (sesion === 'no') return <Login onEntrar={() => setSesion('si')} />;
  return <Panel onSalir={salir} />;
}

createRoot(document.getElementById("root")).render(<App />);
