/**
 * Backend gratuito para "La farmacia que queremos" (Google Sheets + Apps Script).
 *
 * 1. Creá una Planilla de Google nueva → Extensiones → Apps Script → pegá este código.
 * 2. En Apps Script: Configuración del proyecto → Propiedades de la secuencia de comandos →
 *    agregá CLAVE_PANEL = (una clave para entrar al panel).
 * 3. Implementar → Nueva implementación → Tipo: Aplicación web →
 *    Ejecutar como: Yo · Quién tiene acceso: Cualquier persona → Implementar.
 * 4. Copiá la URL que termina en /exec y pegala en farmacia/config.js → ENDPOINT.
 */
const HOJA = "eventos";
const COLS = ["fecha", "id", "nombre", "tienda", "rol", "origen", "evento", "mision", "puntaje"];

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(COLS);
    sh.setFrozenRows(1);
  }
  return sh;
}

// El juego envía cada evento acá.
function doPost(e) {
  const ev = JSON.parse(e.postData.contents || "{}");
  const permitidos = ["registro", "ingreso", "mision_inicio", "mision_fin", "completo", "compartir", "foto"];
  if (permitidos.indexOf(ev.evento) < 0) return json_({ ok: false });
  const lim = (v, n) => String(v == null ? "" : v).slice(0, n);
  hoja_().appendRow([
    new Date(),            // la fecha la pone el servidor
    lim(ev.id, 20), lim(ev.nombre, 60), lim(ev.tienda, 40), lim(ev.rol, 40),
    lim(ev.origen, 10), lim(ev.evento, 20), lim(ev.mision, 10),
    ev.puntaje === "" ? "" : Math.max(0, Math.min(100, Number(ev.puntaje) || 0))
  ]);
  return json_({ ok: true });
}

// accion=semana → partidas de la semana en curso (para el ranking dentro del juego).
// accion=todo&clave=... → todo el historial (para el panel).
function doGet(e) {
  const p = e.parameter || {};
  const filas = hoja_().getDataRange().getValues().slice(1);
  let eventos = filas.map(function (r) {
    const o = {};
    COLS.forEach(function (c, i) { o[c] = r[i]; });
    o.fecha = new Date(o.fecha).toISOString();
    return o;
  });

  if (p.accion === "todo") {
    const clave = PropertiesService.getScriptProperties().getProperty("CLAVE_PANEL");
    if (!clave || p.clave !== clave) return json_({ error: "Clave incorrecta" });
    return json_({ eventos: eventos });
  }

  // Semana en curso (lunes 00:00, hora de Argentina), solo lo necesario para el ranking.
  const ahora = new Date();
  const ar = new Date(Utilities.formatDate(ahora, "America/Argentina/Buenos_Aires", "yyyy-MM-dd'T'00:00:00"));
  const dow = (ar.getDay() + 6) % 7;
  const inicio = new Date(ar.getTime() - dow * 864e5 - 7 * 864e5); // incluye la semana anterior por diferencias horarias
  eventos = eventos
    .filter(function (o) { return o.evento === "mision_fin" && new Date(o.fecha) >= inicio; })
    .map(function (o) { return { fecha: o.fecha, id: o.id, nombre: o.nombre, tienda: o.tienda, evento: o.evento, mision: o.mision, puntaje: o.puntaje }; });
  return json_({ eventos: eventos });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
