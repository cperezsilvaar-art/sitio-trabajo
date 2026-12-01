/**
 * Backend gratuito del árbol de mensajes navideños (Google Sheets + Apps Script).
 *
 * 1. Creá una Planilla de Google nueva → Extensiones → Apps Script → pegá este código.
 * 2. Implementar → Nueva implementación → Tipo: Aplicación web →
 *    Ejecutar como: Yo · Quién tiene acceso: Cualquier persona → Implementar.
 * 3. Copiá la URL que termina en /exec y pegala en navidad/config.js → ENDPOINT.
 *
 * Moderación: en la hoja "mensajes", poné FALSE en la columna "visible" para ocultar un mensaje.
 */
const HOJA = "mensajes";
const COLS = ["fecha", "id", "nombre", "tienda", "para", "texto", "color", "visible"];

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) { sh = ss.insertSheet(HOJA); sh.appendRow(COLS); sh.setFrozenRows(1); }
  return sh;
}

function doPost(e) {
  const m = JSON.parse(e.postData.contents || "{}");
  if (m.accion !== "mensaje" || !m.texto) return json_({ ok: false });
  const lim = (v, n) => String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").slice(0, n);
  const colores = ["rojo", "dorado", "azul", "plata"];
  hoja_().appendRow([
    new Date(), lim(m.id, 20), lim(m.nombre, 40), lim(m.tienda, 30), lim(m.para || "Todo el equipo", 40),
    lim(m.texto, 220), colores.indexOf(m.color) >= 0 ? m.color : "rojo", true
  ]);
  return json_({ ok: true });
}

function doGet(e) {
  const filas = hoja_().getDataRange().getValues().slice(1);
  const mensajes = filas
    .filter(function (r) { return r[7] === true || String(r[7]).toUpperCase() === "TRUE"; })
    .slice(-400)
    .map(function (r) {
      return { fecha: new Date(r[0]).toISOString(), id: String(r[1]), nombre: r[2], tienda: r[3], para: r[4], texto: String(r[5]).replace(/^'/, ""), color: r[6] };
    });
  return json_({ mensajes: mensajes });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
