import { useState } from 'react';
import {
  ESTADOS,
  MEDIOS_LLEGADA,
  GESTORAS,
  IPS_PRIMARIAS,
  PARENTESCOS,
  OBSERVACIONES_LLAMADA,
  CAMPOS_GESTION,
  infoEstado,
  verFecha,
  ahoraLocal,
} from '../datos/listas.js';

const OTRO = '__otro__';

// Saca de la orden solo los datos que la enfermera puede gestionar
function datosDeOrden(o) {
  const datos = {};
  Object.keys(CAMPOS_GESTION).forEach((campo) => {
    datos[campo] = o[campo] || '';
  });
  return datos;
}

// Si el nombre guardado no es de la lista, la tarjeta arranca en "Otro"
function esOtro(nombre) {
  return Boolean(nombre) && !GESTORAS.includes(nombre);
}

// --- Campos pequeños (están afuera para que React no los reinicie al escribir) ---

// Lista cerrada: solo se puede elegir una opción
function Lista({ etiqueta, valor, onCambio, opciones, bloqueado }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <select value={valor} onChange={(e) => onCambio(e.target.value)} disabled={bloqueado}>
        <option value="">Seleccione...</option>
        {opciones.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}

// Campo de texto, fecha u hora
function Texto({ etiqueta, valor, onCambio, bloqueado, tipo = 'text', placeholder }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <input
        type={tipo}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => onCambio(e.target.value)}
        disabled={bloqueado}
      />
    </label>
  );
}

// Fecha y hora con botón "Ahora" que la llena sola
function FechaAhora({ etiqueta, valor, onCambio, bloqueado }) {
  return (
    <div className="campo">
      <span>{etiqueta}</span>
      <div className="campo-con-boton">
        <input
          type="datetime-local"
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          disabled={bloqueado}
        />
        <button
          type="button"
          className="button subtle"
          onClick={() => onCambio(ahoraLocal())}
          disabled={bloqueado}
        >
          Ahora
        </button>
      </div>
    </div>
  );
}

export default function TarjetaGestion({ orden, onGuardar }) {
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(orden ? datosDeOrden(orden) : null);
  const [otroActivo, setOtroActivo] = useState(orden ? esOtro(orden.gestionadoPor) : false);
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

  const bloqueado = !editando;
  const estado = infoEstado(orden.estado);

  // poner('lugar')('Clínica Norte') cambia solo ese campo del formulario
  const poner = (campo) => (valor) => setForm({ ...form, [campo]: valor });

  // Lo que se ve en la lista de "Gestionado por"
  const valorLista = otroActivo ? OTRO : form.gestionadoPor;

  function cambiarGestionador(valor) {
    if (valor === OTRO) {
      setOtroActivo(true);
      // Si venía una enfermera de la lista, se limpia para escribir otro nombre
      if (GESTORAS.includes(form.gestionadoPor)) {
        setForm({ ...form, gestionadoPor: '' });
      }
    } else {
      setOtroActivo(false);
      setForm({ ...form, gestionadoPor: valor });
    }
  }

  function guardar() {
    if (!form.estado) {
      setError('Elige el estado de la orden para poder guardar.');
      return;
    }
    if (!form.gestionadoPor.trim()) {
      setError('Elige o escribe quién gestiona la orden.');
      return;
    }
    setError('');
    onGuardar(orden.id, { ...form, gestionadoPor: form.gestionadoPor.trim() });
    setEditando(false);
  }

  function descartar() {
    const original = datosDeOrden(orden);
    setForm(original);
    setOtroActivo(esOtro(original.gestionadoPor));
    setError('');
    setEditando(false);
  }

  // Datos que vienen de la base: solo se leen, no se editan
  const datosBase = [
    ['Paciente', orden.paciente],
    ['Documento', `${orden.tipoDocumento} ${orden.documento}`],
    ['Teléfonos', [orden.telefono, orden.telefono2].filter(Boolean).join(' / ') || '—'],
    ['Historia', orden.pacienteId],
    ['Unidad', orden.unidad],
    ['Servicio', orden.servicio],
    ['Fecha de egreso', verFecha(orden.fechaEgreso)],
    ['Fecha de la orden', verFecha(orden.fechaOrden)],
    ['Médico que ordenó', orden.medico],
    ['Tipo de orden', orden.tipoOrden],
    ['Orden / examen', orden.examen],
    ['Diagnóstico', `${orden.cie10} · ${orden.diagnostico}`],
  ];

  return (
    <section className="card gestion-card">
      <div className="data-heading">
        <h2>Gestión de la orden</h2>
      </div>

      <div className="gestion-ultimo">
        <span className="muted">Último estado:</span>
        <span className={`time-badge ${estado.clase}`}>{estado.nombre}</span>
        <b>{orden.paciente}</b>
        <span className="muted">{orden.examen}</span>
      </div>

      {orden.yaNoAparece && (
        <div className="aviso-ya-no">
          Esta orden ya no aparece en la base. Se conserva tu gestión, pero conviene revisarla.
        </div>
      )}

      <div className="datos-orden">
        {datosBase.map(([etiqueta, valor]) => (
          <div key={etiqueta}>
            <span>{etiqueta}</span>
            <b>{valor}</b>
          </div>
        ))}
      </div>

      <div className="gestion-grid">
        <h3 className="gestion-titulo">Solicitud</h3>
        <FechaAhora
          etiqueta="Fecha y hora de la solicitud"
          valor={form.fechaSolicitud}
          onCambio={poner('fechaSolicitud')}
          bloqueado={bloqueado}
        />
        <Lista
          etiqueta="Medio por el que llega"
          valor={form.medioLlegada}
          onCambio={poner('medioLlegada')}
          opciones={MEDIOS_LLEGADA}
          bloqueado={bloqueado}
        />
        <Lista
          etiqueta="IPS primaria"
          valor={form.ipsPrimaria}
          onCambio={poner('ipsPrimaria')}
          opciones={IPS_PRIMARIAS}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Solicitud de especialidad"
          valor={form.solicitudEspecialidad}
          onCambio={poner('solicitudEspecialidad')}
          bloqueado={bloqueado}
        />

        <h3 className="gestion-titulo">Trámite</h3>
        <label className="campo">
          <span>Estado</span>
          <select
            value={form.estado}
            onChange={(e) => poner('estado')(e.target.value)}
            disabled={bloqueado}
          >
            <option value="">Seleccione...</option>
            {ESTADOS.map((e) => (
              <option key={e.nombre} value={e.nombre}>
                {e.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Gestionado por (quién tramita)</span>
          <select
            value={valorLista}
            onChange={(e) => cambiarGestionador(e.target.value)}
            disabled={bloqueado}
          >
            <option value="">Seleccione...</option>
            {GESTORAS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={OTRO}>Otro (escribir nombre)</option>
          </select>
        </label>
        {otroActivo && (
          <Texto
            etiqueta="Nombre de quien gestiona"
            valor={form.gestionadoPor}
            onCambio={poner('gestionadoPor')}
            bloqueado={bloqueado}
            placeholder="Escribe el nombre completo"
          />
        )}
        <FechaAhora
          etiqueta="Fecha y hora del trámite"
          valor={form.fechaTramite}
          onCambio={poner('fechaTramite')}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Respuesta del trámite (fecha)"
          tipo="date"
          valor={form.respuestaTramite}
          onCambio={poner('respuestaTramite')}
          bloqueado={bloqueado}
        />

        <h3 className="gestion-titulo">Cita</h3>
        <Texto
          etiqueta="Fecha de la cita"
          tipo="date"
          valor={form.citaFecha}
          onCambio={poner('citaFecha')}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Hora de la cita"
          tipo="time"
          valor={form.citaHora}
          onCambio={poner('citaHora')}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Médico"
          valor={form.citaMedico}
          onCambio={poner('citaMedico')}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Lugar"
          valor={form.citaLugar}
          onCambio={poner('citaLugar')}
          bloqueado={bloqueado}
        />

        <h3 className="gestion-titulo">Llamada al paciente</h3>
        <Lista
          etiqueta="Quién realiza la llamada"
          valor={form.llamadaPor}
          onCambio={poner('llamadaPor')}
          opciones={GESTORAS}
          bloqueado={bloqueado}
        />
        <FechaAhora
          etiqueta="Fecha y hora de la llamada"
          valor={form.llamadaFecha}
          onCambio={poner('llamadaFecha')}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Tiempo de la llamada"
          valor={form.llamadaTiempo}
          onCambio={poner('llamadaTiempo')}
          bloqueado={bloqueado}
          placeholder="Ej: 3 min"
        />
        <Lista
          etiqueta="Quién recibe la llamada"
          valor={form.llamadaRecibe}
          onCambio={poner('llamadaRecibe')}
          opciones={PARENTESCOS}
          bloqueado={bloqueado}
        />
        <Texto
          etiqueta="Nombre de quien recibe (opcional)"
          valor={form.llamadaNombre}
          onCambio={poner('llamadaNombre')}
          bloqueado={bloqueado}
        />
        <Lista
          etiqueta="Observación de la llamada"
          valor={form.llamadaObs}
          onCambio={poner('llamadaObs')}
          opciones={OBSERVACIONES_LLAMADA}
          bloqueado={bloqueado}
        />

        <h3 className="gestion-titulo">Observaciones</h3>
        <label className="campo ancho">
          <span>Observaciones</span>
          <textarea
            value={form.observaciones}
            onChange={(e) => poner('observaciones')(e.target.value)}
            disabled={bloqueado}
          />
        </label>
      </div>

      {error && <div className="gestion-error">{error}</div>}

      <div className="gestion-botones">
        {bloqueado ? (
          <button className="button" onClick={() => setEditando(true)}>
            Editar gestión
          </button>
        ) : (
          <>
            <button className="button" onClick={descartar}>
              Descartar cambios
            </button>
            <button className="button primary" onClick={guardar}>
              Guardar cambios
            </button>
          </>
        )}
      </div>
    </section>
  );
}