// Sitio de Navidad de la OFICINA CORPORATIVA.
// Reutiliza los marcos y el árbol de ../navidad/ y le suma una intro con música.
// La dirección de la planilla (ENDPOINT) se toma de navidad/config.js: oficina y tiendas comparten el árbol.
Object.assign(window.NAV_CONFIG, {
  INTRO: true,                            // muestra la intro con música al entrar
  LUGAR: "Farmatodo · Oficina corporativa",   // texto al pie de los marcos
  SIN_TIENDA: true,                       // sin áreas ni tiendas: todo figura como "Oficina corporativa"
  TIENDAS: [],
  IDEAS: ["¡Gracias por este año juntos!", "Gracias por darnos siempre una mano", "¡Qué buen equipo hicimos!", "Por un 2027 lleno de logros", "¡Feliz Navidad, compañeros!"]
});
