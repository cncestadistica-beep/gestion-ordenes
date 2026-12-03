// Crea y descarga el archivo Excel con lo que se ve en la tabla.
// Por ahora lo arma el navegador con los datos de ejemplo. Cuando exista el
// backend, el botón le pedirá el archivo a Python con los mismos filtros.
import { CAMPOS_GESTION, infoEstado, verFecha } from '../datos/listas.js';

// '2026-11-30T09:10' -> '30/11/2026 09:10'
function fechaHora(valor) {
  if (!valor) return '';
  const [fecha, hora] = valor.split('T');
  return hora ? `${verFecha(fecha)} ${hora}` : verFecha(fecha);
}

// '2026-11-28' -> fecha real de Excel (así se puede ordenar y filtrar en Excel)
function aFecha(iso) {
  return iso ? new Date(`${iso}T00:00:00Z`) : null;
}

// Si la fecha viene vacía se deja la celda vacía (no el símbolo "—")
function soloFecha(iso) {
  return iso ? verFecha(iso) : '';
}

const FORMATO_FECHA = 'dd/mm/yyyy';

// Columnas de la hoja "Órdenes": primero lo que viene de la base,
// después lo que la enfermera llena a mano.
const COLUMNAS_ORDENES = [
  { header: 'Paciente', key: 'paciente', width: 24 },
  { header: 'Tipo de documento', key: 'tipoDocumento', width: 16 },
  { header: 'Documento', key: 'documento', width: 16 },
  { header: 'Teléfono', key: 'telefono', width: 14 },
  { header: 'Teléfono 2', key: 'telefono2', width: 14 },
  { header: 'Historia', key: 'pacienteId', width: 10 },
  { header: 'Unidad', key: 'unidad', width: 28 },
  { header: 'Servicio', key: 'servicio', width: 22 },
  { header: 'Fecha de egreso', key: 'fechaEgreso', width: 15, style: { numFmt: FORMATO_FECHA } },
  { header: 'Fecha de la orden', key: 'fechaOrden', width: 16, style: { numFmt: FORMATO_FECHA } },
  { header: 'Médico que ordenó', key: 'medico', width: 20 },
  { header: 'Tipo de orden', key: 'tipoOrden', width: 28 },
  { header: 'Orden / examen', key: 'examen', width: 38 },
  { header: 'CIE10', key: 'cie10', width: 9 },
  { header: 'Diagnóstico', key: 'diagnostico', width: 34 },
  { header: 'Estado', key: 'estadoNombre', width: 24 },
  // El resto de campos de gestión (menos "estado", que ya está arriba)
  ...Object.entries(CAMPOS_GESTION)
    .filter(([clave]) => clave !== 'estado')
    .map(([clave, nombre]) => ({ header: nombre, key: clave, width: 26 })),
];

const COLUMNAS_HISTORIAL = [
  { header: 'Fecha del cambio', key: 'fecha', width: 20 },
  { header: 'Paciente', key: 'paciente', width: 24 },
  { header: 'Orden / examen', key: 'examen', width: 38 },
  { header: 'Cambio', key: 'cambio', width: 60 },
  { header: 'Usuario', key: 'usuario', width: 20 },
];

// Pone bonita la primera fila: letras blancas sobre morado, fija y con filtros
function darFormatoEncabezado(hoja, totalColumnas) {
  const fila = hoja.getRow(1);
  fila.height = 22;
  fila.eachCell((celda) => {
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3A2E60' } };
    celda.alignment = { vertical: 'middle', horizontal: 'left' };
  });
  hoja.views = [{ state: 'frozen', ySplit: 1 }];
  hoja.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: totalColumnas },
  };
}

// Fecha de hoy para el nombre del archivo: 2026-12-01
function hoy() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function descargarExcel(ordenes, historial) {
  // La librería es pesada, por eso solo se carga cuando se presiona el botón
  const ExcelJS = (await import('exceljs')).default;
  const libro = new ExcelJS.Workbook();
  libro.creator = 'Gestión de órdenes externas';
  libro.created = new Date();

  // --- Hoja 1: las órdenes que se ven en la tabla ---
  const hoja = libro.addWorksheet('Órdenes');
  hoja.columns = COLUMNAS_ORDENES;
  ordenes.forEach((o) => {
    hoja.addRow({
      ...o,
      respuestaTramite: soloFecha(o.respuestaTramite),
      llamadaFecha: soloFecha(o.llamadaFecha),
    });
  });
  darFormatoEncabezado(hoja, COLUMNAS_ORDENES.length);

  // --- Hoja 2: el historial de esas mismas órdenes ---
  const porId = new Map(ordenes.map((o) => [o.id, o]));
  const hojaHistorial = libro.addWorksheet('Historial');
  hojaHistorial.columns = COLUMNAS_HISTORIAL;
  historial
    .filter((h) => porId.has(h.ordenId))
    .forEach((h) => {
      const o = porId.get(h.ordenId);
      hojaHistorial.addRow({
        fecha: h.fecha,
        paciente: o.paciente,
        examen: o.examen,
        cambio: h.cambio,
        usuario: h.usuario,
      });
    });
  darFormatoEncabezado(hojaHistorial, COLUMNAS_HISTORIAL.length);

  // --- Descargar el archivo ---
  const buffer = await libro.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `ordenes-externas_${hoy()}.xlsx`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}