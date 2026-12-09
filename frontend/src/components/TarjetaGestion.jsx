import { useState } from "react";
import {
  ESTADOS,
  GESTORAS,
  PARENTESCOS,
  OBSERVACIONES_LLAMADA,
  CAMPOS_GESTION,
  FRASE_FALLIDA,
  FRASE_IPS,
  ESTADO_IPS,
  estadoSugerido,
  infoEstado,
  verFecha,
  hoyLocal,
} from "../datos/listas.js";

const OTRO = "__otro__";
const PENDIENTES = ["PENDIENTE", "PENDIENTE AGENDA"];

// Datos de la llamada que se borran cuando "¿Se llamó?" es No
const LLAMADA_VACIA = {
  llamadaPor: "",
  llamadaFecha: "",
  llamadaTiempo: "",
  llamadaRecibe: "",
  llamadaNombre: "",
};



// Saca de la orden solo los datos que la enfermera puede gestionar
function datosDeOrden(o) {
  const datos = {};
  Object.keys(CAMPOS_GESTION).forEach((campo) => {
    datos[campo] = o[campo] || "";
  });
  return datos;
}

// Si el nombre guardado no es de la lista, la tarjeta arranca en "Otro"
function esOtro(nombre) {
  return Boolean(nombre) && !GESTORAS.includes(nombre);
}

// --- Campos pequeños (están afuera para que React no los reinicie al escribir) ---

// Lista cerrada: solo se puede elegir una opción
// --- Campos pequeños (están afuera para que React no los reinicie al escribir) ---

// Lista cerrada: solo se puede elegir una opción
function Lista({ etiqueta, valor, onCambio, opciones, bloqueado, conOtro }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <select
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        disabled={bloqueado}
      >
        <option value="">Seleccione...</option>
        {opciones.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
        {conOtro && <option value={OTRO}>Otro (escribir nombre)</option>}
      </select>
    </label>
  );
}

// Campo de texto, fecha u hora
function Texto({
  etiqueta,
  valor,
  onCambio,
  bloqueado,
  tipo = "text",
  placeholder,
}) {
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

// Tiempo de la llamada: solo números, y pone los dos puntos solo (mm:ss)
function TiempoLlamada({ etiqueta, valor, onCambio, bloqueado }) {
  function formatear(texto) {
    const numeros = texto.replace(/\D/g, "").slice(0, 4);
    if (numeros.length <= 2) return numeros;
    return numeros.slice(0, 2) + ":" + numeros.slice(2);
  }

  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        value={valor}
        placeholder="Ej: 02:15"
        onChange={(e) => onCambio(formatear(e.target.value))}
        disabled={bloqueado}
      />
    </label>
  );
}

// Solo fecha, con botón "Hoy" que la llena sola
function FechaHoy({ etiqueta, valor, onCambio, bloqueado }) {
  return (
    <div className="campo">
      <span>{etiqueta}</span>
      <div className="campo-con-boton">
        <input
          type="date"
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          disabled={bloqueado}
        />
        <button
          type="button"
          className="button subtle"
          onClick={() => onCambio(hoyLocal())}
          disabled={bloqueado}
        >
          Hoy
        </button>
      </div>
    </div>
  );
}


  
  export default function TarjetaGestion({ orden, onGuardar }) {
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(orden ? datosDeOrden(orden) : null);
  const [otroActivo, setOtroActivo] = useState(
    orden ? esOtro(orden.gestionadoPor) : false,
  );
  const [otroLlamadaActivo, setOtroLlamadaActivo] = useState(   
    orden ? esOtro(orden.llamadaPor) : false,                   
  );                                                            
  const [error, setError] = useState("");

  // Si no hay orden elegida, mostramos el mensaje
  if (!orden) {
    return (
      <section className="card gestion-card">
        <div className="data-heading">
          <h2>Gestión de la orden</h2>
        </div>
        <div className="gestion-vacia">
          Selecciona una orden de la tabla para gestionarla.
        </div>
      </section>
    );
  }

  const bloqueado = !editando;
  const estado = infoEstado(orden.estado);
  const esIPS = form.estado === ESTADO_IPS;
  const hayLlamada = form.seLlamo === "Sí";
  const fallida = form.llamadaObs === FRASE_FALLIDA;
  // La frase de IPS no se elige a mano: la pone sola el estado REPORTE / IPS
  const FRASES_LLAMADA = OBSERVACIONES_LLAMADA.filter((f) => f !== FRASE_IPS);

  // poner('lugar')('Clínica Norte') cambia solo ese campo del formulario
  const poner = (campo) => (valor) => setForm({ ...form, [campo]: valor });

  // Lo que se ve en la lista de "Gestionado por"
  const valorLista = otroActivo ? OTRO : form.gestionadoPor;

  function cambiarGestionador(valor) {
    if (valor === OTRO) {
      setOtroActivo(true);
      // Si venía una enfermera de la lista, se limpia para escribir otro nombre
      if (GESTORAS.includes(form.gestionadoPor)) {
        setForm({ ...form, gestionadoPor: "" });
      }
    } else {
      setOtroActivo(false);
      setForm({ ...form, gestionadoPor: valor });
    }
  }
  // Lo que se ve en la lista de "Quién realiza la llamada"
  const valorListaLlamada = otroLlamadaActivo ? OTRO : form.llamadaPor;

  function cambiarLlamadaPor(valor) {
    if (valor === OTRO) {
      setOtroLlamadaActivo(true);
      if (GESTORAS.includes(form.llamadaPor)) {
        setForm({ ...form, llamadaPor: "" });
      }
    } else {
      setOtroLlamadaActivo(false);
      setForm({ ...form, llamadaPor: valor });
    }
  }


  // Al cambiar el estado: llena la respuesta con hoy y aplica la regla de IPS
  function cambiarEstado(valor) {
    const nuevo = { ...form, estado: valor };
    if (valor && !PENDIENTES.includes(valor) && !form.respuestaTramite) {
      nuevo.respuestaTramite = hoyLocal();
    }
    if (valor === ESTADO_IPS) {
      Object.assign(nuevo, LLAMADA_VACIA, {
        seLlamo: "No",
        llamadaObs: FRASE_IPS,
      });
    } else if (form.estado === ESTADO_IPS && form.llamadaObs === FRASE_IPS) {
      nuevo.llamadaObs = "";
      nuevo.seLlamo = "";
    }
    setForm(nuevo);
  }

  // Interruptor "¿Se llamó?": si es No, se borran los datos de la llamada
    function cambiarSeLlamo(valor) {
    if (valor === "No") {
      setForm({ ...form, ...LLAMADA_VACIA, llamadaObs: "", seLlamo: "No" });
      setOtroLlamadaActivo(false);   // ← NUEVO
    } else {
      setForm({ ...form, seLlamo: valor });
    }
  }

  // Al elegir la frase: se sugiere el estado (se puede cambiar después)
  function cambiarFrase(valor) {
    const nuevo = { ...form, llamadaObs: valor };
    const sugerido = estadoSugerido(valor);
    if (sugerido) nuevo.estado = sugerido;
    if (valor === FRASE_FALLIDA) {
      nuevo.llamadaTiempo = "";
      nuevo.llamadaRecibe = "";
      nuevo.llamadaNombre = "";
    }
    setForm(nuevo);
  }

  async function guardar() {
    if (!form.estado) {
      setError("Elige el estado de la orden para poder guardar.");
      return;
    }
    if (!form.gestionadoPor.trim()) {
      setError("Elige o escribe quién gestiona la orden.");
      return;
    }
    if (
      form.respuestaTramite &&
      orden.fechaOrden &&
      form.respuestaTramite < orden.fechaOrden
    ) {
      setError(
        "La respuesta del trámite no puede ser anterior a la fecha de la orden.",
      );
      return;
    }
    if (form.seLlamo === "Sí") {
      if (!form.llamadaPor || !form.llamadaFecha || !form.llamadaObs) {
        setError(
          "Completa quién llamó, la fecha y la observación de la llamada.",
        );
        return;
      }
      if (form.llamadaObs !== FRASE_FALLIDA) {
        if (!/^\d{1,3}:[0-5]\d$/.test(form.llamadaTiempo)) {
          setError(
            "Escribe el tiempo de la llamada como mm:ss, por ejemplo 02:15.",
          );
          return;
        }
        if (!form.llamadaRecibe) {
          setError("Elige quién recibió la llamada.");
          return;
        }
      }
    }
    const salioBien = await onGuardar(orden.id, {
      ...form,
      gestionadoPor: form.gestionadoPor.trim(),
    });
    if (salioBien) setEditando(false);
  }

    function descartar() {
    const original = datosDeOrden(orden);
    setForm(original);
    setOtroActivo(esOtro(original.gestionadoPor));
    setOtroLlamadaActivo(esOtro(original.llamadaPor));   // ← NUEVO
    setError("");
    setEditando(false);
  }

  // Datos que vienen de la base: solo se leen, no se editan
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

      <div className="gestion-grid">
        <h3 className="gestion-titulo">Trámite</h3>
        <label className="campo">
          <span>Estado</span>
          <select
            value={form.estado}
            onChange={(e) => cambiarEstado(e.target.value)}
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
            onCambio={poner("gestionadoPor")}
            bloqueado={bloqueado}
            placeholder="Escribe el nombre completo"
          />
        )}
        <FechaHoy
          etiqueta="Respuesta del trámite"
          valor={form.respuestaTramite}
          onCambio={poner("respuestaTramite")}
          bloqueado={bloqueado}
        />

        <h3 className="gestion-titulo">Llamada al paciente</h3>
        {esIPS ? (
          <div className="campo ancho">
            <span className="muted">
              REPORTE / IPS: no se llama. La observación queda fija: {FRASE_IPS}
              .
            </span>
          </div>
        ) : (
          <>
            <Lista
              etiqueta="¿Se llamó?"
              valor={form.seLlamo}
              onCambio={cambiarSeLlamo}
              opciones={["Sí", "No"]}
              bloqueado={bloqueado}
            />
            {hayLlamada && (
              <>
                <Lista
                  etiqueta="Quién realiza la llamada"
                  valor={valorListaLlamada}
                  onCambio={cambiarLlamadaPor}
                  opciones={GESTORAS}
                  conOtro
                  bloqueado={bloqueado}
                />
                {otroLlamadaActivo && (
                  <Texto
                    etiqueta="Nombre de quien llama"
                    valor={form.llamadaPor}
                    onCambio={poner("llamadaPor")}
                    bloqueado={bloqueado}
                    placeholder="Escribe el nombre completo"
                  />
                )}
                <FechaHoy
                  etiqueta="Fecha de la llamada"
                  valor={form.llamadaFecha}
                  onCambio={poner("llamadaFecha")}
                  bloqueado={bloqueado}
                />
                <Lista
                  etiqueta="Observación de la llamada"
                  valor={form.llamadaObs}
                  onCambio={cambiarFrase}
                  opciones={FRASES_LLAMADA}
                  bloqueado={bloqueado}
                />
                {!fallida && (
                  <>
                    <TiempoLlamada
                      etiqueta="Tiempo de la llamada (mm:ss)"
                      valor={form.llamadaTiempo}
                      onCambio={poner("llamadaTiempo")}
                      bloqueado={bloqueado}
                    />
                    <Lista
                      etiqueta="Quién recibe la llamada"
                      valor={form.llamadaRecibe}
                      onCambio={poner("llamadaRecibe")}
                      opciones={PARENTESCOS}
                      bloqueado={bloqueado}
                    />
                    <Texto
                      etiqueta="Nombre de quien recibe (opcional)"
                      valor={form.llamadaNombre}
                      onCambio={poner("llamadaNombre")}
                      bloqueado={bloqueado}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}

        <h3 className="gestion-titulo">Observaciones</h3>
        <label className="campo ancho">
          <span>Observaciones (opcional)</span>
          <textarea
            value={form.observaciones}
            onChange={(e) => poner("observaciones")(e.target.value)}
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
