import { infoEstado, verFecha } from '../datos/listas.js';

export default function OtrasOrdenes({ orden, ordenes, onSeleccionar, onCopiarLlamada }) {
  // 1) primero se define "otras"
  // Si la orden no trae documento, no se agrupa con nadie (evita mezclar pacientes)
  const otras =
    orden && orden.pacienteId
      ? ordenes.filter(
          (o) => o.pacienteId === orden.pacienteId && o.id !== orden.id,
        )
      : [];

  // 2) después, el bloque nuevo que usa "otras"
  const destinos = otras.filter(
    (o) => !infoEstado(o.estado).cerrado && !o.llamadaFecha,
  );
  const puedeCopiar =
    orden && orden.seLlamo === 'Sí' && orden.llamadaFecha && destinos.length > 0;

  function copiar() {
    const n = destinos.length;
    const ok = window.confirm(
      `Se copiará quién llamó, la fecha, el tiempo y quién recibió a ${n} ${n === 1 ? 'orden' : 'órdenes'}. No se copia el estado ni la observación. ¿Continuar?`,
    );
    if (ok) onCopiarLlamada(orden.id, destinos.map((o) => o.id));
  }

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

            {puedeCopiar && (
        <div className="copiar-llamada">
          <button className="button" onClick={copiar}>
            Copiar la llamada a {destinos.length}{' '}
            {destinos.length === 1 ? 'orden' : 'órdenes'}
          </button>
        </div>
      )}
    </section>
  );
}