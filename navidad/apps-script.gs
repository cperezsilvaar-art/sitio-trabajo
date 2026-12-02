/**
 * Backend gratuito de los árboles de mensajes navideños (Google Sheets + Apps Script).
 * Una sola planilla para los DOS árboles, que no se mezclan (columna "arbol"):
 *   - tiendas  (navidad/)  → cualquiera escribe, sin email.
 *   - oficina  (oficina/)  → para escribir hace falta email corporativo.
 *
 * Flujo de cada mensaje:
 *   1. Alguien lo escribe → queda "pendiente" (nadie lo ve en el árbol).
 *   2. Lo manda sí o sí por WhatsApp (el link lleva un código secreto).
 *   3. Quien lo recibe decide (en TIENDAS solo gerentes/seniors con email corporativo;
 *      en OFICINA, cualquiera que reciba el link):
 *      🎄 colgarlo (pasa a "visible") o 🗑 eliminarlo (se borra la fila).
 *
 * Instalación:
 * 1. Creá una Planilla de Google nueva → Extensiones → Apps Script → pegá este código → Guardar.
 * 2. ⚙ Configuración del proyecto → Propiedades de la secuencia de comandos → Agregar propiedad:
 *      CLAVE_ADMIN = (una clave para el panel de moderación; no la compartas).
 * 3. Implementar → Nueva implementación → Tipo: Aplicación web →
 *    Ejecutar como: Yo · Quién tiene acceso: Cualquier persona → Implementar → autorizar.
 * 4. Copiá la URL que termina en /exec y pegala en navidad/config.js → ENDPOINT.
 *
 * Moderación: navidad/admin.html (con CLAVE_ADMIN), o directo en la hoja:
 * columna "estado" = visible / pendiente / oculto; borrar la fila elimina el mensaje.
 */
const HOJA = "mensajes";
const COLS = ["fecha", "id", "arbol", "nombre", "email", "tienda", "para", "texto", "color", "estado", "token", "decidio"];
const DOMINIOS = ["farmatodo.com"]; // emails corporativos aceptados
const ARBOLES = ["tiendas", "oficina"];

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) { sh = ss.insertSheet(HOJA); sh.appendRow(COLS); sh.setFrozenRows(1); }
  return sh;
}
const C = {}; COLS.forEach(function (c, i) { C[c] = i; });
function claveOk_(c) {
  const k = PropertiesService.getScriptProperties().getProperty("CLAVE_ADMIN");
  return !!k && c === k;
}
function emailOk_(e) {
  e = String(e || "").trim().toLowerCase();
  const m = e.match(/^[^\s@]+@([^\s@]+)$/);
  return !!m && DOMINIOS.indexOf(m[1]) >= 0;
}
function buscar_(sh, id) {
  const n = sh.getLastRow() - 1; if (n < 1) return -1;
  const ids = sh.getRange(2, C.id + 1, n, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function doPost(e) {
  const m = JSON.parse((e.postData && e.postData.contents) || "{}");
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = hoja_();
    if (m.accion === "mensaje") {
      const arbol = ARBOLES.indexOf(m.arbol) >= 0 ? m.arbol : "tiendas";
      if (!m.texto || !/^[\w-]{12,40}$/.test(m.token || "")) return json_({ ok: false });
      if (arbol === "oficina" && !emailOk_(m.email)) return json_({ ok: false, error: "email" });
      if (buscar_(sh, m.id) > 0) return json_({ ok: true });
      const lim = function (v, n) { return String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").slice(0, n); };
      const colores = ["rojo", "dorado", "azul", "plata"];
      sh.appendRow([
        new Date(), lim(m.id, 20), arbol, lim(m.nombre, 40), String(m.email || "").trim().toLowerCase().slice(0, 80),
        lim(m.tienda, 30), lim(m.para, 40), lim(m.texto, 220),
        colores.indexOf(m.color) >= 0 ? m.color : "rojo", "pendiente", m.token, ""
      ]);
      return json_({ ok: true });
    }
    if (m.accion === "decidir") { // el que recibe el WhatsApp: colgar o eliminar
      const fila = buscar_(sh, m.id); if (fila < 0) return json_({ ok: false, error: "no encontrado" });
      const r = sh.getRange(fila, 1, 1, COLS.length).getValues()[0];
      if (String(r[C.token]) !== String(m.token)) return json_({ ok: false, error: "token" });
      if (r[C.arbol] !== "oficina" && !emailOk_(m.email)) return json_({ ok: false, error: "email" }); // tiendas: gerente/senior
      if (m.op === "eliminar") { sh.deleteRow(fila); return json_({ ok: true }); }
      if (m.op === "colgar" && r[C.estado] === "pendiente") {
        sh.getRange(fila, C.estado + 1).setValue("visible");
        sh.getRange(fila, C.decidio + 1).setValue(emailOk_(m.email) ? String(m.email).trim().toLowerCase().slice(0, 80) : "quien lo recibió");
      }
      return json_({ ok: true });
    }
    if (m.accion === "moderar") { // RRHH desde admin.html
      if (!claveOk_(m.clave)) return json_({ ok: false, error: "clave" });
      const fila = buscar_(sh, m.id); if (fila < 0) return json_({ ok: false, error: "no encontrado" });
      if (m.op === "eliminar") sh.deleteRow(fila);
      else sh.getRange(fila, C.estado + 1).setValue(m.op === "ocultar" ? "oculto" : "visible");
      return json_({ ok: true });
    }
    return json_({ ok: false });
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  const p = e.parameter || {};
  const filas = hoja_().getDataRange().getValues().slice(1);
  const fila = function (r) {
    return { fecha: new Date(r[C.fecha]).toISOString(), id: String(r[C.id]), arbol: r[C.arbol] || "tiendas", nombre: r[C.nombre], tienda: r[C.tienda], para: r[C.para], texto: String(r[C.texto]).replace(/^'/, ""), color: r[C.color] };
  };
  // Panel de moderación: todo, con email, estado y quién lo colgó.
  if (p.accion === "admin") {
    if (!claveOk_(p.clave)) return json_({ error: "Clave incorrecta" });
    return json_({ mensajes: filas.map(function (r) { const o = fila(r); o.email = r[C.email]; o.estado = r[C.estado]; o.decidio = r[C.decidio]; return o; }) });
  }
  // Link de WhatsApp: un mensaje puntual, solo con su código secreto.
  if (p.accion === "ver") {
    const r = filas.filter(function (x) { return String(x[C.id]) === String(p.id); })[0];
    if (!r) return json_({ error: "no encontrado" });
    if (String(r[C.token]) !== String(p.token)) return json_({ error: "token" });
    const o = fila(r); o.estado = r[C.estado]; return json_({ mensaje: o });
  }
  // Público: solo colgados de ESE árbol, sin email ni códigos.
  const arbol = ARBOLES.indexOf(p.arbol) >= 0 ? p.arbol : "tiendas";
  return json_({ mensajes: filas.filter(function (r) { return r[C.estado] === "visible" && (r[C.arbol] || "tiendas") === arbol; }).slice(-400).map(fila) });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
