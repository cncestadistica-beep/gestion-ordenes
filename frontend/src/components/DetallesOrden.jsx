import Ventana from "./Ventana.jsx";
import HistorialOrden from "./HistorialOrden.jsx";
import { infoEstado, verFecha } from "../datos/listas.js";

// Ventana "Detalles": los datos fijos de la orden (solo lectura) y su historial
export default function DetallesOrden({ orden, historial, onCerrar }) {
  const estado = infoEstado(orden.estado);

  // Datos que vienen de la base de la clínica: solo se leen, no se editan
  const datosBase = [
    ["Paciente", orden.paciente],
    ["Documento", `${orden.tipoDocumento} ${orden.documento}`],
    [
      "Teléfonos",
      [orden.telefono, orden.telefono2].filter(Boolean).join(" / ") || "—",
    ],
    ["Historia", orden.pacienteId],
    ["Unidad", orden.unidad],
    ["Servicio", orden.servicio],
    ["Fecha de egreso", verFecha(orden.fechaEgreso)],
    ["Fecha de la orden", verFecha(orden.fechaOrden)],
    ["Médico que ordenó", orden.medico],
    ["Tipo de orden", orden.tipoOrden],
    ["Orden / examen", orden.examen],
    ["Diagnóstico", `${orden.cie10} · ${orden.diagnostico}`],
  ];

  return (
    <Ventana
      titulo="Detalles de la orden"
      subtitulo={
        <>
          <b>{orden.paciente}</b> · {orden.examen}
        </>
      }
      onCerrar={onCerrar}
    >
      <div className="gestion-ultimo">
        <span className="muted">Estado actual:</span>
        <span className={`time-badge ${estado.clase}`}>{estado.nombre}</span>
      </div>

      {orden.yaNoAparece && (
        <div className="aviso-ya-no">
          Esta orden ya no aparece en la base. Se conserva tu gestión, pero
          conviene revisarla.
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

      <HistorialOrden orden={orden} historial={historial} />
    </Ventana>
  );
}