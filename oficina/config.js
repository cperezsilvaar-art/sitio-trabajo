// Sitio de Navidad de la OFICINA CENTRAL.
// Reutiliza los marcos y el árbol de ../navidad/ y le suma una intro con música.
window.NAV_CONFIG = {
  // Misma URL que navidad/config.js → oficina y tiendas comparten UN solo árbol.
  // Otra URL (otra planilla) → la oficina tiene su propio árbol.
  ENDPOINT: "",
  ANIO_NUEVO: 2027,
  INTRO: true,                       // muestra la intro con música al entrar
  LUGAR: "Farmatodo · Oficina central", // texto al pie de los marcos
  SIN_TIENDA: true,                  // sin áreas ni tiendas: todo figura como "Oficina central"
  TIENDAS: [],
  IDEAS: ["¡Gracias por este año juntos!", "Gracias por darnos siempre una mano", "¡Qué buen equipo hicimos!", "Por un 2027 lleno de logros", "¡Feliz Navidad, compañeros!"],
  DEMO: [
    ["Paula M.", "Oficina central", "Todo el equipo", "Gracias por acompañarnos en cada cierre de mes. ¡Felices fiestas!", "dorado"],
    ["Germán S.", "Oficina central", "Todo el equipo", "Que esta Navidad nos encuentre unidos y con ganas de seguir creciendo juntos 🎄", "azul"],
    ["Romina T.", "Oficina central", "Luciano", "Gracias por darme siempre una mano. ¡Gran compañero!", "rojo"],
    ["Luciano V.", "Oficina central", "Todo el equipo", "Este año fue intenso, pero lo sacamos adelante juntos. ¡Brindo por ustedes!", "plata"],
    ["Daniela C.", "Oficina central", "Todo el equipo", "Hoy les digo algo simple y sincero: ¡gracias! 💛", "dorado"],
    ["Ezequiel N.", "Oficina central", "Romina", "¡Gracias por la buena onda de todos los días! Felices fiestas", "rojo"],
    ["Mariana P.", "Oficina central", "Sole", "Gracias por la paciencia y las risas de todos los días ✨", "azul"],
    ["Hernán G.", "Oficina central", "Todo el equipo", "¡Por un 2027 lleno de logros y con el mismo espíritu!", "dorado"],
    ["Carla R.", "Oficina central", "Germán", "Gracias por resolver todo tan rápido. ¡Sos lo más!", "plata"],
    ["Pablo F.", "Oficina central", "Todo el equipo", "Cerramos un año de grandes desafíos, y lo cerramos como equipo.", "rojo"]
  ]
};
