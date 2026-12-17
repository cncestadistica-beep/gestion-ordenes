// DATOS DE EJEMPLO: se reemplazan cuando la encargada confirme los indicadores reales.
// tipo: "mayor" = mientras más alto mejor | "menor" = mientras más bajo mejor
// meta: valor objetivo. alerta: margen (en %) dentro del cual se pone amarillo.

export const indicadoresEjemplo = [
  {
    id: "ordenes-recibidas",
    nombre: "Órdenes externas recibidas",
    unidad: "",
    tipo: "mayor",
    meta: 400,
    alerta: 10,
    valores: { "2026-07": 352, "2026-08": 371, "2026-09": 389, "2026-10": 402, "2026-11": 418, "2026-12": 365 },
  },
  {
    id: "ordenes-autorizadas",
    nombre: "Órdenes autorizadas",
    unidad: "%",
    tipo: "mayor",
    meta: 90,
    alerta: 8,
    valores: { "2026-07": 81, "2026-08": 84, "2026-09": 88, "2026-10": 91, "2026-11": 93, "2026-12": 86 },
  },
  {
    id: "tiempo-autorizacion",
    nombre: "Tiempo promedio de autorización",
    unidad: "h",
    tipo: "menor",
    meta: 24,
    alerta: 20,
    valores: { "2026-07": 41, "2026-08": 36, "2026-09": 29, "2026-10": 25, "2026-11": 22, "2026-12": 27 },
  },
  {
    id: "ordenes-rechazadas",
    nombre: "Órdenes rechazadas",
    unidad: "%",
    tipo: "menor",
    meta: 5,
    alerta: 40,
    valores: { "2026-07": 9.5, "2026-08": 8.2, "2026-09": 6.1, "2026-10": 4.8, "2026-11": 4.1, "2026-12": 6.8 },
  },
];