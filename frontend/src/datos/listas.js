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

export const GESTORAS = ['Karen Timotee', 'Shirly Pachajoa'];

export const PARENTESCOS = ['Madre', 'Padre', 'Hija', 'Hermano', 'Paciente', 'Otro'];

// Las 11 frases reales del Excel de la enfermera
export const OBSERVACIONES_LLAMADA = [
  'Pendiente agendamiento por IPS',
  'Refiere entender y aceptar',
  'Paciente informado(a) por WhatsApp',
  'Servicio informado por correo',
  'No fue posible obtener comunicación',
  'Paciente solicita cita',
  'Cita informada por IPS',
  'Paciente informado(a) por IPS',
  'Paciente falleció',
  'Paciente informado(a) presencial en SIAU',
  'Paciente informado(a) por post QX',
    'Cita informada por programación QX',
  'Esposa cancela cita – control 3 meses',
  'Paciente informada por mensaje de texto',
  'Paciente no desea tomar cita por lejanía de agenda',
];

// Frases con regla especial
export const FRASE_FALLIDA = 'No fue posible obtener comunicación';
export const FRASE_IPS = 'Pendiente agendamiento por IPS';
export const ESTADO_IPS = 'REPORTE / IPS';

// Estado que se sugiere según la frase (la enfermera lo puede cambiar)
export function estadoSugerido(frase) {
  if (!frase) return '';
  if (frase === FRASE_FALLIDA) return 'INCOMPLETO';
  if (frase === FRASE_IPS) return ESTADO_IPS;
  return 'RESUELTO / CNC';
}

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
  gestionadoPor: 'Gestionado por',
  respuestaTramite: 'Respuesta del trámite',
  seLlamo: '¿Se llamó?',
  llamadaPor: 'Quién realiza la llamada',
  llamadaFecha: 'Fecha de la llamada',
  llamadaTiempo: 'Tiempo de la llamada (mm:ss)',
  llamadaRecibe: 'Quién recibe la llamada',
  llamadaNombre: 'Nombre de quien recibe',
  llamadaObs: 'Observación de la llamada',
  observaciones: 'Observaciones',
};

// Ordena una lista en español (respeta tildes y ñ) para mostrarla.
// - Si tiene 4 opciones o menos, la deja como está.
// - "Otro" siempre va de último.
// - No cambia la lista original: devuelve una copia ordenada.
// - 'texto' sirve cuando las opciones son objetos (ej: e => e.nombre).
const COMPARADOR = new Intl.Collator('es');

export function ordenarOpciones(lista, texto = (x) => x) {
  if (lista.length <= 4) return lista;
  const esOtro = (x) => String(texto(x)).trim().toLowerCase() === 'otro';
  const normales = lista
    .filter((x) => !esOtro(x))
    .sort((a, b) => COMPARADOR.compare(String(texto(a)), String(texto(b))));
  const otros = lista.filter(esOtro);
  return [...normales, ...otros];
}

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


// Fecha de hoy (sin hora) en el formato que entiende <input type="date">
export function hoyLocal() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- Tarjetas de arriba (Paso 2) ----------

// Más de estos días esperando = "tarde" (POR CONFIRMAR con la enfermera)
export const DIAS_TARDE = 7;

// Cada tarjeta: qué estados cuenta ('' = sin gestión) y desde qué fecha
// se cuentan los días en espera.
export const TARJETAS = [
  { id: 'sin', nombre: 'Sin gestión', estados: [''], desde: 'fechaOrden' },
  {
    id: 'pendiente',
    nombre: 'Pendiente',
    estados: ['PENDIENTE', 'PENDIENTE AGENDA', 'PENDIENTE PATOLOGIA'],
    desde: 'fechaOrden',
  },
  { id: 'llamar', nombre: 'Llamar', estados: ['LLAMAR'], desde: 'respuestaTramite' },
  { id: 'incompleto', nombre: 'Incompleto', estados: ['INCOMPLETO'], desde: 'respuestaTramite' },
  { id: 'ips', nombre: 'Reporte / IPS', estados: ['REPORTE / IPS'], desde: 'respuestaTramite' },
  { id: 'resuelto', nombre: 'Resuelto / CNC', estados: ['RESUELTO / CNC'], desde: 'respuestaTramite' },
  {
    id: 'cerrado',
    nombre: 'Cerrado',
    estados: ['CERRADO', 'CERRADO / Autorizaciones'],
    desde: 'respuestaTramite',
  },
];

// ¿Esta orden cuenta en esta tarjeta?
export function enTarjeta(orden, tarjeta) {
  return tarjeta.estados.includes(orden.estado || '');
}

// Días que han pasado desde una fecha ('2026-11-28') hasta hoy
export function diasDesde(iso) {
  if (!iso) return null;
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  const inicio = new Date(anio, mes - 1, dia);
  const hoy = new Date();
  const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((hoySinHora - inicio) / 86400000);
}

// Lo que muestra una tarjeta: cuántas órdenes, la más antigua y el semáforo
export function resumenTarjeta(ordenes, tarjeta) {
  const lista = ordenes.filter((o) => enTarjeta(o, tarjeta));
  let masAntigua = 0;
  let tardes = 0;
  lista.forEach((o) => {
    // si la orden no tiene la fecha de la tarjeta, usamos la fecha de la orden
    const dias = diasDesde(o[tarjeta.desde] || o.fechaOrden);
    if (dias === null) return;
    if (dias > masAntigua) masAntigua = dias;
    if (dias > DIAS_TARDE) tardes++;
  });

  let semaforo = 'verde';
  if (masAntigua > DIAS_TARDE) semaforo = 'rojo';
  else if (masAntigua >= Math.ceil(DIAS_TARDE / 2)) semaforo = 'amarillo';

  return { cantidad: lista.length, masAntigua, tardes, semaforo };
}


// ---------- Listas que vienen de la base (Paso 50a) ----------

// Color de la etiqueta de cada estado. Un estado nuevo usa el color de su grupo.
const CLASE_POR_ESTADO = {
  'PENDIENTE': 'middle',
  'PENDIENTE AGENDA': 'middle',
  'LLAMAR': 'early',
  'INCOMPLETO': 'middle',
  'REPORTE / IPS': 'early',
  'RESUELTO / CNC': '',
  'CERRADO / Autorizaciones': 'unknown',
};

// Vacía un arreglo y lo llena con lo nuevo, SIN cambiar de arreglo.
// Así los archivos que ya importaron la lista ven el cambio sin tocar su código.
function reemplazar(arreglo, nuevos) {
  arreglo.splice(0, arreglo.length, ...nuevos);
}

// Recibe lo que manda GET /api/listas y cambia las listas de arriba
export function cargarListas(datos) {
  if (datos.estado && datos.estado.length) {
    reemplazar(
      ESTADOS,
      datos.estado.map((e) => ({
        nombre: e.valor,
        cerrado: e.grupo === 'cerradas',
        clase: CLASE_POR_ESTADO[e.valor] ?? (e.grupo === 'cerradas' ? '' : 'middle'),
      })),
    );
  }
  if (datos.gestora && datos.gestora.length) {
    reemplazar(GESTORAS, datos.gestora.map((x) => x.valor));
  }
  if (datos.parentesco && datos.parentesco.length) {
    reemplazar(PARENTESCOS, datos.parentesco.map((x) => x.valor));
  }
  if (datos.frase_llamada && datos.frase_llamada.length) {
    reemplazar(OBSERVACIONES_LLAMADA, datos.frase_llamada.map((x) => x.valor));
  }
}

// ---------- Unidades agrupadas (panel de "Sin gestión") ----------

// Cada grupo junta las unidades cuyo nombre empieza igual ('empieza')
// y, si se indica, que además contengan una palabra ('contiene').
export const GRUPOS_UNIDAD = [
  { id: 'urgencias', nombre: 'Urgencias', empieza: 'URGENCIAS' },
  { id: 'hospitalizacion', nombre: 'Hospitalización', empieza: 'HOSPITALIZACION' },
  { id: 'cuidados-neonatal', nombre: 'Cuidados neonatal', empieza: 'CUIDADOS', contiene: 'NEONATAL' },
  { id: 'cuidados-adultos', nombre: 'Cuidados adultos', empieza: 'CUIDADOS', contiene: 'ADULTOS' },
  { id: 'partos', nombre: 'Sala de partos', empieza: 'SALA DE PARTOS' },
  { id: 'observacion', nombre: 'Observación urgencias', empieza: 'OBSERVACION' },
];

// Quita tildes, pasa a mayúsculas y quita un número inicial ("05 URGENCIAS" -> "URGENCIAS")
function normalizarUnidad(texto) {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .replace(/^\d+\s*/, '');
}

// Cuenta cuántas órdenes de la lista hay en cada grupo (de mayor a menor)
export function contarPorGrupo(lista) {
  const grupos = GRUPOS_UNIDAD.map((g) => ({ ...g, cantidad: 0 }));
  let otras = 0;
  lista.forEach((o) => {
    const u = normalizarUnidad(o.unidad);
    const grupo = grupos.find(
      (g) => u.startsWith(g.empieza) && (!g.contiene || u.includes(g.contiene)),
    );
    if (grupo) grupo.cantidad++;
    else otras++;
  });
  grupos.sort((a, b) => b.cantidad - a.cantidad);
  return { grupos, otras };
}