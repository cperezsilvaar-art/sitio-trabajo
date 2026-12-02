// Sitio de Navidad de la OFICINA CORPORATIVA.
// Reutiliza los marcos y el árbol de ../navidad/ y le suma una intro con música.
// La dirección de la planilla (ENDPOINT) se toma de navidad/config.js. El árbol de la oficina es OTRO, separado del de tiendas.
Object.assign(window.NAV_CONFIG, {
  INTRO: true,
  MUSICA: "navidad",                      // música navideña con campanitas
  MENSAJES: null,                         // en oficina el mensaje es libre
  ARBOL: "oficina",                       // árbol propio, no se mezcla con el de las tiendas
  EMAIL_REQUERIDO: true,                  // para escribir hace falta email corporativo
  APRUEBA_GERENTE: false,                 // lo cuelga quien recibe el mensaje, sin aprobación de gerente/senior                            // muestra la intro con música al entrar
  LUGAR: "Farmatodo · Oficina corporativa",   // texto al pie de los marcos
  SIN_TIENDA: true,                       // sin áreas ni tiendas: todo figura como "Oficina corporativa"
  TIENDAS: [],
  IDEAS: ["¡Gracias por este año juntos!", "Gracias por darnos siempre una mano", "¡Qué buen equipo hicimos!", "Por un 2027 lleno de logros", "¡Feliz Navidad, compañeros!"]
});
