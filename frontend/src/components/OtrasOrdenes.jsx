import { infoEstado, verFecha } from '../datos/listas.js';

export default function OtrasOrdenes({ orden, ordenes, onSeleccionar }) {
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
              <tr>
                <th>Orden</th>
                <th>Tipo</th>
                <th>Egreso</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {otras.map((o) => {
                const estado = infoEstado(o.estado);
                return (
                  <tr key={o.id} className="fila-clic" onClick={() => onSeleccionar(o.id)}>
                    <td>{o.examen}</td>
                    <td>{o.tipoOrden}</td>
                    <td>{verFecha(o.fechaEgreso)}</td>
                    <td>
                      <span className={`time-badge ${estado.clase}`}>{estado.nombre}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}