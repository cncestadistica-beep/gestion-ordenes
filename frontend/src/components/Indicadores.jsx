// Pantalla "Indicadores" (cierre de mes).
// Paso 1: solo el esqueleto. Los indicadores se agregan en los siguientes pasos.
import "../indicadores.css";

export default function Indicadores() {
  return (
    <div className="ind-pagina">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CIERRE DE MES</div>
          <h1>
            Indi<span>cadores</span>
          </h1>
          <p>Resultados mensuales calculados con la información de la página.</p>
        </div>
      </div>

      <section className="ind-aviso">
        <span className="ind-etiqueta">EJEMPLO</span>
        Esta pantalla está en construcción. Los indicadores que verás aquí son
        de ejemplo hasta que se confirmen los reales.
      </section>
    </div>
  );
}

