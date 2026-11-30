export default function HistorialOrden({ orden, historial }) {
  return (
    <section className="card">
      <div className="data-heading">
        <h2>Historial de la orden</h2>
      </div>

      {!orden && (
        <div className="gestion-vacia">Selecciona una orden para ver su historial.</div>
      )}

      {orden && historial.length === 0 && (
        <div className="gestion-vacia">Esta orden todavía no tiene cambios registrados.</div>
      )}

      {orden && historial.length > 0 && (
        <ul className="historial-lista">
          {historial.map((h) => (
            <li key={h.id}>
              {h.cambio}
              <small>{h.fecha} · {h.usuario}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}