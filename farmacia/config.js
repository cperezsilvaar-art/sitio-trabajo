// Configuración del juego "La farmacia que queremos".
// ENDPOINT: dirección de la Web App de Google Apps Script (ver apps-script.gs y LEEME.md).
// Mientras esté vacío, el sitio funciona en modo demo y guarda la actividad solo en este dispositivo.
window.FARMA_CONFIG = {
  ENDPOINT: "",
  // Dirección pública del juego (se usa para generar los QR por tienda).
  URL_PUBLICA: "https://cperezsilvaar-art.github.io/sitio-trabajo/farmacia/",
  // Tiendas sugeridas en el registro (se puede escribir otra).
  TIENDAS: ["Olivos", "Villa del Parque", "Belgrano", "Palermo", "Caballito", "Flores", "Núñez", "Vicente López"],
  ROLES: ["Gerente de Tienda", "Director Técnico", "APV Senior", "Asistente de Piso de Venta", "Dermo", "Asesora", "Cajero/a", "Otro"]
};
