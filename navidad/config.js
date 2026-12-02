// Configuración de los sitios de Navidad (tiendas y oficina corporativa).
// ENDPOINT: pegá acá la URL /exec de la Web App de Google Apps Script (ver navidad/LEEME.md).
// Es la ÚNICA dirección: la usan las tiendas y la oficina corporativa (misma planilla, DOS árboles separados).
window.NAV_CONFIG = {
  ENDPOINT: "", // pendiente: https://script.google.com/macros/s/AKfycbwIi7i2V-ZBnaAByYAqr6RQ_z-o1YSlSA9sDhxF7qg0cE6Nt0i9-ebNmtK9jIgYe7A9/exec (responde "codigo is not defined": falta pegar el código)
  ANIO_NUEVO: 2027,
  INTRO: true,                       // intro tipo video al entrar
  MUSICA: "energia",                 // música motivacional (pop/dance), no la típica de Navidad
  ARBOL: "tiendas",
  // Mensajes predeterminados: en tiendas no hay texto libre, se elige uno de estos.
  MENSAJES: [
    "¡Gracias por este año juntos! 🎄",
    "Fue un placer trabajar con vos",
    "Gracias por darme siempre una mano 🤝",
    "¡Qué buen equipo hicimos este año! 💪",
    "Gracias por cada sonrisa al cliente 😊",
    "Te deseo una Navidad llena de alegría ✨",
    "Por un 2027 lleno de logros juntos 🚀",
    "¡Feliz Navidad y próspero Año Nuevo! 🎁"
  ],                  // árbol de las tiendas: cualquiera escribe, sin email
  EMAIL_REQUERIDO: false,
  APRUEBA_GERENTE: false,            // lo cuelga directamente quien recibe el mensaje (sin aprobación de gerente/senior)
  EMAIL_DOMINIOS: ["farmatodo.com"], // emails corporativos: con estos se cuelgan los mensajes (gerentes y seniors)
  TIENDAS: ["Olivos", "Villa del Parque", "Villa Devoto", "Belgrano", "Palermo", "Caballito", "Flores", "Núñez", "Vicente López"]
};
