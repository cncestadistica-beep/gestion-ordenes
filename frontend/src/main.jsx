import { createRoot } from 'react-dom/client';
import './styles.css';

// Datos inventados, solo para ver el diseño
const ordenes = [
  { id: 1, paciente: 'Paciente Prueba 1', examen: 'Ecografía', fecha: '05/12/2026', estado: 'Pendiente' },
  { id: 2, paciente: 'Paciente Prueba 2', examen: 'Resonancia', fecha: '07/12/2026', estado: 'Programada' },
  { id: 3, paciente: 'Paciente Prueba 3', examen: 'Radiografía', fecha: '28/11/2026', estado: 'Realizada' },
  { id: 4, paciente: 'Paciente Prueba 4', examen: 'Tomografía', fecha: '01/12/2026', estado: 'Cancelada' },
];

const tarjetas = [
  { estado: 'Pendiente', color: 'orange' },
  { estado: 'Programada', color: 'blue' },
  { estado: 'Realizada', color: 'green' },
  { estado: 'Cancelada', color: 'red' },
];

const colorEstado = {
  Pendiente: 'middle',
  Programada: 'early',
  Realizada: '',
  Cancelada: 'late',
};

function App() {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img className="clinic-logo" src="/logosolo.png" alt="Logo" style={{ maxHeight: 60, objectFit: 'contain' }} />
        </div>
        <p className="nav-heading">MENÚ</p>
        <nav>
          <button className="active">Órdenes externas</button>
        </nav>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">Clínica <span>/</span> <b>Órdenes externas</b></div>
        </header>

        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">GESTIÓN DE PACIENTES</div>
              <h1>Órdenes <span>externas</span></h1>
              <p>Citas y exámenes pendientes de pacientes con salida.</p>
            </div>
            <div className="heading-actions">
              <button className="button">Actualizar</button>
              <button className="button primary">Descargar Excel</button>
            </div>
          </div>

          <section className="kpis">
            {tarjetas.map((t) => (
              <div key={t.estado} className={`kpi ${t.color}`}>
                <div className="kpi-top">{t.estado}</div>
                <strong>{ordenes.filter((o) => o.estado === t.estado).length}</strong>
              </div>
            ))}
          </section>

          <section className="card data-card">
            <div className="data-heading">
              <h2>Tabla de ordenamientos</h2>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Paciente</th><th>Examen</th><th>Fecha</th><th>Estado</th></tr>
                </thead>
                <tbody>
                  {ordenes.map((o) => (
                    <tr key={o.id}>
                      <td>{o.paciente}</td>
                      <td>{o.examen}</td>
                      <td>{o.fecha}</td>
                      <td><span className={`time-badge ${colorEstado[o.estado]}`}>{o.estado}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);