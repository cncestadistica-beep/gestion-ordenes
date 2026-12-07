// Convierte una orden que llega del backend (snake_case) al formato que usa
// la pantalla (camelCase). Así el resto de la página no tiene que cambiar.

// null o undefined -> '' (la pantalla usa texto vacío cuando no hay dato)
function aTexto(valor) {
  return valor === null || valor === undefined ? '' : String(valor);
}

// '2026-11-28T10:30:00' -> '2026-11-28'
function soloFecha(valor) {
  return aTexto(valor).slice(0, 10);
}

// El backend manda true / false / null. La pantalla usa 'Sí' / 'No' / ''
function aSiNo(valor) {
  if (valor === true) return 'Sí';
  if (valor === false) return 'No';
  return '';
}

// "CC 18130615" -> { tipo: 'CC', numero: '18130615' }
function partirDocumento(texto) {
  const partes = aTexto(texto).trim().split(/\s+/);
  if (partes.length > 1) {
    return { tipo: partes[0], numero: partes.slice(1).join(' ') };
  }
  return { tipo: '', numero: partes[0] || '' };
}

export function adaptarOrden(o) {
  const g = o.gestion || {};
  const telefonos = o.telefonos || [];
  const doc = partirDocumento(o.documento);

  return {
    id: o.id,
    formula: o.formula,
    item: o.item,

    // Sirve para agrupar las órdenes de un mismo paciente
    pacienteId: aTexto(o.documento),
    paciente: aTexto(o.paciente),
    tipoDocumento: doc.tipo,
    documento: doc.numero,
    telefono: aTexto(telefonos[0]),
    telefono2: aTexto(telefonos[1]),

    // "05 URGENCIAS" en la tabla; "URGENCIAS" para el filtro de servicio
    unidad: `${aTexto(o.unidad_codigo)} ${aTexto(o.unidad)}`.trim(),
    servicio: aTexto(o.unidad),

    fechaEgreso: soloFecha(o.fecha_egreso),
    fechaOrden: soloFecha(o.fecha_formula),
    medico: aTexto(o.medico),
    tipoOrden: aTexto(o.tipo),
    examen: aTexto(o.descripcion),
    cantidad: o.cantidad,
    aprobadaLinea: aTexto(o.aprobada_linea),
    cie10: aTexto(o.diagnostico_codigo),
    diagnostico: aTexto(o.diagnostico),
    yaNoAparece: Boolean(g.ya_no_aparece),

    // Lo que ya gestionó la enfermera (vacío si todavía no hay gestión)
    estado: aTexto(g.estado),
    gestionadoPor: aTexto(g.gestionado_por),
    respuestaTramite: soloFecha(g.respuesta_tramite),
    seLlamo: aSiNo(g.se_llamo),
    llamadaPor: aTexto(g.llamada_por),
    llamadaFecha: soloFecha(g.llamada_fecha),
    llamadaTiempo: aTexto(g.llamada_tiempo),
    llamadaRecibe: aTexto(g.llamada_recibe),
    llamadaNombre: aTexto(g.llamada_nombre),
    llamadaObs: aTexto(g.llamada_obs),
    observaciones: aTexto(g.observaciones),
  };
}