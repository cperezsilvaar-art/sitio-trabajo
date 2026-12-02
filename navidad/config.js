// Configuración de los sitios de Navidad (tiendas y oficina corporativa).
// ENDPOINT: pegá acá la URL /exec de la Web App de Google Apps Script (ver navidad/LEEME.md).
// Es la ÚNICA dirección: la usan las tiendas y la oficina corporativa (misma planilla, DOS árboles separados).
window.NAV_CONFIG = {
  ENDPOINT: "", // pendiente: https://script.google.com/macros/s/AKfycbyeaEx1hq07z_1xptA6oC64TkYLrhO1cB652V-FZSbOBVdCTmg7gE0cpRWIZd2RvSRvZQ/exec (Google responde "No se pudo abrir el archivo")
  ANIO_NUEVO: 2027,
  INTRO: true,                       // intro tipo video al entrar
  MUSICA: "energia",                 // música motivacional (pop/dance), no la típica de Navidad
  ARBOL: "tiendas",                  // árbol de las tiendas: cualquiera escribe, sin email
  EMAIL_REQUERIDO: false,
  APRUEBA_GERENTE: true,             // en tiendas cuelga un gerente o senior (con email corporativo)
  EMAIL_DOMINIOS: ["farmatodo.com"], // emails corporativos: con estos se cuelgan los mensajes (gerentes y seniors)
  TIENDAS: ["Olivos", "Villa del Parque", "Villa Devoto", "Belgrano", "Palermo", "Caballito", "Flores", "Núñez", "Vicente López"]
};
