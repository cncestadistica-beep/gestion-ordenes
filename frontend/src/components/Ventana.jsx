import { useEffect, useRef } from "react";

// Ventana emergente que se puede usar en cualquier parte:
// fondo oscuro, caja blanca, botón X, y se cierra con la tecla Esc.
// - onCerrar: lo que pasa al cerrar (X, Esc o clic afuera)
// - bloquearClicAfuera: si es true, el clic en el fondo NO cierra la ventana
export default function Ventana({
  titulo,
  subtitulo,
  onCerrar,
  children,
  ancho = 1000,
  bloquearClicAfuera = false,
}) {
  const cajaRef = useRef(null);
  // Guardamos la última versión de onCerrar para no reiniciar el efecto
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  useEffect(() => {
    function alTeclear(e) {
      if (e.key === "Escape") cerrarRef.current();
    }
    window.addEventListener("keydown", alTeclear);

    // Mientras la ventana está abierta, la página de atrás no se desplaza
    const overflowAntes = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Ponemos el foco dentro de la ventana
    if (cajaRef.current) cajaRef.current.focus();

    return () => {
      window.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = overflowAntes;
    };
  }, []);

  return (
    <div
      className="ventana-fondo"
      onMouseDown={(e) => {
        // Solo si el clic fue en el fondo oscuro (no dentro de la caja)
        if (e.target === e.currentTarget && !bloquearClicAfuera) onCerrar();
      }}
    >
      <div
        className="ventana"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        style={{ maxWidth: ancho }}
        ref={cajaRef}
        tabIndex={-1}
      >
        <div className="ventana-encabezado">
          <div>
            <h2>{titulo}</h2>
            {subtitulo && <div className="ventana-sub">{subtitulo}</div>}
          </div>
          <button
            type="button"
            className="ventana-x"
            onClick={onCerrar}
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>
        <div className="ventana-cuerpo">{children}</div>
      </div>
    </div>
  );
}

