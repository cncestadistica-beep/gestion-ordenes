import { useState } from 'react';

const ESTADOS = ['Pendiente', 'Programada', 'Realizada', 'Cancelada'];
const MEDIOS = ['Teléfono', 'WhatsApp', 'Correo electrónico', 'Presencial'];

// Saca de la orden solo los datos que se pueden gestionar
function datosDeOrden(o) {
  return {
    estado: o.estado,
    fechaCita: o.fechaCita,
    lugar: o.lugar,
    personaNotificada: o.personaNotificada,
    medioContacto: o.medioContacto,
    gestionadoPor: o.gestionadoPor,
    observaciones: o.observaciones,
    motivo: o.motivo,
  };
}

export default function TarjetaGestion({ orden, claseEstado, onGuardar }) {
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(orden ? datosDeOrden(orden) : null);
  const [error, setError] = useState('');

  // Si no hay orden elegida, mostramos el mensaje
  if (!orden) {
    return (
      <section className="card gestion-card">
        <div className="data-heading">
          <h2>Gestión de la orden</h2>
        </div>
        <div className="gestion-vacia">Selecciona una orden de la tabla para gestionarla.</div>
      </section>
    );
  }

  // Cada vez que se escribe en un campo, se actualiza ese dato en el formulario
  const cambiar = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  function guardar() {
    if (form.estado === 'Cancelada' && !form.motivo.trim()) {
      setError('Escribe el motivo de la cancelación para poder guardar.');
      return;
    }
    setError('');
    onGuardar(orden.id, form);
    setEditando(false);
  }

  function descartar() {
    setForm(datosDeOrden(orden));
    setError('');
    setEditando(false);
  }

  const bloqueado = !editando;

  return (
    <section className="card gestion-card">
      <div className="data-heading">
        <h2>Gestión de la orden</h2>
      </div>

      <div className="gestion-ultimo">
        <span className="muted">Último estado:</span>
        <span className={`time-badge ${claseEstado}`}>{orden.estado}</span>
        <b>{orden.paciente}</b>
        <span className="muted">{orden.examen}</span>
      </div>

      <div className="gestion-grid">
        <label className="campo">
          <span>Estado</span>
          <select value={form.estado} onChange={cambiar('estado')} disabled={bloqueado}>
            {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>

        <label className="campo">
          <span>Fecha y hora de la cita</span>
          <input type="datetime-local" value={form.fechaCita} onChange={cambiar('fechaCita')} disabled={bloqueado} />
        </label>

        <label className="campo">
          <span>Lugar</span>
          <input type="text" value={form.lugar} onChange={cambiar('lugar')} disabled={bloqueado} />
        </label>

        <label className="campo">
          <span>Persona notificada</span>
          <input type="text" value={form.personaNotificada} onChange={cambiar('personaNotificada')} disabled={bloqueado} />
        </label>

        <label className="campo">
          <span>Medio de contacto</span>
          <select value={form.medioContacto} onChange={cambiar('medioContacto')} disabled={bloqueado}>
            <option value="">Seleccione...</option>
            {MEDIOS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>

        <label className="campo">
          <span>Gestionado por</span>
          <input type="text" value={form.gestionadoPor} onChange={cambiar('gestionadoPor')} disabled={bloqueado} />
        </label>

        {form.estado === 'Cancelada' && (
          <label className="campo ancho">
            <span>Motivo de la cancelación (obligatorio)</span>
            <input type="text" value={form.motivo} onChange={cambiar('motivo')} disabled={bloqueado} />
          </label>
        )}

        <label className="campo ancho">
          <span>Observaciones</span>
          <textarea value={form.observaciones} onChange={cambiar('observaciones')} disabled={bloqueado} />
        </label>
      </div>

      {error && <div className="gestion-error">{error}</div>}

      <div className="gestion-botones">
        {bloqueado ? (
          <button className="button" onClick={() => setEditando(true)}>Editar gestión</button>
        ) : (
          <>
            <button className="button" onClick={descartar}>Descartar cambios</button>
            <button className="button primary" onClick={guardar}>Guardar cambios</button>
          </>
        )}
      </div>
    </section>
  );
}