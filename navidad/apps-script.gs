/**
 * Backend gratuito del árbol de mensajes navideños (Google Sheets + Apps Script).
 * Sirve para los dos sitios: tiendas (navidad/) y oficina corporativa (oficina/).
 *
 * 1. Creá una Planilla de Google nueva → Extensiones → Apps Script → pegá este código → Guardar.
 * 2. ⚙ Configuración del proyecto → Propiedades de la secuencia de comandos → Agregar propiedad:
 *      CLAVE_ADMIN = (una clave para el panel de moderación; no la compartas).
 * 3. Implementar → Nueva implementación → Tipo: Aplicación web →
 *    Ejecutar como: Yo · Quién tiene acceso: Cualquier persona → Implementar → autorizar.
 * 4. Copiá la URL que termina en /exec y pegala en navidad/config.js → ENDPOINT.
 *
 * Moderación: navidad/admin.html (con CLAVE_ADMIN), o directo en la hoja:
 * FALSE en la columna "visible" oculta el mensaje; borrar la fila lo elimina.
 */
const HOJA = "mensajes";
const COLS = ["fecha", "id", "nombre", "email", "tienda", "para", "texto", "color", "visible"];
const DOMINIOS = ["farmatodo.com"]; // emails corporativos aceptados

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) { sh = ss.insertSheet(HOJA); sh.appendRow(COLS); sh.setFrozenRows(1); }
  return sh;
}
const C = {}; COLS.forEach(function (c, i) { C[c] = i; });
function esVisible_(v) { return v === true || String(v).toUpperCase() === "TRUE"; }
function claveOk_(c) {
  const k = PropertiesService.getScriptProperties().getProperty("CLAVE_ADMIN");
  return !!k && c === k;
}
function emailOk_(e) {
  e = String(e || "").trim().toLowerCase();
  const m = e.match(/^[^\s@]+@([^\s@]+)$/);
  return !!m && DOMINIOS.indexOf(m[1]) >= 0;
}

function doPost(e) {
  const m = JSON.parse((e.postData && e.postData.contents) || "{}");
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (m.accion === "mensaje") {
      if (!m.texto || !emailOk_(m.email)) return json_({ ok: false, error: "email" });
      const lim = function (v, n) { return String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").slice(0, n); };
      const colores = ["rojo", "dorado", "azul", "plata"];
      hoja_().appendRow([
        new Date(), lim(m.id, 20), lim(m.nombre, 40), String(m.email).trim().toLowerCase().slice(0, 80),
        lim(m.tienda, 30), lim(m.para || "Todo el equipo", 40), lim(m.texto, 220),
        colores.indexOf(m.color) >= 0 ? m.color : "rojo", true
      ]);
      return json_({ ok: true });
    }
    if (m.accion === "moderar") {
      if (!claveOk_(m.clave)) return json_({ ok: false, error: "clave" });
      const sh = hoja_(), ids = sh.getRange(2, C.id + 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
      for (let i = ids.length - 1; i >= 0; i--) {
        if (String(ids[i][0]) !== String(m.id)) continue;
        const fila = i + 2;
        if (m.op === "eliminar") sh.deleteRow(fila);
        else sh.getRange(fila, C.visible + 1).setValue(m.op !== "ocultar");
        return json_({ ok: true });
      }
      return json_({ ok: false, error: "no encontrado" });
    }
    return json_({ ok: false });
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  const p = e.parameter || {};
  const filas = hoja_().getDataRange().getValues().slice(1);
  const fila = function (r) {
    return { fecha: new Date(r[C.fecha]).toISOString(), id: String(r[C.id]), nombre: r[C.nombre], tienda: r[C.tienda], para: r[C.para], texto: String(r[C.texto]).replace(/^'/, ""), color: r[C.color] };
  };
  // Panel de moderación: todos los mensajes, con email y estado.
  if (p.accion === "admin") {
    if (!claveOk_(p.clave)) return json_({ error: "Clave incorrecta" });
    return json_({ mensajes: filas.map(function (r) { const o = fila(r); o.email = r[C.email]; o.visible = esVisible_(r[C.visible]); return o; }) });
  }
  // Público: solo visibles y SIN email.
  return json_({ mensajes: filas.filter(function (r) { return esVisible_(r[C.visible]); }).slice(-400).map(fila) });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
