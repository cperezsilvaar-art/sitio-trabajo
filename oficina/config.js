// Sitio de Navidad de la OFICINA CENTRAL.
// Reutiliza los marcos y el árbol de ../navidad/ y le suma una intro con música.
const AREAS = ["Recursos Humanos", "Operaciones", "Comercial", "Finanzas", "Contabilidad", "Tecnología", "Logística", "Marketing", "Compras", "Legal", "Expansión", "Calidad", "Dirección Técnica", "Atención al Cliente", "Gerencia General"];

window.NAV_CONFIG = {
  // Misma URL que navidad/config.js → oficina y tiendas comparten UN solo árbol.
  // Otra URL (otra planilla) → la oficina tiene su propio árbol.
  ENDPOINT: "",
  ANIO_NUEVO: 2027,
  INTRO: true,                       // muestra la intro con música al entrar
  LUGAR: "Farmatodo · Oficina central", // texto al pie de los marcos
  TIENDAS: AREAS,                    // en la oficina, "tienda" = área
  AREAS: AREAS,
  FILTRO_TODOS: "Todas las áreas",
  IDEAS: ["¡Gracias por este año juntos!", "Gracias por darnos siempre una mano", "¡Qué buen equipo hicimos!", "Por un 2027 lleno de logros", "¡Feliz Navidad, compañeros!"],
  DEMO: [
    ["Paula M.", "Finanzas", "Recursos Humanos", "Gracias por acompañarnos en cada cierre de mes. ¡Felices fiestas!", "dorado"],
    ["Germán S.", "Tecnología", "Todo el equipo", "Que esta Navidad nos encuentre unidos y con ganas de seguir creciendo juntos 🎄", "azul"],
    ["Romina T.", "Operaciones", "Comercial", "Gracias por cada oferta que llegó a tiempo a las tiendas. ¡Gran equipo!", "rojo"],
    ["Luciano V.", "Logística", "Compras", "Este año fue intenso, pero lo sacamos adelante juntos. ¡Brindo por ustedes!", "plata"],
    ["Daniela C.", "Recursos Humanos", "Todo el equipo", "Hoy les digo algo simple y sincero: ¡gracias! 💛", "dorado"],
    ["Ezequiel N.", "Comercial", "Marketing", "¡Gracias por hacer brillar cada campaña! Felices fiestas", "rojo"],
    ["Mariana P.", "Contabilidad", "Mi compañera Sole", "Gracias por la paciencia y las risas de todos los días ✨", "azul"],
    ["Hernán G.", "Expansión", "Todo el equipo", "¡Por un 2027 con muchas nuevas farmacias y el mismo espíritu!", "dorado"],
    ["Carla R.", "Atención al Cliente", "Tecnología", "Gracias por resolver todo tan rápido. ¡Son lo más!", "plata"],
    ["Pablo F.", "Calidad", "Todo el equipo", "Cerramos un año de grandes desafíos, y lo cerramos como equipo.", "rojo"]
  ]
};
