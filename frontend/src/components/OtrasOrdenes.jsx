export default function OtrasOrdenes({ orden, ordenes, colorEstado, onSeleccionar }) {
  // Las otras órdenes del mismo paciente (sin contar la que está elegida)
  const otras = orden
    ? ordenes.filter((o) => o.pacienteId === orden.pacienteId && o.id !== orden.id)
    : [];

  return (
    <section className="card">
      <div className="data-heading">
        <h2>Otras órdenes del paciente</h2>
      </div>

      {!orden && (
        <div className="gestion-vacia">Selecciona una orden para ver las demás del paciente.</div>
      )}

      {orden && otras.length === 0 && (
        <div className="gestion-vacia">Este paciente no tiene más órdenes.</div>
      )}

      {orden && otras.length > 0 && (
        <div className="table-scroll otras-tabla">
          <table>
            <thead>
              <tr><th>Examen</th><th>Fecha</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {otras.map((o) => (
                <tr key={o.id} className="fila-clic" onClick={() => onSeleccionar(o.id)}>
                  <td>{o.examen}</td>
                  <td>{o.fecha}</td>
                  <td><span className={`time-badge ${colorEstado[o.estado]}`}>{o.estado}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}