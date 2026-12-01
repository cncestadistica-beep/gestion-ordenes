// Listas cerradas y ayudas del formulario de gestión.
// Cuando la base esté conectada, estas listas saldrán de las tablas de
// gestion_ordenes (estado_gestion, ips_primaria, medio_llegada, gestora...).

// Los 7 estados del Excel. "cerrado" = la orden ya terminó.
// "clase" = el color de la etiqueta (las clases ya existen en styles.css).
export const ESTADOS = [
  { nombre: 'PENDIENTE', cerrado: false, clase: 'middle' },
  { nombre: 'PENDIENTE AGENDA', cerrado: false, clase: 'middle' },
  { nombre: 'LLAMAR', cerrado: false, clase: 'early' },
  { nombre: 'INCOMPLETO', cerrado: false, clase: 'middle' },
  // POR CONFIRMAR con la enfermera: ¿REPORTE / IPS es abierto o cerrado?
  { nombre: 'REPORTE / IPS', cerrado: false, clase: 'early' },
  { nombre: 'RESUELTO / CNC', cerrado: true, clase: '' },
  { nombre: 'CERRADO / Autorizaciones', cerrado: true, clase: 'unknown' },
];

export const SIN_GESTION = 'Sin gestión';

export const MEDIOS_LLEGADA = ['WhatsApp', 'Correo'];

export const GESTORAS = ['Karen Timotee', 'Shirly Pachajoa'];

export const IPS_PRIMARIAS = [
  'Cámbulos',
  'Buenaventura',
  'Ser Salud',
  'Nororiente',
  'Yumbo',
  'Palmira',
  'Jamundí',
  'Río Cauca',
  'CIS Emcali',
];

export const PARENTESCOS = ['Madre', 'Padre', 'Hija', 'Hermano', 'Paciente'];

// EJEMPLOS: cámbialas por las frases reales de la tabla observacion_llamada
export const OBSERVACIONES_LLAMADA = [
  'Contesta y confirma la cita',
  'No contesta',
  'Número equivocado',
  'Teléfono apagado',
  'Se deja mensaje',
  'Solicita llamar más tarde',
  'Ya tiene la cita agendada',
  'Rechaza la cita',
];

// Los 6 servicios que se gestionan
export const SERVICIOS = [
  'Urgencias',
  'Urgencias pediátricas',
  'UCI neonatal',
  'UCI adulto',
  'Hospitalización',
  'Gineco/obstetricia',
];

// Campos que la enfermera llena a mano (clave -> nombre bonito).
// Sirve para armar el formulario vacío y para escribir el historial.
export const CAMPOS_GESTION = {
  estado: 'Estado',
  fechaSolicitud: 'Fecha y hora de la solicitud',
  medioLlegada: 'Medio por el que llega',
  ipsPrimaria: 'IPS primaria',
  solicitudEspecialidad: 'Solicitud de especialidad',
  gestionadoPor: 'Gestionado por',
  fechaTramite: 'Fecha y hora del trámite',
  respuestaTramite: 'Respuesta del trámite',
  citaFecha: 'Fecha de la cita',
  citaHora: 'Hora de la cita',
  citaMedico: 'Médico de la cita',
  citaLugar: 'Lugar de la cita',
  llamadaPor: 'Quién realiza la llamada',
  llamadaFecha: 'Fecha y hora de la llamada',
  llamadaTiempo: 'Tiempo de la llamada',
  llamadaRecibe: 'Quién recibe la llamada',
  llamadaNombre: 'Nombre de quien recibe',
  llamadaObs: 'Observación de la llamada',
  observaciones: 'Observaciones',
};

// Datos de la etiqueta de un estado ('' = todavía sin gestión)
export function infoEstado(nombre) {
  if (!nombre) return { nombre: SIN_GESTION, cerrado: false, clase: 'late' };
  return (
    ESTADOS.find((e) => e.nombre === nombre) || {
      nombre,
      cerrado: false,
      clase: 'unknown',
    }
  );
}

// En cuál de los 3 grupos cae una orden: 'sin' | 'gestion' | 'cerradas'
export function grupoDe(orden) {
  if (!orden.estado) return 'sin';
  return infoEstado(orden.estado).cerrado ? 'cerradas' : 'gestion';
}

// '2026-11-28' o '2026-11-28T10:30' -> '28/11/2026'
export function verFecha(iso) {
  if (!iso) return '—';
  const [anio, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

// Hora actual en el formato que entiende <input type="datetime-local">
export function ahoraLocal() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}