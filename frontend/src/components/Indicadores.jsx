import { useMemo, useState } from "react";
import { indicadoresEjemplo } from "../datos/indicadoresEjemplo";
import "../indicadores.css";

const NOMBRES_MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function etiquetaMes(clave) {
  const [anio, mes] = clave.split("-");
  const nombre = NOMBRES_MES[Number(mes) - 1];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`;
}

// Semáforo: "verde" cumple la meta, "amarillo" está cerca, "rojo" está lejos.
function calcularSemaforo({ valor, meta, tipo, alerta }) {
  if (valor == null) return "gris";
  const margen = (meta * alerta) / 100;
  if (tipo === "mayor") {
    if (valor >= meta) return "verde";
    return valor >= meta - margen ? "amarillo" : "rojo";
  }
  if (valor <= meta) return "verde";
  return valor <= meta + margen ? "amarillo" : "rojo";
}

const TEXTO_SEMAFORO = {
  verde: "Cumple la meta",
  amarillo: "Cerca de la meta",
  rojo: "Fuera de la meta",
  gris: "Sin dato",
};

function formatear(valor, unidad) {
  if (valor == null) return "—";
  const texto = Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace(".", ",");
  return unidad ? `${texto} ${unidad}` : texto;
}

export default function Indicadores() {
  const meses = useMemo(() => {
    const claves = new Set();
    indicadoresEjemplo.forEach((i) => Object.keys(i.valores).forEach((m) => claves.add(m)));
    return [...claves].sort();
  }, []);

  const [mes, setMes] = useState(meses[meses.length - 1]);
  const posicion = meses.indexOf(mes);
  const mesAnterior = posicion > 0 ? meses[posicion - 1] : null;

  return (
    <main className="ind">
      <p className="ind__etiqueta">Cierre de mes</p>
      <h1 className="ind__titulo">
        Indi<span>cadores</span>
      </h1>
      <p className="ind__sub">Resultados mensuales calculados con la información de la página.</p>

      <div className="ind__aviso">
        <span className="ind__chip">Ejemplo</span>
        Esta pantalla está en construcción. Los indicadores que verás aquí son de ejemplo hasta que se confirmen los reales.
      </div>

      <div className="ind__mes" role="group" aria-label="Seleccionar mes">
        <button
          type="button"
          className="ind__mes-btn"
          onClick={() => setMes(meses[posicion - 1])}
          disabled={posicion <= 0}
          aria-label="Mes anterior"
        >
          ‹
        </button>
        <select className="ind__mes-select" value={mes} onChange={(e) => setMes(e.target.value)}>
          {meses.map((m) => (
            <option key={m} value={m}>{etiquetaMes(m)}</option>
          ))}
        </select>
        <button
          type="button"
          className="ind__mes-btn"
          onClick={() => setMes(meses[posicion + 1])}
          disabled={posicion >= meses.length - 1}
          aria-label="Mes siguiente"
        >
          ›
        </button>
      </div>

      <section className="ind__rejilla">
        {indicadoresEjemplo.map((ind) => {
          const valor = ind.valores[mes];
          const previo = mesAnterior ? ind.valores[mesAnterior] : null;
          const semaforo = calcularSemaforo({ valor, meta: ind.meta, tipo: ind.tipo, alerta: ind.alerta });

          let cambio = null;
          if (valor != null && previo != null && previo !== 0) {
            const pct = ((valor - previo) / previo) * 100;
            const mejora = ind.tipo === "mayor" ? pct >= 0 : pct <= 0;
            cambio = { texto: `${pct >= 0 ? "+" : ""}${pct.toFixed(1).replace(".", ",")} %`, mejora };
          }

          return (
            <article key={ind.id} className={`ind__tarjeta ind__tarjeta--${semaforo}`}>
              <header className="ind__tarjeta-cab">
                <h2>{ind.nombre}</h2>
                <span className={`ind__luz ind__luz--${semaforo}`} title={TEXTO_SEMAFORO[semaforo]} aria-hidden="true" />
              </header>
              <p className="ind__valor">{formatear(valor, ind.unidad)}</p>
              <p className="ind__estado">{TEXTO_SEMAFORO[semaforo]}</p>
              <footer className="ind__pie">
                <span>
                  Meta: {ind.tipo === "mayor" ? "mínimo" : "máximo"} {formatear(ind.meta, ind.unidad)}
                </span>
                {cambio && (
                  <span className={cambio.mejora ? "ind__cambio ind__cambio--bien" : "ind__cambio ind__cambio--mal"}>
                    {cambio.texto} vs. mes anterior
                  </span>
                )}
              </footer>
            </article>
          );
        })}
      </section>
    </main>
  );
}