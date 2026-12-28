import { encryptData, decryptData } from "./crypto.js?v=20261209e";
import { CONFIG } from "./config.js?v=20261209e";

// ---------- Constantes ----------
const ROLES = {
  GT: "Gerente de Tienda",
  DT: "Director Técnico",
  SENIOR: "APV Senior",
  APB: "Asistente de Piso de Venta (APV)",
  DERMO: "Dermo",
  ASESORA: "Asesora",
  FARM: "Farmacéutico Auxiliar",
  OTRO: "Otro puesto",
  BLOQ: "No presencial (con bloqueo)",
  NA: "Sin puesto asignado",
};
const ROLE_ORDER = ["GT", "DT", "FARM", "BLOQ", "SENIOR", "APB", "DERMO", "ASESORA", "OTRO", "NA"];

const SECTIONS = [
  { key: "capacitacion", label: "Capacitación", color: "#2563eb" },
  { key: "ausentismo", label: "Ausentismo y licencias", color: "#0891b2" },
  { key: "casos", label: "Casos críticos", color: "#dc2626" },
  { key: "sanciones", label: "Sanciones disciplinarias", color: "#b45309" },
  { key: "bajas", label: "Bajas", color: "#6b7280" },
  { key: "movimientos", label: "Movimientos internos", color: "#7c3aed" },
  { key: "reuniones", label: "Reuniones con colaboradores", color: "#059669" },
  { key: "horasExtras", label: "Horas extras de la semana", color: "#ea580c", detailHint: "Cantidad de horas y motivo" },
  { key: "ingresos", label: "Ingresos", color: "#0d9488", detailHint: "Puesto y fecha de ingreso" },
];

const LS = { pw: "a3_pw", token: "a3_token", draft: "a3_draft", store: "a3_store", npw: "a3_npw", name: "a3_name" };

// ---------- Estado ----------
const state = {
  password: null,
  data: null, // copia de trabajo
  publishedJSON: null, // versión publicada (string) para descartar cambios
  dirty: false,
  localOnly: false,
  token: localStorage.getItem(LS.token) || "",
  store: localStorage.getItem(LS.store) || null,
  minuteId: null,
  search: "",
};
const isEditor = () => !!state.token;

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const uid = (p) => p + Math.random().toString(36).slice(2, 9);
const parseDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmtLong = (iso) => {
  const s = parseDate(iso).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const fmtShort = (iso) => parseDate(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function defaultFriday() {
  const d = new Date();
  const day = d.getDay(); // 0 dom … 5 vie … 6 sáb
  const diff = day <= 5 ? 5 - day : -1;
  d.setDate(d.getDate() + diff);
  return toISO(d);
}
const storeName = (id) => state.data.stores.find((s) => s.id === id)?.name || "";

let toastTimer;
function toast(msg, ms = 3500) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}

// ---------- Carga / guardado ----------
const ghUrl = () => {
  const g = CONFIG.github;
  return `https://api.github.com/repos/${g.owner}/${g.repo}/contents/${g.path}`;
};
const ghHeaders = () => ({ Authorization: `Bearer ${state.token}`, Accept: "application/vnd.github+json" });

async function fetchRemote() {
  if (isEditor()) {
    const r = await fetch(`${ghUrl()}?ref=${CONFIG.github.branch}&t=${Date.now()}`, { headers: ghHeaders(), cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      return { payload: JSON.parse(atob(j.content.replace(/\n/g, ""))), sha: j.sha };
    }
    console.warn("No se pudo leer desde GitHub, uso la copia publicada", r.status);
  }
  const r = await fetch(`data/data.enc.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error("No se encontraron los datos del sitio.");
  return { payload: await r.json(), sha: null };
}

// Ajustes automáticos sobre datos ya publicados
function migrateData(data) {
  for (const p of data.people || []) {
    if (/bloqueo|no presencial/i.test(p.cargo || "") && ["DT", "FARM"].includes(p.role)) p.role = "BLOQ";
  }
}

async function login(password) {
  const { payload } = await fetchRemote();
  let data;
  try {
    data = await decryptData(payload, password);
  } catch {
    throw new Error("Contraseña incorrecta.");
  }
  state.password = password;
  state.publishedJSON = JSON.stringify(data);
  migrateData(data);
  state.data = data;

  // Borrador local (cambios guardados en este dispositivo)
  const raw = localStorage.getItem(LS.draft);
  if (raw) {
    try {
      const draft = await decryptData(JSON.parse(raw), password);
      if (draft.base === data.updatedAt) {
        migrateData(draft.data);
        state.data = draft.data;
        state.dirty = true;
        state.localOnly = true;
      } else {
        localStorage.removeItem(LS.draft);
        setTimeout(() => toast("Se publicó una versión más nueva; se descartaron cambios locales anteriores."), 500);
      }
    } catch {
      localStorage.removeItem(LS.draft);
    }
  }
}

function markDirty() {
  state.dirty = true;
  state.localOnly = false;
  renderDirty();
}

async function save() {
  const btn = $("#btn-save");
  btn.disabled = true;
  try {
    if (isEditor()) {
      await publish(state.data, state.password);
      toast("Publicado ✔ Puede tardar 1–2 minutos en verse para los demás.", 5000);
    } else {
      const base = JSON.parse(state.publishedJSON).updatedAt;
      const payload = await encryptData({ base, data: state.data }, state.password);
      localStorage.setItem(LS.draft, JSON.stringify(payload));
      state.localOnly = true;
      toast("Guardado en este dispositivo. Para que lo vean todos, debe publicarse desde el modo editor.", 5500);
    }
  } catch (e) {
    toast("Error al guardar: " + e.message, 6000);
  } finally {
    btn.disabled = false;
    renderDirty();
  }
}

async function publish(data, password) {
  const remote = await fetchRemote();
  if (!remote.sha) throw new Error("El token no tiene acceso al repositorio. Revisalo en Configuración.");
  try {
    const remoteData = await decryptData(remote.payload, state.password);
    const base = JSON.parse(state.publishedJSON).updatedAt;
    if (remoteData.updatedAt !== base &&
        !confirm("Hay una versión publicada más nueva que la que estás editando. ¿Querés sobrescribirla?")) {
      throw new Error("Publicación cancelada.");
    }
  } catch (e) {
    if (e.message === "Publicación cancelada.") throw e;
  }
  const next = { ...data, updatedAt: new Date().toISOString() };
  const payload = await encryptData(next, password);
  const body = {
    message: `Actualización del sitio ${new Date().toLocaleString("es-AR")}`,
    content: btoa(JSON.stringify(payload)),
    sha: remote.sha,
    branch: CONFIG.github.branch,
  };
  const r = await fetch(ghUrl(), { method: "PUT", headers: ghHeaders(), body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}. Verificá el token.`);
  state.data = next;
  state.password = password;
  state.publishedJSON = JSON.stringify(next);
  state.dirty = false;
  state.localOnly = false;
  localStorage.removeItem(LS.draft);
  if (localStorage.getItem(LS.pw)) localStorage.setItem(LS.pw, password);
}

function discard() {
  if (!confirm("¿Descartar los cambios y volver a la versión publicada?")) return;
  state.data = JSON.parse(state.publishedJSON);
  state.dirty = false;
  state.localOnly = false;
  localStorage.removeItem(LS.draft);
  renderAll();
}

// ---------- Render general ----------
function renderDirty() {
  const bar = $("#dirty-bar");
  bar.hidden = !state.dirty;
  $("#dirty-text").textContent = state.localOnly
    ? "Cambios guardados solo en este dispositivo (no publicados)."
    : "Tenés cambios sin guardar.";
  $("#btn-save").textContent = isEditor() ? "Publicar cambios" : "Guardar cambios";
  $("#btn-save").hidden = state.localOnly && !isEditor();
}

function renderAll() {
  $("#editor-badge").hidden = !isEditor();
  $("#btn-new-minute").hidden = !isEditor();
  $("#pw-change").hidden = !isEditor();
  renderDirty();
  renderStores();
  renderChart();
  renderStoreNotes();
  renderMinuteList();
  renderMinuteDetail();
  renderCasos();
  renderRep();
  renderVac();
}

// ---------- Organigrama ----------
// Head count autorizado por tienda, cargado con la nómina.
const autorizadoDe = (id) => state.data.autorizado?.[id];
const dotacionDe = (id) => state.data.people.filter((p) => p.store === id && !p.baja && !p.vacante).length;

function renderStores() {
  const { stores } = state.data;
  if (!stores.find((s) => s.id === state.store)) state.store = stores[0]?.id;
  const marca = (id) => {
    const a = autorizadoDe(id);
    if (a == null) return "";
    const d = dotacionDe(id) - a;
    return d > 0 ? " over" : (d < 0 ? " under" : " ok");
  };
  $("#store-pills").innerHTML = stores
    .map((s) => `<button class="pill${s.id === state.store ? " active" : ""}${marca(s.id)}" data-store="${esc(s.id)}">${esc(s.name)} <span>${dotacionDe(s.id)}</span></button>`)
    .join("");
  $("#store-select").innerHTML = stores
    .map((s) => `<option value="${esc(s.id)}" ${s.id === state.store ? "selected" : ""}>${esc(s.name)} (${dotacionDe(s.id)})</option>`)
    .join("");
}

// Línea de eficiencia: dotación real contra head count autorizado.
function lineaEficiencia(id) {
  const a = autorizadoDe(id);
  const d = dotacionDe(id);
  if (a == null) return `<span class="ef ef-sin">${d} ${d === 1 ? "persona" : "personas"} · sin head count autorizado cargado</span>`;
  const dif = d - a;
  const cls = dif > 0 ? "ef-over" : (dif < 0 ? "ef-under" : "ef-ok");
  const txt = dif === 0 ? "justo en el autorizado"
    : (dif > 0 ? `${dif} por encima del autorizado` : `${-dif} por debajo del autorizado`);
  return `<span class="ef ${cls}"><b>${d}</b> de ${a} autorizadas · ${txt}</span>`;
}

function setStore(id) {
  state.store = id;
  localStorage.setItem(LS.store, id);
  renderStores();
  renderChart();
  renderStoreNotes();
}

// Edad / antigüedad calculadas a la fecha de hoy
function yearsMonths(iso) {
  if (!iso) return null;
  const a = parseDate(iso), n = new Date();
  let m = (n.getFullYear() - a.getFullYear()) * 12 + (n.getMonth() - a.getMonth());
  if (n.getDate() < a.getDate()) m--;
  return m < 0 ? null : { y: Math.floor(m / 12), m: m % 12 };
}
const age = (p) => yearsMonths(p.nac)?.y ?? null;
function tenure(p) {
  const t = yearsMonths(p.ingreso);
  if (!t) return null;
  const y = t.y ? `${t.y} ${t.y === 1 ? "año" : "años"}` : "";
  const m = t.m ? `${t.m} ${t.m === 1 ? "mes" : "meses"}` : "";
  return [y, m].filter(Boolean).join(" ") || "menos de 1 mes";
}
const roleLabel = (p) => ((p.role === "OTRO" || p.role === "BLOQ") && p.cargo) || ROLES[p.role];

const isFloatStore = (id) => String(id).startsWith("flotantes");
const LAB_SHORT = "Lab. Vassallo";

function card(p, guest = false) {
  const tags = [];
  if (guest === "float") tags.push(`<span class="tag tag-float">Flotante</span>`);
  else if (p.ubicacion) tags.push(`<span class="tag tag-work">Trabaja físicamente en ${esc(storeName(p.ubicacion))}</span>`);
  else if (p.trabajaEn) tags.push(`<span class="tag tag-work">Trabaja en ${esc(storeName(p.trabajaEn))}</span>`);
  if (p.empresa && p.store !== "laboratorios-vassallo" && !guest) tags.push(`<span class="tag tag-lab" title="${esc(p.empresa)}">${p.empresa === "Laboratorios Vassallo" ? LAB_SHORT : esc(p.empresa)}</span>`);
  const facts = [];
  if (p.ingreso) facts.push(`<span><i>Ingreso</i> ${esc(fmtShort(p.ingreso))}</span>`);
  if (tenure(p)) facts.push(`<span><i>Antig.</i> ${esc(tenure(p))}</span>`);
  if (age(p) !== null) facts.push(`<span><i>Edad</i> ${age(p)} años</span>`);
  if (p.baja) tags.push(`<span class="tag tag-baja">No figura en la nómina de activos</span>`);
  return `<div class="card role-${p.role} ${p.vacante ? "is-vacant" : ""} ${p.baja ? "is-baja" : ""} ${guest ? "is-guest" : ""}" draggable="${!guest}" data-id="${esc(p.id)}" tabindex="0">
    <div class="card-role">${esc(roleLabel(p))}</div>
    <div class="card-name">${p.vacante ? "Vacante" : esc(p.name)}</div>
    ${tags.length ? `<div class="card-tags">${tags.join("")}</div>` : ""}
    ${facts.length ? `<div class="card-facts">${facts.join("")}</div>` : ""}
    ${cardFlag(p)}
  </div>`;
}

function zone(role, people, extraClass = "") {
  const list = people.filter((p) => p.role === role).sort((a, b) => a.name.localeCompare(b.name, "es"));
  const label = { SENIOR: "APV Senior", APB: "Asistentes de Piso de Venta (APV)", ASESORA: "Asesoras", FARM: "Farmacéuticos Auxiliares", OTRO: "Otros puestos", BLOQ: "No presenciales / con bloqueo" }[role] || ROLES[role];
  return `<div class="zone ${extraClass}" data-role="${role}">
    <div class="zone-label">${esc(label)} <span>${list.length || ""}</span></div>
    <div class="zone-cards">${list.length ? list.map((x) => card(x)).join("") : `<div class="empty">Vacante</div>`}</div>
  </div>`;
}

function renderChart() {
  const store = state.data.stores.find((s) => s.id === state.store);
  $("#store-title").innerHTML = store
    ? `${esc(store.name)} ${lineaEficiencia(store.id)}`
    : "";
  const people = state.data.people.filter((p) => p.store === state.store);
  const has = (r) => people.some((p) => p.role === r);
  const guests = state.data.people
    .filter((p) => p.trabajaEn === state.store && p.store !== state.store)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  $("#chart").innerHTML = `
    <div class="level level-top">
      <div class="bloq-col ${has("BLOQ") ? "" : "hidden-na"}">${zone("BLOQ", people, "z-bloq")}</div>
      <div class="h-link bloq-link ${has("BLOQ") ? "" : "hidden-na"}" aria-hidden="true"></div>
      ${zone("GT", people, "z-gt")}
      <div class="h-link" aria-hidden="true"></div>
      <div class="dt-col">
        ${zone("DT", people, "z-dt")}
        <div class="${has("FARM") ? "" : "hidden-na"}">${zone("FARM", people, "z-farm")}</div>
      </div>
    </div>
    <div class="v-link" aria-hidden="true"></div>
    <div class="level">${zone("SENIOR", people)}</div>
    <div class="v-link" aria-hidden="true"></div>
    <div class="level">${zone("APB", people)}</div>
    <div class="v-link" aria-hidden="true"></div>
    <div class="level level-split">${zone("DERMO", people)}${zone("ASESORA", people)}</div>
    <div class="level level-na ${has("OTRO") ? "" : "hidden-na"}">${zone("OTRO", people, "z-na")}</div>
    <div class="level level-na ${has("NA") ? "" : "hidden-na"}">${zone("NA", people, "z-na")}</div>
    ${guests.length ? `<div class="level level-na"><div class="guest-zone">
      <div class="zone-label">Flotantes trabajando en esta tienda <span>${guests.length}</span></div>
      <div class="zone-cards">${guests.map((g) => card(g, "float")).join("")}</div></div></div>` : ""}
    ${isEditor() ? `<div class="chart-actions"><button class="btn small" id="btn-add-person">+ Agregar persona a esta tienda</button></div>` : ""}
  `;
}

function movePerson(id, role, store) {
  const p = state.data.people.find((x) => x.id === id);
  if (!p) return;
  if ((role && p.role !== role) || (store && p.store !== store)) {
    if (role) p.role = role;
    if (store) p.store = store;
    markDirty();
    renderStores();
    renderChart();
  }
}

// Drag & drop
let dragId = null;
document.addEventListener("dragstart", (e) => {
  const c = e.target.closest?.(".card");
  if (!c) return;
  dragId = c.dataset.id;
  e.dataTransfer.setData("text/plain", dragId);
  e.dataTransfer.effectAllowed = "move";
  c.classList.add("dragging");
  $("#chart").classList.add("is-dragging");
});
document.addEventListener("dragend", () => {
  dragId = null;
  document.querySelectorAll(".dragging,.over").forEach((el) => el.classList.remove("dragging", "over"));
  $("#chart").classList.remove("is-dragging");
});
document.addEventListener("dragover", (e) => {
  const z = e.target.closest?.(".zone");
  if (!z || !dragId) return;
  e.preventDefault();
  document.querySelectorAll(".zone.over").forEach((el) => el !== z && el.classList.remove("over"));
  z.classList.add("over");
});
document.addEventListener("drop", (e) => {
  const z = e.target.closest?.(".zone");
  if (!z || !dragId) return;
  e.preventDefault();
  movePerson(dragId, z.dataset.role);
});

// Menú de tarjeta (clic / toque)
function openCardMenu(cardEl) {
  const p = state.data.people.find((x) => x.id === cardEl.dataset.id);
  const m = $("#card-menu");
  m.innerHTML = `
    <div class="pm-name">${p.vacante ? "Vacante" : esc(p.name)}</div>
    <div class="pm-sub">${esc(roleLabel(p))} · ${esc(storeName(p.store))}</div>
    <dl class="pm-facts">
      ${p.cargo ? `<dt>Cargo (nómina)</dt><dd>${esc(p.cargo)}</dd>` : ""}
      ${p.empresa ? `<dt>Empresa</dt><dd>${esc(p.empresa)}</dd>` : ""}
      ${p.ubicacion ? `<dt>Trabaja físicamente en</dt><dd>${esc(storeName(p.ubicacion))}</dd>` : ""}
      ${p.trabajaEn && !isFloatStore(p.trabajaEn) ? `<dt>Imputado/a en</dt><dd>${esc(storeName(p.store))}</dd><dt>Trabaja en</dt><dd>${esc(storeName(p.trabajaEn))}</dd>` : ""}
      ${p.categoria ? `<dt>Categoría de convenio</dt><dd>${esc(p.categoria)}</dd>` : ""}
      ${p.razonSocial ? `<dt>Razón social</dt><dd>${esc(p.razonSocial)}</dd>` : ""}
      ${p.modalidad ? `<dt>Modalidad</dt><dd>${esc(p.modalidad)}</dd>` : ""}
      ${p.legajo ? `<dt>Legajo</dt><dd>${esc(p.legajo)}</dd>` : ""}
      ${p.cuil ? `<dt>CUIL</dt><dd class="pm-mono">${esc(p.cuil)}</dd>` : ""}
      ${p.dni ? `<dt>DNI</dt><dd class="pm-mono">${esc(p.dni)}</dd>` : ""}
      <dt>Fecha de ingreso</dt><dd>${p.ingreso ? esc(fmtShort(p.ingreso)) : "—"}</dd>
      <dt>Antigüedad</dt><dd>${esc(tenure(p) || "—")}</dd>
      ${p.ingresoFTD && p.ingresoFTD !== p.ingreso ? `<dt>Ingreso a Farmatodo</dt><dd>${esc(fmtShort(p.ingresoFTD))}</dd>` : ""}
      <dt>Edad</dt><dd>${age(p) !== null ? age(p) + " años" : "—"}</dd>
      ${p.mail ? `<dt>Mail corporativo</dt><dd class="pm-mail">${esc(p.mail)}</dd>` : ""}
      ${p.baja ? `<dt>Atención</dt><dd class="pm-alerta">No figura en la última nómina de activos importada. Verificar si es una baja o una cesión.</dd>` : ""}
    </dl>
    <div class="pm-label">Cambiar puesto</div>
    <div class="pm-roles">${ROLE_ORDER.filter((r) => r !== "NA" && (r !== "OTRO" || p.role === "OTRO"))
      .map((r) => `<button class="chip ${r === p.role ? "active" : ""}" data-role="${r}">${esc(ROLES[r])}</button>`)
      .join("")}</div>
    <div class="pm-label">Mover a otra tienda</div>
    <select class="pm-store">${state.data.stores
      .map((s) => `<option value="${esc(s.id)}" ${s.id === p.store ? "selected" : ""}>${esc(s.name)}</option>`)
      .join("")}</select>
    ${isFloatStore(p.store) || p.trabajaEn ? `<div class="pm-label">Tienda donde trabaja</div>
    <select class="pm-work"><option value="">— Sin asignar —</option>${state.data.stores
      .filter((s) => !isFloatStore(s.id))
      .map((s) => `<option value="${esc(s.id)}" ${s.id === p.trabajaEn ? "selected" : ""}>${esc(s.name)}</option>`)
      .join("")}</select>` : ""}
    ${p.store === "laboratorios-vassallo" || p.ubicacion ? `<div class="pm-label">Trabaja físicamente en</div>
    <select class="pm-imp"><option value="">— Ninguna —</option>${state.data.stores
      .filter((s) => !isFloatStore(s.id) && s.id !== p.store)
      .map((s) => `<option value="${esc(s.id)}" ${s.id === p.ubicacion ? "selected" : ""}>${esc(s.name)}</option>`)
      .join("")}</select>` : ""}
    <form class="pm-form" hidden>
      <label>Nombre y apellido<input name="name" value="${esc(p.name)}" required></label>
      <label>Fecha de ingreso<input name="ingreso" type="date" value="${esc(p.ingreso || "")}"></label>
      <label>Fecha de nacimiento<input name="nac" type="date" value="${esc(p.nac || "")}"></label>
      <label class="check"><input name="vacante" type="checkbox" ${p.vacante ? "checked" : ""}> Puesto vacante</label>
      <label class="check"><input name="lab" type="checkbox" ${p.empresa === "Laboratorios Vassallo" ? "checked" : ""}> Laboratorios Vassallo</label>
      <div class="row end"><button class="btn primary small" type="submit">Guardar</button></div>
    </form>
    ${cardNotesHTML(p)}
    ${isEditor() ? `<div class="pm-edit">
      <button type="button" class="btn small" data-act="edit">Editar datos</button>
      <button type="button" class="btn small danger" data-act="remove">Quitar del organigrama</button></div>` : ""}
  `;
  m.hidden = false;
  m.dataset.pid = p.id;
  wireCardNotes(m, p);
  const r = cardEl.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  m.style.width = w + "px";
  m.style.left = Math.max(8, Math.min(r.left + window.scrollX, window.scrollX + window.innerWidth - w - 8)) + "px";
  m.style.top = r.bottom + window.scrollY + 6 + "px";
  m.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.closest(".pm-notes")) return;
    if (b.dataset.role) movePerson(p.id, b.dataset.role);
    if (b.dataset.act === "edit") {
      $(".pm-form", m).hidden = false;
      $(".pm-edit", m).hidden = true;
      return;
    }
    if (b.closest(".pm-form")) return;
    if (b.dataset.act === "remove" && confirm(`¿Quitar a ${p.name} del organigrama?`)) {
      state.data.people = state.data.people.filter((x) => x.id !== p.id);
      markDirty(); renderStores(); renderChart();
    }
    m.hidden = true;
  };
  $(".pm-form", m).onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    p.name = f.get("name").trim() || p.name;
    for (const k of ["ingreso", "nac"]) f.get(k) ? (p[k] = f.get(k)) : delete p[k];
    f.get("vacante") ? (p.vacante = true) : delete p.vacante;
    if (f.get("lab")) p.empresa = "Laboratorios Vassallo";
    else if (p.empresa === "Laboratorios Vassallo") delete p.empresa;
    m.hidden = true;
    markDirty();
    renderChart();
  };
  const imp = $(".pm-imp", m);
  if (imp) imp.onchange = (e) => {
    e.target.value ? (p.ubicacion = e.target.value) : delete p.ubicacion;
    m.hidden = true;
    markDirty();
    renderChart();
  };
  const work = $(".pm-work", m);
  if (work) work.onchange = (e) => {
    e.target.value ? (p.trabajaEn = e.target.value) : delete p.trabajaEn;
    m.hidden = true;
    markDirty();
    renderChart();
  };
  $(".pm-store", m).onchange = (e) => {
    movePerson(p.id, null, e.target.value);
    m.hidden = true;
    toast(`${p.name} ahora está en ${storeName(e.target.value)}.`);
  };
}

// ---------- Minutas ----------
// Cada bloque se guarda como texto libre. También se leen minutas viejas (lista de ítems).
function sectionText(m, key) {
  const v = m.sections?.[key];
  if (!v) return "";
  if (typeof v === "string") return v;
  return v
    .map((i) => [[i.person, storeName(i.store)].filter(Boolean).join(" · "), i.detail].filter(Boolean).join(" — "))
    .join("\n");
}
const sectionLines = (m, key) => sectionText(m, key).split("\n").map((l) => l.trim()).filter(Boolean);
const sortedMinutes = () => [...state.data.minutes].sort((a, b) => b.date.localeCompare(a.date));
const itemCount = (m) => SECTIONS.reduce((n, s) => n + sectionLines(m, s.key).length, 0);
const minuteText = (m) => [m.summary, ...SECTIONS.map((s) => sectionText(m, s.key))].join(" ").toLowerCase();

function renderMinuteList() {
  const q = state.search.trim().toLowerCase();
  const list = sortedMinutes().filter((m) => !q || minuteText(m).includes(q) || fmtShort(m.date).includes(q));
  if (!state.minuteId && list[0]) state.minuteId = list[0].id;
  $("#minute-list").innerHTML = list.length
    ? list
        .map((m) => `<li><button class="${m.id === state.minuteId ? "active" : ""}" data-minute="${esc(m.id)}">
          <b>Viernes ${esc(fmtShort(m.date))}</b><span>${itemCount(m)} novedades</span></button></li>`)
        .join("")
    : `<li class="muted small">${q ? "Sin resultados." : "Todavía no hay minutas."}</li>`;
}

function renderMinuteDetail() {
  const el = $("#minute-detail");
  const m = state.data.minutes.find((x) => x.id === state.minuteId);
  if (!m) {
    el.innerHTML = `<div class="empty-state"><h3>Minuta semanal</h3><p class="muted">Acá vas a ver cada viernes el resumen de RRHH del área: capacitación, ausentismo, casos críticos, sanciones, bajas, movimientos, reuniones, horas extras e ingresos.</p>
      ${isEditor() ? `<button class="btn primary" data-act="new-minute">+ Cargar la primera minuta</button>` : ""}</div>`;
    return;
  }
  const blocks = SECTIONS.map((s) => {
    const lines = sectionLines(m, s.key);
    return `<article class="block ${lines.length ? "" : "is-empty"}" style="--c:${s.color}">
      <header><h4>${esc(s.label)}</h4><span class="count">${lines.length}</span></header>
      ${lines.length
        ? `<ul>${lines.map((l) => `<li><div class="what">${esc(l.replace(/^[-•*]\s*/, ""))}</div></li>`).join("")}</ul>`
        : `<p class="none">Sin novedades</p>`}
    </article>`;
  }).join("");
  el.innerHTML = `
    <div class="minute-head">
      <div>
        <div class="eyebrow">Minuta semanal de RRHH</div>
        <h2>${esc(fmtLong(m.date))}</h2>
      </div>
      ${isEditor() ? `<button class="btn small" data-act="edit-minute">Editar</button>` : ""}
    </div>
    ${m.summary ? `<p class="summary">${esc(m.summary)}</p>` : ""}
    <div class="kpis">${SECTIONS.map((s) => `<div class="kpi" style="--c:${s.color}"><b>${sectionLines(m, s.key).length}</b><span>${esc(s.label)}</span></div>`).join("")}</div>
    <div class="blocks">${blocks}</div>`;
}

// Editor de minuta: un cuadro de texto libre por bloque (cada renglón = una novedad)
function openMinuteEditor(m) {
  const dlg = $("#minute-editor");
  $("#minute-editor-title").textContent = m ? "Editar minuta" : "Nueva minuta";
  $("#m-date").value = m?.date || defaultFriday();
  $("#m-summary").value = m?.summary || "";
  $("#btn-minute-delete").hidden = !m;
  $("#m-sections").innerHTML = SECTIONS.map((s) => `
    <fieldset data-key="${s.key}" style="--c:${s.color}">
      <legend>${esc(s.label)}</legend>
      <textarea class="f-text" rows="3" placeholder="${esc(s.detailHint ? `Ej.: ${s.detailHint}. ` : "")}Escribí libremente; cada renglón es una novedad.">${esc(m ? sectionText(m, s.key) : "")}</textarea>
    </fieldset>`).join("");
  dlg.dataset.editing = m?.id || "";
  dlg.returnValue = "";
  dlg.showModal();
}

$("#minute-editor").addEventListener("close", () => {
  const dlg = $("#minute-editor");
  if (dlg.returnValue !== "ok") return;
  const sections = {};
  dlg.querySelectorAll("fieldset").forEach((fs) => {
    sections[fs.dataset.key] = $(".f-text", fs).value.trim();
  });
  const id = dlg.dataset.editing || uid("m");
  const minute = { id, date: $("#m-date").value, summary: $("#m-summary").value.trim(), sections, updatedAt: new Date().toISOString() };
  state.data.minutes = state.data.minutes.filter((x) => x.id !== id).concat(minute);
  state.minuteId = id;
  markDirty();
  renderMinuteList();
  renderMinuteDetail();
  toast("Minuta guardada. Tocá “Publicar cambios” para que la vea tu gerente.", 5000);
});

$("#btn-minute-delete").addEventListener("click", () => {
  const dlg = $("#minute-editor");
  if (!confirm("¿Eliminar esta minuta?")) return;
  state.data.minutes = state.data.minutes.filter((x) => x.id !== dlg.dataset.editing);
  state.minuteId = null;
  dlg.close("deleted");
  markDirty();
  renderMinuteList();
  renderMinuteDetail();
});

// ---------- Eventos generales ----------
document.addEventListener("click", (e) => {
  const t = e.target;
  const menu = $("#card-menu");
  const c = t.closest(".card");
  if (c && !menu.contains(t)) return openCardMenu(c);
  if (!menu.contains(t)) menu.hidden = true;

  const tab = t.closest(".tab");
  if (tab) {
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === tab));
    document.querySelectorAll("main.view").forEach((v) => (v.hidden = v.id !== "view-" + tab.dataset.view));
    if (tab.dataset.view === "vac") renderVac();
  }
  const pill = t.closest(".pill[data-store]");
  if (pill) setStore(pill.dataset.store);
  const mb = t.closest("[data-minute]");
  if (mb) {
    state.minuteId = mb.dataset.minute;
    renderMinuteList();
    renderMinuteDetail();
    if (window.innerWidth < 800) $("#minute-detail").scrollIntoView({ behavior: "smooth" });
  }
  if (t.closest("[data-act=new-minute]") || t.closest("#btn-new-minute")) openMinuteEditor(null);
  if (t.closest("[data-act=edit-minute]")) openMinuteEditor(state.data.minutes.find((x) => x.id === state.minuteId));
  if (t.closest("#btn-add-person")) {
    const n = prompt("Nombre y apellido de la persona");
    if (n && n.trim()) {
      state.data.people.push({ id: uid("p"), name: n.trim(), store: state.store, role: "NA" });
      markDirty(); renderStores(); renderChart();
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("#card-menu").hidden = true;
  if (e.key === "Enter" && e.target.classList?.contains("card")) openCardMenu(e.target);
});

$("#store-select").addEventListener("change", (e) => setStore(e.target.value));
$("#minute-search").addEventListener("input", (e) => {
  state.search = e.target.value;
  renderMinuteList();
});
$("#btn-save").addEventListener("click", save);
$("#btn-discard").addEventListener("click", discard);
$("#btn-logout").addEventListener("click", () => {
  if (state.dirty && !state.localOnly && !confirm("Tenés cambios sin guardar. ¿Salir igual?")) return;
  localStorage.removeItem(LS.pw);
  location.reload();
});
window.addEventListener("beforeunload", (e) => {
  if (state.dirty && !state.localOnly) e.preventDefault();
});

// Configuración
$("#btn-settings").addEventListener("click", () => {
  $("#gh-token").value = state.token;
  $("#my-name").value = localStorage.getItem(LS.name) || "";
  $("#settings-msg").textContent = "";
  $("#settings").showModal();
});
$("#btn-token-save").addEventListener("click", async () => {
  const tok = $("#gh-token").value.trim();
  const msg = $("#settings-msg");
  msg.textContent = "Verificando…";
  const r = await fetch(`${ghUrl()}?ref=${CONFIG.github.branch}`, { headers: { Authorization: `Bearer ${tok}` } }).catch(() => null);
  if (!r || !r.ok) {
    msg.textContent = "El token no pudo leer el repositorio. Revisá permisos (Contents: Read and write).";
    return;
  }
  state.token = tok;
  localStorage.setItem(LS.token, tok);
  msg.textContent = "Modo editor activado en este navegador.";
  renderAll();
});
$("#my-name").addEventListener("change", (e) => {
  const v = e.target.value.trim();
  v ? localStorage.setItem(LS.name, v) : localStorage.removeItem(LS.name);
  $("#settings-msg").textContent = "Nombre guardado en este dispositivo.";
});
$("#btn-token-clear").addEventListener("click", () => {
  state.token = "";
  localStorage.removeItem(LS.token);
  $("#gh-token").value = "";
  $("#settings-msg").textContent = "Token quitado. Modo lectura.";
  renderAll();
});
$("#btn-pw-change").addEventListener("click", async () => {
  const pw = $("#new-pw").value;
  const msg = $("#settings-msg");
  if (pw.length < 10) return (msg.textContent = "La contraseña debe tener al menos 10 caracteres.");
  if (!confirm("Se publicará todo (incluidos cambios pendientes) con la nueva contraseña. ¿Continuar?")) return;
  msg.textContent = "Publicando…";
  try {
    await publish(state.data, pw);
    $("#new-pw").value = "";
    msg.textContent = "Contraseña cambiada. Compartí la nueva con tu gerente.";
    renderDirty();
  } catch (e) {
    msg.textContent = "Error: " + e.message;
  }
});
// Importar los bloques de reportes desde un JSON, sin tocar el resto de los datos.
const REP_KEYS = ["ausentismo", "horasExtras", "faltantes"];

// Busca el id de tienda a partir del nombre que trae el archivo. Prueba también
// lo que está antes y dentro del paréntesis: "25 de Mayo (Nobleza)" tiene que
// encontrar tanto "25 de Mayo" como "La Nobleza".
function storeIdPorNombre(nombre) {
  const txt = String(nombre ?? "");
  if (!txt.trim()) return null;
  const st = state.data.stores || [];
  const exacto = st.find((s) => s.id === txt);
  if (exacto) return exacto.id;
  const partes = [txt, txt.replace(/\(.*?\)/g, ""), ...(txt.match(/\(([^)]*)\)/g) || []).map((p) => p.slice(1, -1))]
    .map(norm).filter(Boolean);
  for (const p of partes) { const h = st.find((s) => norm(s.name) === p); if (h) return h.id; }
  for (const p of partes) {
    const h = st.find((s) => { const n = norm(s.name); return n.includes(p) || p.includes(n); });
    if (h) return h.id;
  }
  return null;
}
// Devuelve el nombre tal como ya está escrito en los datos, para que la persona
// no quede partida en dos filas del ranking por una diferencia de tipeo.
function nombreExistente(nombre, conocidos) {
  const n = norm(nombre);
  if (conocidos.has(n)) return conocidos.get(n);
  const corto = n.split(" ").slice(0, 3).join("");
  for (const [k, v] of conocidos) {
    if (k.replace(/ /g, "").startsWith(corto) || corto.startsWith(k.replace(/ /g, ""))) return v;
  }
  return nombre;
}
// Mete un mes nuevo de ausentismo en el bloque que ya está, reemplazando ese mes si ya existía.
function mergeAusentismo(A, nuevo) {
  const base = A && A.registros ? A : { meses: [], dotacion: {}, registros: [], sinIncorporar: [] };
  const mes = nuevo.mes;
  const conocidos = new Map();
  for (const r of base.registros) if (!conocidos.has(norm(r.nombre))) conocidos.set(norm(r.nombre), r.nombre);
  const sinTienda = [];
  const regs = (nuevo.registros || []).map((r) => {
    const id = storeIdPorNombre(r.tienda);
    if (!id) sinTienda.push(r.tienda);
    return { ...r, tienda: id || r.tienda, nombre: nombreExistente(r.nombre, conocidos), mes: mes.key };
  });
  const meses = base.meses.some((m) => m.key === mes.key) ? base.meses : [...base.meses, mes].sort((a, b) => a.key.localeCompare(b.key));
  const dot = {};
  for (const [nombre, n] of Object.entries(nuevo.dotacion || {})) {
    const id = storeIdPorNombre(nombre);
    if (id) dot[id] = n; else sinTienda.push(nombre);
  }
  return {
    datos: { ...base, meses, registros: [...base.registros.filter((r) => r.mes !== mes.key), ...regs],
             dotacion: { ...base.dotacion, [mes.key]: dot }, actualizado: nuevo.actualizado || base.actualizado },
    sinTienda: [...new Set(sinTienda)],
  };
}

// Integra una nómina de activos al organigrama. Actualiza los datos de cada
// persona y respeta lo que el coordinador acomodó a mano: el puesto, las notas
// y las tiendas donde cada uno trabaja físicamente.
const CAMPOS_NOMINA = ["cuil", "dni", "legajo", "cargo", "categoria", "razonSocial", "modalidad", "ingreso", "ingresoFTD", "nac", "mail"];
// Como norm() borra los espacios, los nombres necesitan el suyo, que los conserva.
const normNom = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function mergeNomina(nueva) {
  const gente = state.data.people || [];
  const porCuil = new Map(), porNombre = new Map(), porApellido = new Map();
  for (const p of gente) {
    if (p.cuil) porCuil.set(String(p.cuil), p);
    const k = normNom(p.name);
    if (k && !porNombre.has(k)) porNombre.set(k, p);
    const ap = k.split(" ")[0];
    if (ap) { if (!porApellido.has(ap)) porApellido.set(ap, []); porApellido.get(ap).push(p); }
  }
  // La nómina de activos trae a veces un solo apellido y un solo nombre
  // ("Carpio Diana") donde el organigrama tiene el nombre completo
  // ("Carpio Fernandez Diana Carolina"). Así que se busca por apellido más
  // algún nombre en común, y si hay más de un candidato no se arriesga.
  function porPartes(nombre) {
    const t = normNom(nombre).split(" ").filter(Boolean);
    if (t.length < 2) return null;
    const cand = (porApellido.get(t[0]) || []).filter((p) => {
      const u = new Set(normNom(p.name).split(" ").slice(1));
      return t.slice(1).some((x) => u.has(x));
    });
    return cand.length === 1 ? cand[0] : null;
  }

  const vistos = new Set(), sinTienda = [];
  let nuevos = 0, actualizados = 0, movidos = 0, cambioPuesto = [];

  for (const n of nueva.personas || []) {
    const id = storeIdPorNombre(n.tienda);
    if (!id) { sinTienda.push(n.tienda); continue; }
    let p = (n.cuil && porCuil.get(String(n.cuil))) || porNombre.get(normNom(n.nombre)) || porPartes(n.nombre);
    if (p && vistos.has(p.id)) p = null;
    if (!p) {
      p = { id: uid("p"), name: n.nombre, store: id, role: n.role || "NA" };
      gente.push(p); nuevos++;
    } else {
      actualizados++;
      if (p.store !== id) { p.store = id; movidos++; }
      // El puesto solo se mueve si en la nómina cambió el cargo.
      if (n.cargo && p.cargo && normNom(p.cargo) !== normNom(n.cargo) && n.role && n.role !== p.role) {
        cambioPuesto.push(`${p.name}: ${p.cargo} → ${n.cargo}`);
        p.role = n.role;
      } else if (!p.cargo && n.role && p.role === "NA") p.role = n.role;
    }
    for (const c of CAMPOS_NOMINA) if (n[c]) p[c] = n[c];
    if (p.trabajaEn === p.store) delete p.trabajaEn;
    delete p.baja;
    vistos.add(p.id);
  }

  // Quien ya estaba y no vino en la nómina queda marcado, no se borra.
  let bajas = 0;
  for (const p of gente) {
    if (vistos.has(p.id) || p.vacante) continue;
    if (!p.baja) { p.baja = true; bajas++; }
  }

  // Head count autorizado por tienda.
  if (nueva.autorizado) {
    state.data.autorizado = state.data.autorizado || {};
    for (const [nombre, n] of Object.entries(nueva.autorizado)) {
      const id = storeIdPorNombre(nombre);
      if (id) state.data.autorizado[id] = n; else sinTienda.push(nombre);
    }
  }
  state.data.people = gente;
  return { nuevos, actualizados, movidos, bajas, cambioPuesto, sinTienda: [...new Set(sinTienda)] };
}

$("#import-file").addEventListener("change", async (e) => {
  const msg = $("#import-msg");
  const file = e.target.files?.[0];
  if (!file) return;
  msg.textContent = "Leyendo…";
  try {
    const raw = JSON.parse(await file.text());
    const src = raw && typeof raw === "object" ? (raw.data && typeof raw.data === "object" ? raw.data : raw) : null;
    if (!src) throw new Error("El archivo no tiene un objeto JSON.");
    const hechos = [];
    let avisos = [];

    if (src.ausentismoMes && src.ausentismoMes.mes) {
      const { datos, sinTienda } = mergeAusentismo(state.data.ausentismo, src.ausentismoMes);
      state.data.ausentismo = datos;
      hechos.push(`ausentismo de ${src.ausentismoMes.mes.label}`);
      if (sinTienda.length) avisos.push(`no encontré estas tiendas en el sitio: ${sinTienda.join(", ")}`);
    }
    if (src.nomina && Array.isArray(src.nomina.personas)) {
      const r = mergeNomina(src.nomina);
      hechos.push(`organigrama (${r.nuevos} altas, ${r.actualizados} actualizados${r.movidos ? `, ${r.movidos} cambiaron de tienda` : ""}${r.bajas ? `, ${r.bajas} marcados como fuera de nómina` : ""})`);
      if (r.cambioPuesto.length) avisos.push(`cambió el cargo de ${r.cambioPuesto.length}: ${r.cambioPuesto.slice(0, 4).join(" · ")}${r.cambioPuesto.length > 4 ? "…" : ""}`);
      if (r.sinTienda.length) avisos.push(`no encontré estas tiendas en el sitio: ${r.sinTienda.join(", ")}`);
      renderStores(); renderChart();
    }
    for (const k of REP_KEYS) {
      if (src[k] && typeof src[k] === "object") {
        state.data[k] = src[k];
        hechos.push({ ausentismo: "ausentismo (bloque completo)", horasExtras: "horas extras", faltantes: "faltantes de caja" }[k]);
      }
    }
    if (!hechos.length) throw new Error("No trae ningún bloque de reportes que pueda cargar.");

    markDirty();
    renderCasos();
    renderRep();
    $("#sin-token-ayuda").hidden = isEditor();
    msg.textContent = `Cargado: ${hechos.join(", ")}. `
      + (isEditor() ? "Ahora tocá «Publicar cambios» para que lo vea el gerente." : "Ya se ve en las pestañas de este navegador.")
      + (avisos.length ? ` Aviso: ${avisos.join("; ")}.` : "");
  } catch (err) {
    msg.textContent = "No se pudo importar: " + err.message;
  } finally {
    e.target.value = "";
  }
});

// Baja el archivo cifrado listo para subir a GitHub, para cuando este navegador
// no tiene token y no puede publicar solo.
$("#btn-export-enc").addEventListener("click", async () => {
  const msg = $("#import-msg");
  const btn = $("#btn-export-enc");
  btn.disabled = true;
  msg.textContent = "Cifrando…";
  try {
    if (!state.password) throw new Error("No hay contraseña cargada en esta sesión.");
    const payload = await encryptData(state.data, state.password);
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "data.enc.json" });
    a.click();
    URL.revokeObjectURL(a.href);
    msg.textContent = "Listo: se bajó data.enc.json. Pasáselo a quien publica el sitio para que lo suba a data/data.enc.json.";
  } catch (err) {
    msg.textContent = "No se pudo cifrar: " + err.message;
  } finally {
    btn.disabled = false;
  }
});
$("#btn-backup").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `respaldo-area3-${toISO(new Date())}.json` });
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Casos críticos (ausentismo) ----------
const AUS_TYPES = [
  { key: "enf", label: "Enfermedad" },
  { key: "art", label: "ART" },
  { key: "fam", label: "Enf. familiar" },
  { key: "inj", label: "Injustificada" },
];
const aus = { mes: "all", store: null };
// Vencimiento del último certificado presentado, por colaborador.
const certDe = (nombre) => state.data.ausentismo?.certificados?.[nombre] || "";
function guardarCert(nombre, iso) {
  const A = state.data.ausentismo;
  if (!A) return;
  A.certificados = A.certificados || {};
  if (iso) A.certificados[nombre] = iso; else delete A.certificados[nombre];
  markDirty();
  renderCasos();
}
// Cuántos días faltan para la fecha (negativo si ya pasó).
const diasPara = (iso) => Math.round((parseDate(iso) - parseDate(toISO(new Date()))) / 86400000);
function certEstado(iso) {
  if (!iso) return { clase: "cert-sin", texto: "Sin cargar", orden: 9 };
  const d = diasPara(iso);
  if (d < 0) return { clase: "cert-venc", texto: `Venció el ${fmtShort(iso)}`, orden: 0, dias: d };
  if (d === 0) return { clase: "cert-venc", texto: `Vence hoy`, orden: 1, dias: d };
  if (d <= 7) return { clase: "cert-pronto", texto: `Vence en ${d} día${d === 1 ? "" : "s"}`, orden: 2, dias: d };
  return { clase: "cert-ok", texto: `Hasta el ${fmtShort(iso)}`, orden: 3, dias: d };
}
const sinInc = (nombre) => (state.data.ausentismo?.sinIncorporar || []).includes(nombre);
const ausDays = (r) => AUS_TYPES.reduce((n, t) => n + (Number(r[t.key]) || 0), 0);
const fmtN = (n) => (Math.round(n * 10) / 10).toLocaleString("es-AR");
const fmtPct = (n) => (n * 100).toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + "%";
const monthDays = (key) => { const [y, m] = key.split("-").map(Number); return new Date(y, m, 0).getDate(); };

function renderCasos() {
  const root = $("#casos");
  const A = state.data.ausentismo;
  if (!A || !A.registros?.length) {
    root.innerHTML = `<p class="muted">Todavía no hay datos de ausentismo cargados.</p>`;
    return;
  }
  const meses = A.meses.filter((m) => aus.mes === "all" || m.key === aus.mes);
  const mk = new Set(meses.map((m) => m.key));
  const regs = A.registros.filter((r) => mk.has(r.mes));
  const storeOrder = state.data.stores.map((s) => s.id);

  // Por tienda
  const byStore = new Map();
  for (const r of regs) {
    const s = byStore.get(r.tienda) || { id: r.tienda, dias: 0, personas: new Set() };
    s.dias += ausDays(r);
    if (ausDays(r) > 0) s.personas.add(r.nombre);
    byStore.set(r.tienda, s);
  }
  const capacity = (sid) => meses.reduce((n, m) => n + (A.dotacion[m.key]?.[sid] || 0) * monthDays(m.key), 0);
  const total = [...byStore.values()].reduce((n, s) => n + s.dias, 0);
  const totalCap = state.data.stores.reduce((n, s) => n + capacity(s.id), 0);
  const stores = storeOrder
    .filter((id) => byStore.has(id) || meses.some((m) => A.dotacion[m.key]?.[id]))
    .map((id) => {
      const s = byStore.get(id) || { dias: 0, personas: new Set() };
      const cap = capacity(id);
      return { id, name: storeName(id), dias: s.dias, personas: s.personas.size, share: total ? s.dias / total : 0,
        tasa: cap ? s.dias / cap : 0, dot: Math.round(cap / meses.reduce((n, m) => n + monthDays(m.key), 0)) };
    })
    .sort((a, b) => b.dias - a.dias);
  const maxShare = Math.max(...stores.map((s) => s.share), 0.0001);

  // Por persona (agrupa por nombre; la tienda mostrada es la del último mes con registro)
  const byPerson = new Map();
  const rankRegs = aus.store ? regs.filter((r) => r.tienda === aus.store) : regs;
  for (const r of [...rankRegs].sort((a, b) => a.mes.localeCompare(b.mes))) {
    const p = byPerson.get(r.nombre) || { nombre: r.nombre, activo: r.activo, total: 0, meses: {}, ...Object.fromEntries(AUS_TYPES.map((t) => [t.key, 0])) };
    for (const t of AUS_TYPES) p[t.key] += Number(r[t.key]) || 0;
    p.meses[r.mes] = (p.meses[r.mes] || 0) + ausDays(r);
    p.total += ausDays(r);
    if (ausDays(r) > 0) p.tienda = r.tienda;
    byPerson.set(r.nombre, p);
  }
  const rankShown = [...byPerson.values()].filter((p) => p.total > 0).sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
  rankShown.forEach((p, i) => (p.pos = i + 1));
  const ranking = aus.store ? new Set(regs.filter((r) => ausDays(r) > 0).map((r) => r.nombre)) : rankShown;
  const personas = aus.store ? ranking.size : ranking.length;
  const top = stores[0];

  // Evolución mensual (siempre los 4 meses)
  const perMonth = A.meses.map((m) => {
    const d = A.registros.filter((r) => r.mes === m.key && (!aus.store || r.tienda === aus.store)).reduce((n, r) => n + ausDays(r), 0);
    return { ...m, dias: d };
  });
  const maxMonth = Math.max(...perMonth.map((m) => m.dias), 1);
  const periodLabel = aus.mes === "all" ? `${A.meses[0].label} a ${A.meses[A.meses.length - 1].label} 2026` : `${meses[0].label} 2026`;

  root.innerHTML = `
    <div class="aus-head">
      <div>
        <h2 class="store-title">Casos críticos · Ausentismo</h2>
        <p class="hint">Días de licencia por enfermedad, ART, enfermedad de familiar y ausencias injustificadas. No incluye vacaciones ni licencias pagas (examen, mudanza, fallecimiento, matrimonio, nacimiento, maternidad, donación de sangre).</p>
      </div>
      <div class="pills aus-filter" role="group" aria-label="Período">
        <button class="pill ${aus.mes === "all" ? "active" : ""}" data-aus-mes="all">Desde agosto</button>
        ${A.meses.map((m) => `<button class="pill ${aus.mes === m.key ? "active" : ""}" data-aus-mes="${m.key}">${esc(m.label)}</button>`).join("")}
      </div>
    </div>

    <div class="aus-kpis">
      <div class="kpi" style="--c:var(--accent)"><b>${fmtN(total)}</b><span>Días de ausencia · ${esc(periodLabel)}</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${personas}</b><span>Colaboradores con ausencias</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${totalCap ? fmtPct(total / totalCap) : "–"}</b><span>Tasa de ausentismo del área (días perdidos / días-persona)</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${top && top.dias ? esc(top.name) : "–"}</b><span>${top && top.dias ? `Mayor participación: ${fmtPct(top.share)} de los días` : "Sin ausencias"}</span></div>
    </div>

    <div class="aus-grid">
      <section class="panel">
        <header class="panel-head">
          <h3>Participación de cada tienda en el ausentismo</h3>
          <span class="muted small">% del total de días del área · tocá una tienda para filtrar el ranking</span>
        </header>
        <div class="hbars" role="list">
          ${stores.map((s) => `
            <button class="hbar ${aus.store === s.id ? "sel" : ""} ${aus.store && aus.store !== s.id ? "dim" : ""}" data-aus-store="${s.id}" role="listitem"
              data-tip="${esc(s.name)}|${fmtN(s.dias)} días · ${fmtPct(s.share)} del área|${s.personas} colaborador${s.personas === 1 ? "" : "es"} con ausencias|Tasa de la tienda: ${fmtPct(s.tasa)} (dotación prom. ${s.dot})">
              <span class="hb-name">${esc(s.name)}</span>
              <span class="hb-track"><span class="hb-fill" style="width:${s.dias ? Math.max((s.share / maxShare) * 100, 1.5) : 0}%"></span></span>
              <span class="hb-val"><b>${fmtPct(s.share)}</b> · ${fmtN(s.dias)} d</span>
            </button>`).join("")}
        </div>
        <details class="aus-table">
          <summary>Ver como tabla</summary>
          <table>
            <thead><tr><th>Tienda</th><th>Días</th><th>Participación</th><th>Personas</th><th>Dotación prom.</th><th>Tasa</th></tr></thead>
            <tbody>${stores.map((s) => `<tr><td>${esc(s.name)}</td><td>${fmtN(s.dias)}</td><td>${fmtPct(s.share)}</td><td>${s.personas}</td><td>${s.dot}</td><td>${fmtPct(s.tasa)}</td></tr>`).join("")}</tbody>
          </table>
        </details>
      </section>

      <section class="panel">
        <header class="panel-head">
          <h3>Días por mes${aus.store ? ` · ${esc(storeName(aus.store))}` : " · Área 3"}</h3>
        </header>
        <div class="vbars">
          ${perMonth.map((m) => `
            <div class="vbar ${aus.mes !== "all" && aus.mes !== m.key ? "dim" : ""}" data-tip="${esc(m.label)} 2026|${fmtN(m.dias)} días de ausencia">
              <span class="vb-val">${fmtN(m.dias)}</span>
              <span class="vb-col"><span class="vb-fill" style="height:${(m.dias / maxMonth) * 100}%"></span></span>
              <span class="vb-lab">${esc(m.label.slice(0, 3))}</span>
            </div>`).join("")}
        </div>
      </section>
    </div>

    ${bloqueCertificados(rankShown)}

    <section class="panel">
      <header class="panel-head">
        <h3>Ranking de colaboradores${aus.store ? ` · ${esc(storeName(aus.store))}` : ""}</h3>
        ${aus.store ? `<button class="btn ghost small" data-aus-store="${aus.store}">Ver todas las tiendas ✕</button>` : `<span class="muted small">${rankShown.length} colaboradores con al menos un día · <span class="st-out">${rankShown.filter((p) => sinInc(p.nombre)).length} sin incorporarse aún</span></span>`}
      </header>
      <div class="table-wrap">
        <table class="rank">
          <thead><tr><th>#</th><th>Colaborador</th><th>Tienda</th><th>Estado</th>${AUS_TYPES.map((t) => `<th class="n">${t.label}</th>`).join("")}<th class="n">Total días</th><th>Certificado hasta</th><th>Por mes</th></tr></thead>
          <tbody>
            ${rankShown.map((p) => `
              <tr class="${p.pos <= 5 ? "hot" : ""} ${sinInc(p.nombre) ? "out" : ""}">
                <td class="pos">${p.pos}</td>
                <td><b>${esc(p.nombre)}</b>${p.activo ? "" : ` <span class="tag">No figura en la nómina actual</span>`}</td>
                <td>${esc(storeName(p.tienda))}</td>
                <td>${sinInc(p.nombre) ? `<span class="st-out">Sin incorporarse aún</span>` : `<span class="st-ok">Activo</span>`}</td>
                ${AUS_TYPES.map((t) => `<td class="n ${p[t.key] ? "" : "zero"}">${p[t.key] ? fmtN(p[t.key]) : "–"}</td>`).join("")}
                <td class="n tot">${fmtN(p.total)}</td>
                <td class="cert-cell">${celdaCert(p.nombre)}</td>
                <td><span class="months">${A.meses.map((m) => `<span class="mchip ${p.meses[m.key] ? "on" : ""}" title="${esc(m.label)}: ${fmtN(p.meses[m.key] || 0)} días">${esc(m.label.slice(0, 3))}${p.meses[m.key] ? ` ${fmtN(p.meses[m.key])}` : ""}</span>`).join("")}</span></td>
              </tr>`).join("") || `<tr><td colspan="11" class="muted">Sin ausencias en el período.</td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="muted small aus-foot">Fuente: novedades mensuales de RRHH (agosto a noviembre 2026). Solo colaboradores de la nómina actual (sin bajas). Tasa = días de ausencia ÷ (dotación del mes × días corridos). Actualizado: ${esc(fmtShort(A.actualizado))}.</p>
    </section>`;
}

// Celda del vencimiento del certificado. En modo editor se edita ahí mismo.
function celdaCert(nombre) {
  const iso = certDe(nombre);
  const e = certEstado(iso);
  const chip = `<span class="cert ${e.clase}">${esc(e.texto)}</span>`;
  if (!isEditor()) return iso || e.clase === "cert-sin" ? chip : chip;
  return `${chip}<input type="date" class="cert-input" value="${esc(iso)}" data-cert="${esc(nombre)}" aria-label="Vencimiento del certificado de ${esc(nombre)}">`;
}

// Aviso con los certificados vencidos o por vencer en los próximos 7 días.
function bloqueCertificados(rankShown) {
  const pend = rankShown
    .map((p) => ({ ...p, iso: certDe(p.nombre), e: certEstado(certDe(p.nombre)) }))
    .filter((p) => p.iso && p.e.orden <= 2)
    .sort((a, b) => a.e.dias - b.e.dias);
  const cargados = rankShown.filter((p) => certDe(p.nombre)).length;
  if (!cargados) {
    return `<section class="panel cert-panel">
      <header class="panel-head"><h3>Vencimiento de certificados</h3></header>
      <p class="muted small">Todavía no hay vencimientos cargados.${isEditor() ? " Cargalos en la columna «Certificado hasta» del ranking: sirve para saber qué día tiene que presentar el certificado nuevo cada uno." : ""}</p>
    </section>`;
  }
  if (!pend.length) {
    return `<section class="panel cert-panel">
      <header class="panel-head"><h3>Vencimiento de certificados</h3><span class="muted small">${cargados} cargado${cargados === 1 ? "" : "s"}</span></header>
      <p class="muted small">Ninguno vence en los próximos 7 días.</p>
    </section>`;
  }
  return `<section class="panel cert-panel aviso">
    <header class="panel-head">
      <h3>Certificados a presentar</h3>
      <span class="muted small">Vencidos o por vencer en los próximos 7 días</span>
    </header>
    <ul class="cert-list">
      ${pend.map((p) => `<li><b>${esc(p.nombre)}</b> <span class="muted">${esc(storeName(p.tienda))}</span> <span class="cert ${p.e.clase}">${esc(p.e.texto)}</span></li>`).join("")}
    </ul>
  </section>`;
}

document.addEventListener("change", (e) => {
  const el = e.target.closest?.("[data-cert]");
  if (el) guardarCert(el.dataset.cert, el.value);
});

// Tooltip de los gráficos
const tipEl = document.createElement("div");
tipEl.className = "chart-tip";
tipEl.hidden = true;
document.body.appendChild(tipEl);
document.addEventListener("pointermove", (e) => {
  const el = e.target.closest?.("[data-tip]");
  if (!el) { tipEl.hidden = true; return; }
  const [title, ...rest] = el.dataset.tip.split("|");
  tipEl.innerHTML = `<b>${esc(title)}</b>${rest.map((l) => `<div>${esc(l)}</div>`).join("")}`;
  tipEl.hidden = false;
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = e.clientX + 14, y = e.clientY + 14;
  if (x + w > innerWidth - 8) x = e.clientX - w - 14;
  if (y + h > innerHeight - 8) y = e.clientY - h - 14;
  tipEl.style.left = x + "px";
  tipEl.style.top = y + "px";
});
document.addEventListener("click", (e) => {
  const m = e.target.closest("[data-aus-mes]");
  if (m) { aus.mes = m.dataset.ausMes; renderCasos(); return; }
  const s = e.target.closest("[data-aus-store]");
  if (s) { aus.store = aus.store === s.dataset.ausStore ? null : s.dataset.ausStore; renderCasos(); return; }
  const rt = e.target.closest("[data-rep-tab]");
  if (rt) { rep.tab = rt.dataset.repTab; renderRep(); return; }
  const rs = e.target.closest("[data-rep-store]");
  if (rs) { rep.store = rep.store === rs.dataset.repStore ? null : rs.dataset.repStore; renderRep(); }
});

// ---------- Reportes (horas extras y faltantes de caja) ----------
const rep = { tab: "he", store: null };
const MES_KEYS = ["ago", "sep", "oct", "nov"];
const fmtMoney = (n) => "$" + Math.round(n).toLocaleString("es-AR");
// Resuelve el nombre de tienda que viene en el reporte contra las tiendas del sitio.
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
function repStoreName(nombre) {
  const id = storeIdPorNombre(nombre);
  const hit = id && (state.data.stores || []).find((s) => s.id === id);
  return hit ? hit.name : String(nombre ?? "");
}

function renderRep() {
  const root = $("#rep");
  if (!root) return;
  const H = state.data.horasExtras, F = state.data.faltantes;
  const nav = `
    <div class="pills aus-filter" role="group" aria-label="Reporte">
      <button class="pill ${rep.tab === "he" ? "active" : ""}" data-rep-tab="he">Horas extras</button>
      <button class="pill ${rep.tab === "caja" ? "active" : ""}" data-rep-tab="caja">Faltantes de caja</button>
    </div>`;
  root.innerHTML = rep.tab === "caja" ? repCaja(F, nav) : repHoras(H, nav);
}

function repHoras(H, nav) {
  const head = `<div class="aus-head"><div><h2 class="store-title">Reportes · Horas extras</h2>
      <p class="hint">Horas extras al 50% y al 100% informadas a Nómina. Las del 100% son las de sábado después de las 13, domingo y feriado. Las horas nocturnas van aparte: no son horas extras.</p></div>${nav}</div>`;
  if (!H || !H.tiendas?.length) return head + `<p class="muted">Todavía no hay datos de horas extras cargados.</p>`;

  const meses = H.meses || [];
  const tiendas = H.tiendas.slice().sort((a, b) => b.tot - a.tot);
  const total = tiendas.reduce((n, t) => n + t.tot, 0);
  const maxT = Math.max(...tiendas.map((t) => t.tot), 0.0001);
  const top = tiendas[0];
  const personas = (H.personas || []).slice().sort((a, b) => b.tot - a.tot || a.nombre.localeCompare(b.nombre));
  const rank = rep.store ? personas.filter((p) => norm(p.tienda) === norm(rep.store)) : personas;
  const noct = tiendas.reduce((n, t) => n + (t.noc || 0), 0);
  const h100 = tiendas.reduce((n, t) => n + (t.h100 || 0), 0);
  const perMonth = meses.map((m) => ({ ...m, h: tiendas.reduce((n, t) => n + (t[m.key] || 0), 0) }));
  const maxM = Math.max(...perMonth.map((m) => m.h), 1);

  return head + `
    <div class="aus-kpis">
      <div class="kpi" style="--c:var(--accent)"><b>${fmtN(total)}</b><span>Horas extras · ${esc(H.periodo || "")}</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${fmtN(h100)}</b><span>De esas, al 100% (sábado tarde, domingo y feriado)</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${top ? esc(repStoreName(top.tienda)) : "–"}</b><span>${top && total ? `Concentra el ${fmtPct(top.tot / total)} de las horas del área` : "Sin horas extras"}</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${fmtN(noct)}</b><span>Horas nocturnas (no son horas extras)</span></div>
    </div>

    <div class="aus-grid">
      <section class="panel">
        <header class="panel-head">
          <h3>Participación de cada tienda en las horas extras</h3>
          <span class="muted small">% del total del área · tocá una tienda para filtrar el ranking</span>
        </header>
        <div class="hbars" role="list">
          ${tiendas.map((t) => { const nm = repStoreName(t.tienda); return `
            <button class="hbar ${norm(rep.store) === norm(t.tienda) ? "sel" : ""} ${rep.store && norm(rep.store) !== norm(t.tienda) ? "dim" : ""}" data-rep-store="${esc(t.tienda)}" role="listitem"
              data-tip="${esc(nm)}|${fmtN(t.tot)} h · ${total ? fmtPct(t.tot / total) : "–"} del área|${fmtN(t.h50 || 0)} h al 50% y ${fmtN(t.h100 || 0)} h al 100%|${t.dot ? `${fmtN(t.tot / t.dot)} h por cabeza (dotación ${t.dot})` : "Sin dotación cargada"}">
              <span class="hb-name">${esc(nm)}</span>
              <span class="hb-track"><span class="hb-fill" style="width:${t.tot ? Math.max((t.tot / maxT) * 100, 1.5) : 0}%"></span></span>
              <span class="hb-val"><b>${total ? fmtPct(t.tot / total) : "–"}</b> · ${fmtN(t.tot)} h</span>
            </button>`; }).join("")}
        </div>
        <details class="aus-table">
          <summary>Ver como tabla</summary>
          <table>
            <thead><tr><th>Tienda</th><th>Dot.</th>${meses.map((m) => `<th class="n">${esc(m.label.slice(0, 3))}</th>`).join("")}<th class="n">50%</th><th class="n">100%</th><th class="n">Total</th><th class="n">Por cabeza</th><th class="n">Nocturnas</th></tr></thead>
            <tbody>${tiendas.map((t) => `<tr><td>${esc(repStoreName(t.tienda))}</td><td class="n">${t.dot || "–"}</td>${meses.map((m) => `<td class="n ${t[m.key] ? "" : "zero"}">${t[m.key] ? fmtN(t[m.key]) : "–"}</td>`).join("")}<td class="n">${fmtN(t.h50 || 0)}</td><td class="n">${fmtN(t.h100 || 0)}</td><td class="n tot">${fmtN(t.tot)}</td><td class="n">${t.dot ? fmtN(t.tot / t.dot) : "–"}</td><td class="n ${t.noc ? "" : "zero"}">${t.noc ? fmtN(t.noc) : "–"}</td></tr>`).join("")}</tbody>
          </table>
        </details>
      </section>

      <section class="panel">
        <header class="panel-head"><h3>Horas por mes · Área 3</h3></header>
        <div class="vbars">
          ${perMonth.map((m) => `
            <div class="vbar" data-tip="${esc(m.label)} 2026|${fmtN(m.h)} horas extras">
              <span class="vb-val">${fmtN(m.h)}</span>
              <span class="vb-col"><span class="vb-fill" style="height:${(m.h / maxM) * 100}%"></span></span>
              <span class="vb-lab">${esc(m.label.slice(0, 3))}</span>
            </div>`).join("")}
        </div>
      </section>
    </div>

    <section class="panel">
      <header class="panel-head">
        <h3>Ranking de colaboradores${rep.store ? ` · ${esc(repStoreName(rep.store))}` : ""}</h3>
        ${rep.store ? `<button class="btn ghost small" data-rep-store="${esc(rep.store)}">Ver todas las tiendas ✕</button>` : `<span class="muted small">${personas.length} colaboradores con al menos una hora extra</span>`}
      </header>
      <div class="table-wrap">
        <table class="rank">
          <thead><tr><th>#</th><th>Colaborador</th><th>Tienda</th><th class="n">50%</th><th class="n">100%</th><th class="n">Total horas</th><th>Por mes</th></tr></thead>
          <tbody>
            ${rank.map((p, i) => `
              <tr class="${i < 5 ? "hot" : ""}">
                <td class="pos">${i + 1}</td>
                <td><b>${esc(p.nombre)}</b></td>
                <td>${esc(repStoreName(p.tienda))}</td>
                <td class="n ${p.h50 ? "" : "zero"}">${p.h50 ? fmtN(p.h50) : "–"}</td>
                <td class="n ${p.h100 ? "" : "zero"}">${p.h100 ? fmtN(p.h100) : "–"}</td>
                <td class="n tot">${fmtN(p.tot)}</td>
                <td><span class="months">${meses.map((m) => `<span class="mchip ${p[m.key] ? "on" : ""}" title="${esc(m.label)}: ${fmtN(p[m.key] || 0)} h">${esc(m.label.slice(0, 3))}${p[m.key] ? ` ${fmtN(p[m.key])}` : ""}</span>`).join("")}</span></td>
              </tr>`).join("") || `<tr><td colspan="7" class="muted">Sin horas extras en el período.</td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="muted small aus-foot">${esc(H.nota || "")} Actualizado: ${esc(H.actualizado ? fmtShort(H.actualizado) : "–")}.</p>
    </section>`;
}

function repCaja(F, nav) {
  const head = `<div class="aus-head"><div><h2 class="store-title">Reportes · Faltantes de caja</h2>
      <p class="hint">Importes de faltante de cajero informados en la planilla de novedades.</p></div>${nav}</div>`;
  if (!F || !F.registros?.length) return head + `<p class="muted">Todavía no hay faltantes de caja cargados.</p>`;

  const regs = F.registros.slice().sort((a, b) => b.monto - a.monto);
  const total = regs.reduce((n, r) => n + r.monto, 0);
  const byStore = new Map();
  for (const r of regs) {
    const s = byStore.get(r.tienda) || { tienda: r.tienda, monto: 0, casos: 0 };
    s.monto += r.monto; s.casos++;
    byStore.set(r.tienda, s);
  }
  const stores = [...byStore.values()].sort((a, b) => b.monto - a.monto);
  const maxS = Math.max(...stores.map((s) => s.monto), 1);

  return head + `
    <div class="aus-kpis">
      <div class="kpi" style="--c:var(--accent)"><b>${fmtMoney(total)}</b><span>Total informado · ${esc(F.periodo || "")}</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${regs.length}</b><span>Casos informados</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${stores.length}</b><span>Tiendas alcanzadas</span></div>
      <div class="kpi" style="--c:var(--accent)"><b>${fmtMoney(total / regs.length)}</b><span>Faltante promedio por caso</span></div>
    </div>

    <section class="panel rep-aviso">
      <h3>Antes de descontar cualquiera de estos importes</h3>
      <p>Los arts. 131 a 133 de la LCT prohíben retener o compensar del sueldo sin <b>conformidad escrita del colaborador</b>, y ponen un tope del <b>20% de la remuneración en efectivo</b>. Un faltante descontado sin conformidad firmada es un descuento ilegítimo, por más que el faltante sea real.</p>
      <p>Lo que conviene revisar por tienda: que exista el arqueo firmado, que exista la conformidad del cajero, y que el descuento del recibo no supere el tope. Donde el mismo nombre se repite mes a mes, el tema ya no es el descuento sino el procedimiento de caja.</p>
    </section>

    <section class="panel">
      <header class="panel-head"><h3>Por tienda</h3><span class="muted small">Importe informado en el mes</span></header>
      <div class="hbars" role="list">
        ${stores.map((s) => { const nm = repStoreName(s.tienda); return `
          <div class="hbar" role="listitem" data-tip="${esc(nm)}|${fmtMoney(s.monto)} en ${s.casos} caso${s.casos === 1 ? "" : "s"}|${fmtPct(s.monto / total)} del total del área">
            <span class="hb-name">${esc(nm)}</span>
            <span class="hb-track"><span class="hb-fill" style="width:${Math.max((s.monto / maxS) * 100, 1.5)}%"></span></span>
            <span class="hb-val"><b>${fmtMoney(s.monto)}</b> · ${s.casos}</span>
          </div>`; }).join("")}
      </div>
    </section>

    <section class="panel">
      <header class="panel-head"><h3>Detalle por colaborador</h3><span class="muted small">De mayor a menor</span></header>
      <div class="table-wrap">
        <table class="rank">
          <thead><tr><th>#</th><th>Colaborador</th><th>Tienda</th><th class="n">Importe</th></tr></thead>
          <tbody>${regs.map((r, i) => `<tr class="${i < 5 ? "hot" : ""}"><td class="pos">${i + 1}</td><td><b>${esc(r.nombre)}</b></td><td>${esc(repStoreName(r.tienda))}</td><td class="n tot">${fmtMoney(r.monto)}</td></tr>`).join("")}</tbody>
        </table>
      </div>
      <p class="muted small aus-foot">${esc(F.nota || "")} Actualizado: ${esc(F.actualizado ? fmtShort(F.actualizado) : "–")}.</p>
    </section>`;
}

// ---------- Mis notas (privadas, con clave propia) ----------
const NOTES_PATH = "data/notas.enc.json";
const NOTE_KINDS = { pedido: "Pedido", mencion: "Mención", nota: "Nota" };
const notes = { pw: null, data: null, sha: null, timer: null, showDone: false, busy: false };
const notesOn = () => isEditor() && !!notes.data;
const notesUrl = () => {
  const g = CONFIG.github;
  return `https://api.github.com/repos/${g.owner}/${g.repo}/contents/${NOTES_PATH}`;
};
async function fetchNotes() {
  const r = await fetch(`${notesUrl()}?ref=${CONFIG.github.branch}&t=${Date.now()}`, { headers: ghHeaders(), cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`No se pudo leer las notas (GitHub ${r.status}).`);
  const j = await r.json();
  return { payload: JSON.parse(atob(j.content.replace(/\n/g, ""))), sha: j.sha };
}
async function unlockNotes(pw, create = false) {
  const remote = await fetchNotes();
  if (!remote) {
    if (!create) return "missing";
    notes.data = { version: 1, updatedAt: new Date().toISOString(), items: [] };
    notes.sha = null;
    notes.pw = pw;
    await pushNotes();
  } else {
    try {
      notes.data = await decryptData(remote.payload, pw);
    } catch {
      throw new Error("Clave de notas incorrecta.");
    }
    notes.sha = remote.sha;
    notes.pw = pw;
  }
  localStorage.setItem(LS.npw, pw);
  return "ok";
}
function lockNotes() {
  notes.pw = notes.data = notes.sha = null;
  localStorage.removeItem(LS.npw);
}
// UTF-8 seguro para btoa
const b64 = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str)));
async function pushNotes(retry = true) {
  notes.data.updatedAt = new Date().toISOString();
  const payload = await encryptData(notes.data, notes.pw);
  const body = { message: "Notas privadas (cifradas)", content: b64(JSON.stringify(payload)), branch: CONFIG.github.branch };
  if (notes.sha) body.sha = notes.sha;
  const r = await fetch(notesUrl(), { method: "PUT", headers: ghHeaders(), body: JSON.stringify(body) });
  if ((r.status === 409 || r.status === 422) && retry) {
    const remote = await fetchNotes();
    notes.sha = remote?.sha || null;
    return pushNotes(false);
  }
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  notes.sha = (await r.json()).content.sha;
}
function saveNotesSoon() {
  setNotesStatus("Guardando…");
  clearTimeout(notes.timer);
  notes.timer = setTimeout(async () => {
    try {
      await pushNotes();
      setNotesStatus("Guardado ✔");
    } catch (e) {
      setNotesStatus("No se pudo guardar: " + e.message, true);
    }
  }, 800);
}
function setNotesStatus(t, err = false) {
  document.querySelectorAll(".notes-status").forEach((el) => {
    el.textContent = t;
    el.classList.toggle("error", err);
  });
}
const personNotes = (pid) => (notes.data?.items || []).filter((n) => n.personId === pid);
const openCount = (pid) => personNotes(pid).filter((n) => n.kind === "pedido" && !n.done).length;
function addNote({ personId = null, store, kind, text }) {
  notes.data.items.push({ id: uid("n"), personId, store, kind, text: text.trim(), date: toISO(new Date()), done: false });
  saveNotesSoon();
}
function noteAction(id, act) {
  const n = notes.data.items.find((x) => x.id === id);
  if (!n) return;
  if (act === "toggle") {
    n.done = !n.done;
    n.done ? (n.doneAt = toISO(new Date())) : delete n.doneAt;
  }
  if (act === "del") {
    if (!confirm("¿Borrar esta anotación?")) return;
    notes.data.items = notes.data.items.filter((x) => x.id !== id);
  }
  saveNotesSoon();
}
function noteItem(n, withPerson) {
  const who = withPerson
    ? n.personId ? state.data.people.find((p) => p.id === n.personId)?.name || "(ya no está en el organigrama)" : "Toda la tienda"
    : "";
  return `<li class="note k-${n.kind} ${n.done ? "done" : ""}">
    ${n.kind === "pedido" ? `<button type="button" class="note-check" data-note="${n.id}" data-nact="toggle" title="${n.done ? "Marcar como pendiente" : "Marcar como resuelto"}">${n.done ? "✔" : ""}</button>` : `<span class="note-dot"></span>`}
    <div class="note-body">
      <div class="note-meta"><span class="note-kind">${NOTE_KINDS[n.kind]}</span>${who ? ` · <b>${esc(who)}</b>` : ""} · ${esc(fmtShort(n.date))}${n.done && n.doneAt ? ` · resuelto ${esc(fmtShort(n.doneAt))}` : ""}</div>
      <div class="note-text">${esc(n.text)}</div>
    </div>
    <button type="button" class="note-del" data-note="${n.id}" data-nact="del" title="Borrar">×</button>
  </li>`;
}
const sortNotes = (a, b) =>
  (a.kind === "pedido" && !a.done ? 0 : 1) - (b.kind === "pedido" && !b.done ? 0 : 1) || b.date.localeCompare(a.date);
const noteForm = (extra = "") => `<form class="note-form">
    ${extra}
    <div class="note-kinds">${Object.entries(NOTE_KINDS).map(([k, l], i) => `<label class="kchip"><input type="radio" name="kind" value="${k}" ${i === 0 ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
    <textarea name="text" rows="2" required placeholder="Ej.: pidió cambio de franco para el sábado"></textarea>
    <div class="row end"><span class="notes-status muted small"></span><span class="spacer"></span><button class="btn primary small" type="submit">Agregar</button></div>
  </form>`;

// Panel de la tienda
function renderStoreNotes() {
  const el = $("#store-notes");
  if (!isEditor()) { el.hidden = true; return; }
  el.hidden = false;
  if (!notesOn()) {
    el.innerHTML = `<button class="btn small notes-open" type="button">🔒 Abrir mis notas y pendientes</button>`;
    return;
  }
  const ids = new Set(state.data.people.filter((p) => p.store === state.store || p.trabajaEn === state.store).map((p) => p.id));
  const items = notes.data.items.filter((n) => (n.personId ? ids.has(n.personId) : n.store === state.store));
  const shown = items.filter((n) => notes.showDone || !n.done).sort(sortNotes);
  const pend = items.filter((n) => n.kind === "pedido" && !n.done).length;
  const people = state.data.people.filter((p) => ids.has(p.id) && !p.vacante).sort((a, b) => a.name.localeCompare(b.name, "es"));
  el.innerHTML = `<details class="notes-panel" ${el.dataset.open === "0" ? "" : "open"}>
    <summary><span>🔒 Mis pendientes y anotaciones · ${esc(storeName(state.store))}</span>
      <span class="np-count ${pend ? "" : "zero"}">${pend} pedido${pend === 1 ? "" : "s"} pendiente${pend === 1 ? "" : "s"}</span>
      <span class="muted small">Solo las ves vos</span></summary>
    <div class="np-grid">
      ${noteForm(`<select name="person"><option value="">Toda la tienda (general)</option>${people.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select>`)}
      <div>
        <ul class="notes">${shown.map((n) => noteItem(n, true)).join("") || `<li class="muted small">${items.length ? "No hay pendientes abiertos." : "Todavía no hay anotaciones en esta tienda."}</li>`}</ul>
        <label class="check small"><input type="checkbox" class="np-done" ${notes.showDone ? "checked" : ""}> Mostrar resueltos (${items.filter((n) => n.done).length})</label>
      </div>
    </div>
  </details>`;
  $("details", el).ontoggle = (e) => (el.dataset.open = e.target.open ? "1" : "0");
  $(".np-done", el).onchange = (e) => { notes.showDone = e.target.checked; renderStoreNotes(); };
  $(".note-form", el).onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    addNote({ personId: f.get("person") || null, store: state.store, kind: f.get("kind"), text: f.get("text") });
    renderStoreNotes(); renderChart();
    setNotesStatus("Guardando…");
  };
}

// Sección dentro de la tarjeta
function cardNotesHTML(p) {
  if (!isEditor() || p.vacante) return "";
  if (!notesOn()) return `<div class="pm-notes"><button type="button" class="btn small notes-open">🔒 Abrir mis anotaciones</button></div>`;
  const list = personNotes(p.id).sort(sortNotes);
  return `<div class="pm-notes">
    <div class="pm-label">🔒 Mis anotaciones (solo vos)</div>
    <ul class="notes">${list.map((n) => noteItem(n, false)).join("") || `<li class="muted small">Sin anotaciones.</li>`}</ul>
    ${noteForm()}
  </div>`;
}
function wireCardNotes(m, p) {
  const f = $(".pm-notes .note-form", m);
  if (!f) return;
  f.onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(f);
    addNote({ personId: p.id, store: p.store, kind: d.get("kind"), text: d.get("text") });
    refreshCardNotes(m, p);
  };
}
function refreshCardNotes(m, p) {
  const box = $(".pm-notes", m);
  if (box) box.outerHTML = cardNotesHTML(p);
  wireCardNotes(m, p);
  renderStoreNotes();
  // actualizar el indicador en la tarjeta sin cerrar el menú
  document.querySelectorAll(`.card[data-id="${p.id}"] .card-flag`).forEach((x) => x.remove());
  const flag = cardFlag(p);
  if (flag) document.querySelectorAll(`.card[data-id="${p.id}"]`).forEach((c) => c.insertAdjacentHTML("beforeend", flag));
}
function cardFlag(p) {
  if (!notesOn()) return "";
  const open = openCount(p.id), all = personNotes(p.id).length;
  if (open) return `<span class="card-flag" title="${open} pedido(s) pendiente(s)">${open}</span>`;
  if (all) return `<span class="card-flag soft" title="Tiene anotaciones">✎</span>`;
  return "";
}

// Clics en notas (tarjeta o panel)
document.addEventListener("click", async (e) => {
  const act = e.target.closest("[data-nact]");
  if (act) {
    e.stopPropagation();
    noteAction(act.dataset.note, act.dataset.nact);
    renderStoreNotes();
    const m = $("#card-menu");
    const pid = m.dataset.pid;
    if (!m.hidden && pid) refreshCardNotes(m, state.data.people.find((x) => x.id === pid));
    else renderChart();
    return;
  }
  if (e.target.closest(".notes-open")) {
    e.stopPropagation();
    $("#card-menu").hidden = true;
    $("#npw").value = "";
    $("#notes-msg").textContent = "";
    $("#notes-dialog").showModal();
  }
}, true);
$("#notes-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("#npw").value;
  const msg = $("#notes-msg");
  msg.textContent = "Abriendo…";
  try {
    let r = await unlockNotes(pw);
    if (r === "missing") {
      if (pw.length < 6) return (msg.textContent = "Elegí una clave de al menos 6 caracteres.");
      if (!confirm("Es la primera vez: se va a crear tu libreta de notas con esta clave. Guardala bien: sin ella no se pueden recuperar las notas. ¿Continuar?")) return (msg.textContent = "");
      await unlockNotes(pw, true);
    }
    $("#notes-dialog").close();
    renderAll();
    toast("Notas abiertas. Solo vos las ves.");
  } catch (ex) {
    msg.textContent = ex.message;
  }
});
$("#btn-notes-lock").addEventListener("click", () => {
  lockNotes();
  $("#notes-dialog").close();
  renderAll();
});

// ---------- Vacaciones ----------
const VAC_ROLE_ORDER = ["GT", "SENIOR", "DT", "FARM", "APB", "DERMO", "ASESORA", "OTRO", "NA"];
const VAC_ROLE = { GT: "Gerente", SENIOR: "APV Senior", DT: "Dir. Técnico", FARM: "Farm. auxiliar", APB: "APV", DERMO: "Dermo", ASESORA: "Asesora", OTRO: "Otro puesto", NA: "Sin puesto" };
const RESP = ["GT", "SENIOR"], FARMA = ["DT", "FARM"];
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const vacUI = { store: null, day: null };
const dm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const addDaysISO = (iso, n) => { const d = parseDate(iso); d.setDate(d.getDate() + n); return toISO(d); };
const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
const toHHMM = (m) => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

function vacData() {
  const d = state.data;
  d.vacaciones ||= {};
  const v = d.vacaciones;
  v.temporada ||= { desde: "2026-12-01", hasta: "2027-04-30" };
  v.horarios ||= {}; v.turnos ||= {}; v.periodos ||= []; v.movimientos ||= []; v.ingresos ||= []; v.confirmaciones ||= {}; v.excluidos ||= [];
  return v;
}
const horario = (s) => ({ abre: "08:00", cierra: "22:00", ...(vacData().horarios[s] || {}) });
function presets(s) {
  const h = horario(s), a = toMin(h.abre);
  let c = toMin(h.cierra); if (c <= a) c += 1440;
  const mid = Math.round((a + c) / 2);
  return {
    manana: { label: "Mañana", entra: toHHMM(a), sale: toHHMM(Math.min(a + 480, c)) },
    intermedio: { label: "Intermedio", entra: toHHMM(Math.max(mid - 240, a)), sale: toHHMM(Math.min(mid + 240, c)) },
    tarde: { label: "Tarde", entra: toHHMM(Math.max(c - 480, a)), sale: toHHMM(c) },
  };
}
function seasonDays(v) {
  const out = [];
  for (let d = v.temporada.desde; d <= v.temporada.hasta; d = addDaysISO(d, 1)) out.push(d);
  return out;
}
function seasonWeeks(v) {
  const d = parseDate(v.temporada.desde);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const out = [];
  for (let s = toISO(d); s <= v.temporada.hasta; s = addDaysISO(s, 7)) {
    const days = [];
    for (let i = 0; i < 7; i++) { const x = addDaysISO(s, i); if (x >= v.temporada.desde && x <= v.temporada.hasta) days.push(x); }
    out.push({ start: s, days });
  }
  return out;
}
const roleIdx = (r) => (VAC_ROLE_ORDER.indexOf(r) + 1 || 99);
const byRole = (a, b) => roleIdx(a.role) - roleIdx(b.role) || a.name.localeCompare(b.name, "es");
const baseStore = (p) => (p.trabajaEn && !isFloatStore(p.trabajaEn) ? p.trabajaEn : p.store);

function allPlanPeople(withExcluded = false) {
  const v = vacData();
  return [
    ...state.data.people.filter((p) => !p.vacante && p.role !== "BLOQ" && (withExcluded || !v.excluidos.includes(p.id)))
      .map((p) => ({ id: p.id, name: p.name, role: p.role, base: baseStore(p), ingreso: p.ingreso })),
    ...v.ingresos.map((i) => ({ id: i.id, name: i.name, role: i.role, base: i.store, ingreso: i.desde, nuevo: true })),
  ];
}
function planPeople(s, all = allPlanPeople()) {
  const movIn = new Set(vacData().movimientos.filter((m) => m.store === s).map((m) => m.personId));
  return all.filter((p) => p.base === s || movIn.has(p.id)).sort(byRole);
}
const turnoOf = (id) => vacData().turnos[id] || null;
function dayStatus(p, day) {
  const v = vacData();
  if (p.ingreso && p.ingreso > day) return { st: "pre" };
  const per = v.periodos.find((x) => x.personId === p.id && x.desde <= day && day <= x.hasta);
  if (per) return { st: per.tipo === "licencia" ? "lic" : "vac", per };
  const mov = v.movimientos.find((m) => m.personId === p.id && m.desde <= day && day <= m.hasta);
  return { st: "ok", store: mov ? mov.store : p.base, mov, turno: mov && mov.entra ? { entra: mov.entra, sale: mov.sale } : turnoOf(p.id) };
}
function dayCounts(s, people, day) {
  const r = { byRole: {}, total: 0, farm: 0, resp: 0, present: [] };
  for (const p of people) {
    const st = dayStatus(p, day);
    if (st.st !== "ok" || st.store !== s) continue;
    r.byRole[p.role] = (r.byRole[p.role] || 0) + 1;
    r.total++;
    if (FARMA.includes(p.role)) r.farm++;
    if (RESP.includes(p.role)) r.resp++;
    r.present.push({ p, st });
  }
  return r;
}
const needs = (people) => ({ farm: people.some((p) => FARMA.includes(p.role) && p.base !== undefined), resp: people.some((p) => RESP.includes(p.role)) });
function vacSig(s) {
  const v = vacData(), ids = new Set(planPeople(s).map((p) => p.id));
  const txt = JSON.stringify([
    v.periodos.filter((x) => ids.has(x.personId)).map((x) => [x.personId, x.desde, x.hasta, x.tipo]).sort(),
    v.movimientos.filter((m) => ids.has(m.personId) || m.store === s).map((m) => [m.personId, m.store, m.desde, m.hasta, m.entra || ""]).sort(),
    v.ingresos.filter((i) => i.store === s).map((i) => [i.name, i.role, i.desde]).sort(),
    [...ids].sort().map((id) => [id, v.turnos[id]?.entra || "", v.turnos[id]?.sale || ""]),
    horario(s),
  ]);
  let h = 5381; for (let i = 0; i < txt.length; i++) h = ((h << 5) + h + txt.charCodeAt(i)) | 0;
  return String(h >>> 0);
}
function storeSummary(s, all) {
  const v = vacData(), people = planPeople(s, all), ids = new Set(people.map((p) => p.id));
  const vacs = v.periodos.filter((x) => x.tipo !== "licencia" && ids.has(x.personId) && x.hasta >= v.temporada.desde && x.desde <= v.temporada.hasta);
  const nd = needs(people);
  let min = null, alert = 0;
  for (const d of seasonDays(v)) {
    const c = dayCounts(s, people, d);
    if (!min || c.total < min.total) min = { total: c.total, day: d };
    if ((nd.farm && !c.farm) || (nd.resp && !c.resp)) alert++;
  }
  const conf = v.confirmaciones[s];
  const status = conf ? (conf.sig === vacSig(s) ? "ok" : "changed") : vacs.length ? "cargada" : "sin";
  return { s, people, vacs, personas: new Set(vacs.map((x) => x.personId)).size, min, alert, status, conf };
}
const STATUS = {
  sin: ["Sin cargar", "st-sin"], cargada: ["Cargada · falta confirmar", "st-carg"],
  ok: ["Confirmada ✔", "st-conf"], changed: ["Cambió después de confirmar", "st-chg"],
};

function renderVac() {
  const root = $("#vac");
  if (!root || !state.data) return;
  const v = vacData();
  const stores = state.data.stores;
  if (!stores.find((x) => x.id === vacUI.store)) vacUI.store = state.store || stores[0].id;
  const s = vacUI.store;
  if (!vacUI.day || vacUI.day < v.temporada.desde || vacUI.day > v.temporada.hasta) {
    const t = toISO(new Date());
    vacUI.day = t >= v.temporada.desde && t <= v.temporada.hasta ? t : v.temporada.desde;
  }
  const all = allPlanPeople();
  const sums = stores.map((x) => storeSummary(x.id, all));
  const sum = sums.find((x) => x.s === s);
  const people = sum.people;
  const nd = needs(people);
  const weeks = seasonWeeks(v);
  const roles = [...new Set(people.map((p) => p.role))].sort((a, b) => roleIdx(a) - roleIdx(b));
  const selWeek = weeks.find((w) => w.days.includes(vacUI.day));

  // --- Encabezado de meses
  const monthSpans = [];
  for (const w of weeks) {
    const m = MESES[parseDate(w.days[0]).getMonth()];
    const last = monthSpans[monthSpans.length - 1];
    last && last.m === m ? last.n++ : monthSpans.push({ m, n: 1 });
  }
  // --- Filas del flujo
  const cell = (p, w) => {
    const sts = w.days.map((d) => dayStatus(p, d));
    const n = (k) => sts.filter((x) => x.st === k).length;
    const away = sts.filter((x) => x.st === "ok" && x.store !== s).length;
    const guest = sts.filter((x) => x.st === "ok" && x.store === s && p.base !== s).length;
    const total = sts.length;
    let cls = "ok", txt = "En la tienda";
    if (n("vac")) { cls = "vac" + (n("vac") < total ? " part" : ""); const per = sts.find((x) => x.st === "vac").per; txt = `Vacaciones ${dm(per.desde)} al ${dm(per.hasta)}`; }
    else if (n("lic")) { cls = "lic" + (n("lic") < total ? " part" : ""); const per = sts.find((x) => x.st === "lic").per; txt = `Licencia ${dm(per.desde)} al ${dm(per.hasta)}${per.nota ? " · " + per.nota : ""}`; }
    else if (p.base !== s && !guest) { cls = "none"; txt = `No está en esta tienda (es de ${storeName(p.base)})`; }
    else if (away) { const m = sts.find((x) => x.st === "ok" && x.store !== s); cls = "away" + (away < total ? " part" : ""); txt = `Trabaja en ${storeName(m.store)}${m.mov ? ` (${dm(m.mov.desde)} al ${dm(m.mov.hasta)})` : ""}`; }
    else if (guest) { const m = sts.find((x) => x.mov); cls = "guest" + (guest < total ? " part" : ""); txt = `Viene a cubrir${m ? ` ${dm(m.mov.desde)} al ${dm(m.mov.hasta)}` : ""}`; }
    else if (n("pre") === total) { cls = "pre"; txt = `Todavía no ingresó (ingresa el ${dm(p.ingreso)})`; }
    else if (n("pre")) { cls = "ok pre-part"; txt = `Ingresa el ${dm(p.ingreso)}`; }
    const perId = (sts.find((x) => x.per) || {}).per?.id || "";
    return `<td class="vg-c ${cls} ${w === selWeek ? "sel" : ""}" data-vact="week" data-day="${w.days[0]}" data-per="${perId}" data-tip="${esc(p.name)}|Semana del ${dm(w.days[0])}|${esc(txt)}"><span></span></td>`;
  };
  const weekMin = (w, fn) => Math.min(...w.days.map((d) => fn(dayCounts(s, people, d))));
  const countRow = (label, fn, crit) => `<tr class="vg-count"><th>${label}</th>${weeks.map((w) => {
    const m = weekMin(w, fn);
    return `<td class="${crit && m === 0 ? "zero" : ""} ${w === selWeek ? "sel" : ""}" data-vact="week" data-day="${w.days[0]}" data-tip="${esc(label)}|Semana del ${dm(w.days[0])}|Mínimo en la semana: ${m}">${m}</td>`;
  }).join("")}</tr>`;
  const alertRow = `<tr class="vg-alert"><th>Alertas</th>${weeks.map((w) => {
    const bad = w.days.filter((d) => { const c = dayCounts(s, people, d); return (nd.farm && !c.farm) || (nd.resp && !c.resp); });
    return `<td class="${w === selWeek ? "sel" : ""}" ${bad.length ? `data-tip="Semana del ${dm(w.days[0])}|${bad.length} día(s) sin farmacéutico o sin responsable"` : ""}>${bad.length ? "⚠" : ""}</td>`;
  }).join("")}</tr>`;

  // --- Día seleccionado y franjas
  const day = vacUI.day;
  const dc = dayCounts(s, people, day);
  const h = horario(s);
  const a = toMin(h.abre);
  let c = toMin(h.cierra); if (c <= a) c += 1440;
  const hours = [];
  for (let m = Math.floor(a / 60) * 60; m < c; m += 60) hours.push(m);
  const inShift = (t, mins) => {
    if (!t) return false;
    let e = toMin(t.entra), x = toMin(t.sale); if (x <= e) x += 1440;
    const mm = mins + 30;
    return (mm >= e && mm < x) || (mm + 1440 >= e && mm + 1440 < x);
  };
  const franja = hours.map((m) => {
    const r = { byRole: {}, total: 0, farm: 0, resp: 0 };
    for (const { p, st } of dc.present) if (inShift(st.turno, m)) {
      r.byRole[p.role] = (r.byRole[p.role] || 0) + 1; r.total++;
      if (FARMA.includes(p.role)) r.farm++;
      if (RESP.includes(p.role)) r.resp++;
    }
    r.bad = (nd.farm && !r.farm) || (nd.resp && !r.resp);
    return r;
  });
  const sinTurno = dc.present.filter((x) => !x.st.turno);
  const fuera = people.map((p) => ({ p, st: dayStatus(p, day) })).filter((x) => x.st.st !== "ok" || x.st.store !== s);
  const abroCon = franja[0]?.total ?? 0;
  const conf = sum.conf;
  const [stLabel, stCls] = STATUS[sum.status];
  const ed = isEditor();
  const dayMin = v.temporada.desde, dayMax = v.temporada.hasta;
  const turnoTxt = (t) => (t ? `${t.entra}–${t.sale}` : "sin turno");
  const personOpts = (list) => list.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} · ${esc(VAC_ROLE[p.role] || p.role)}</option>`).join("");
  const ownPeople = people.filter((p) => p.base === s);
  const prs = presets(s);
  const presetOf = (t) => !t ? "" : Object.keys(prs).find((k) => prs[k].entra === t.entra && prs[k].sale === t.sale) || "custom";
  const turnoSelect = (attr, t, allowSame = false) => `<select ${attr}>
      ${allowSame ? `<option value="">Mantiene su turno</option>` : `<option value="">— Sin turno —</option>`}
      ${Object.entries(prs).map(([k, x]) => `<option value="${k}" ${presetOf(t) === k ? "selected" : ""}>${x.label} (${x.entra}–${x.sale})</option>`).join("")}
      ${allowSame ? "" : `<option value="custom" ${presetOf(t) === "custom" ? "selected" : ""}>Otro horario…</option>`}
    </select>`;
  const storeMovs = v.movimientos.filter((m) => m.store === s || ownPeople.some((p) => p.id === m.personId)).sort((x, y) => x.desde.localeCompare(y.desde));
  const personName = (id) => all.find((p) => p.id === id)?.name || "(ya no está)";

  root.innerHTML = `
    <div class="aus-head">
      <div>
        <h2 class="store-title">Vacaciones · Temporada ${dm(v.temporada.desde)}/${v.temporada.desde.slice(2, 4)} al ${dm(v.temporada.hasta)}/${v.temporada.hasta.slice(2, 4)}</h2>
        <p class="hint">Elegí una tienda para ver cómo queda semana a semana, con cuántos abre y cuánta gente hay en cada franja horaria. Tocá una semana del flujo para ver el detalle de ese día.</p>
      </div>
    </div>

    <section class="panel vac-overview">
      <header class="panel-head"><h3>Estado de las tiendas</h3><span class="muted small">Tocá una fila para abrir la tienda</span></header>
      <div class="table-wrap"><table class="rank vac-ov">
        <thead><tr><th>Tienda</th><th class="n">Personas que salen</th><th class="n">Períodos cargados</th><th>Día más ajustado</th><th class="n">Días con alerta</th><th>Estado</th></tr></thead>
        <tbody>${sums.filter((x) => x.people.length).map((x) => `
          <tr class="${x.s === s ? "cur" : ""}" data-vact="store" data-id="${esc(x.s)}">
            <td><b>${esc(storeName(x.s))}</b></td>
            <td class="n">${x.personas || "–"}</td>
            <td class="n">${x.vacs.length || "–"}</td>
            <td>${x.min ? `${x.min.total} personas · ${dm(x.min.day)}` : "–"}</td>
            <td class="n ${x.alert ? "bad" : ""}">${x.alert ? "⚠ " + x.alert : "–"}</td>
            <td><span class="vst ${STATUS[x.status][1]}">${STATUS[x.status][0]}</span>${x.conf ? `<span class="muted small"> ${esc(x.conf.by)} · ${esc(fmtShort(x.conf.at.slice(0, 10)))}</span>` : ""}</td>
          </tr>`).join("")}</tbody>
      </table></div>
    </section>

    <div class="pills aus-filter vac-pills">${stores.filter((x) => sums.find((y) => y.s === x.id).people.length).map((x) => `<button class="pill ${x.id === s ? "active" : ""}" data-vact="store" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>

    <div class="vac-storehead">
      <div>
        <h2 class="store-title">${esc(storeName(s))}</h2>
        <span class="vst ${stCls}">${stLabel}</span>
        ${conf ? `<span class="muted small">Confirmada por <b>${esc(conf.by)}</b> el ${esc(fmtShort(conf.at.slice(0, 10)))}${sum.status === "changed" ? " · se modificó después: hay que volver a confirmar" : ""}</span>` : ""}
        <span class="muted small">· Horario ${esc(h.abre)} a ${esc(h.cierra)}</span>
      </div>
      <div class="vac-confirm">
        ${sum.status === "ok"
          ? (ed ? `<button class="btn ghost small" data-vact="unconfirm">Quitar confirmación</button>` : "")
          : `<button class="btn primary" data-vact="confirm">✔ Confirmar ${esc(storeName(s))}</button>`}
      </div>
    </div>

    <section class="panel">
      <header class="panel-head">
        <h3>Flujo de la temporada</h3>
        ${ed ? `<span class="vac-tools">
          <button class="btn primary small" data-vact="dlg" data-k="agregar">➕ Agregar persona</button>
          <button class="btn small" data-vact="dlg" data-k="periodo">🏖 Cargar vacaciones</button>
          <button class="btn small" data-vact="dlg" data-k="mov">🔁 Mover / cubrir</button>
        </span>` : ""}
        <span class="vg-legend">
          <span><i class="lg ok"></i>En la tienda</span><span><i class="lg vac"></i>Vacaciones</span><span><i class="lg lic"></i>Licencia</span>
          <span><i class="lg away"></i>En otra tienda</span><span><i class="lg guest"></i>Viene a cubrir</span><span><i class="lg pre"></i>Aún no ingresó</span>
        </span>
      </header>
      ${people.length ? `<div class="table-wrap"><table class="vg">
        <thead>
          <tr class="vg-months"><th></th>${monthSpans.map((m) => `<th colspan="${m.n}">${m.m}</th>`).join("")}</tr>
          <tr class="vg-weeks"><th>Colaborador</th>${weeks.map((w) => `<th class="${w === selWeek ? "sel" : ""}" data-vact="week" data-day="${w.days[0]}" title="Semana del ${dm(w.days[0])}">${w.days[0].slice(8, 10)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${people.map((p) => `<tr><th>${ed ? `<button class="vrow-btn" data-vact="menu" data-id="${esc(p.id)}" title="Acciones">⋯</button>` : ""}<span class="vg-name">${esc(p.name)}</span><span class="vg-sub">${esc(VAC_ROLE[p.role] || p.role)} · ${esc(turnoTxt(turnoOf(p.id)))}${p.base !== s ? ` · de ${esc(storeName(p.base))}` : ""}${p.nuevo ? " · nuevo ingreso" : ""}</span></th>${weeks.map((w) => cell(p, w)).join("")}</tr>`).join("")}
          <tr class="vg-sep"><th colspan="${weeks.length + 1}">Presentes por posición (mínimo de la semana)</th></tr>
          ${roles.map((r) => countRow(VAC_ROLE[r] || r, (x) => x.byRole[r] || 0, (RESP.includes(r) && nd.resp && !roles.some((o) => o !== r && RESP.includes(o))) || (FARMA.includes(r) && nd.farm && !roles.some((o) => o !== r && FARMA.includes(o))))).join("")}
          ${nd.resp && roles.filter((r) => RESP.includes(r)).length > 1 ? countRow("Responsables (Gte. + Senior)", (x) => x.resp, true) : ""}
          ${nd.farm && roles.filter((r) => FARMA.includes(r)).length > 1 ? countRow("Farmacéuticos (DT + aux.)", (x) => x.farm, true) : ""}
          ${countRow("<b>Total</b>", (x) => x.total, false)}
          ${alertRow}
        </tbody>
      </table></div>` : `<p class="muted">Esta tienda no tiene personas cargadas.</p>`}
      ${ed ? `<p class="muted small vac-help">Tocá <b>⋯</b> al lado de cada nombre para cargarle vacaciones, mandarlo a cubrir, cambiarlo de tienda, cambiar el turno o quitarlo. Tocá una semana pintada para editar ese período.</p>` : ""}
      ${(() => { const ex = v.excluidos.map((id) => state.data.people.find((x) => x.id === id)).filter((x) => x && baseStore(x) === s); return ex.length ? `<p class="muted small">Quitados del cronograma: ${ex.map((x) => esc(x.name)).join(", ")}${ed ? ` · <button class="linkbtn" data-vact="dlg" data-k="agregar">volver a sumar</button>` : ""}</p>` : ""; })()}
    </section>

    <section class="panel vac-day">
      <header class="panel-head">
        <h3>Cómo queda el ${esc(fmtLong(day))}</h3>
        <span class="row">
          <button class="btn ghost small" data-vact="prevday" title="Día anterior">◀</button>
          <input id="vac-day" type="date" value="${day}" min="${dayMin}" max="${dayMax}">
          <button class="btn ghost small" data-vact="nextday" title="Día siguiente">▶</button>
        </span>
      </header>
      <div class="aus-kpis vac-kpis">
        <div class="kpi" style="--c:var(--accent)"><b>${abroCon}</b><span>Abro con (${esc(h.abre)})</span></div>
        <div class="kpi" style="--c:var(--accent)"><b>${dc.total} <small>de ${people.filter((p) => p.base === s && dayStatus(p, day).st !== "pre").length}</small></b><span>Presentes en la tienda</span></div>
        <div class="kpi" style="--c:#0891b2"><b>${fuera.filter((x) => x.st.st === "vac").length}</b><span>De vacaciones</span></div>
        <div class="kpi" style="--c:${franja.some((f) => f.bad) ? "#dc2626" : "#059669"}"><b>${franja.filter((f) => f.bad).length || "✔"}</b><span>${franja.some((f) => f.bad) ? "Franjas sin farmacéutico o sin responsable" : "Todas las franjas cubiertas"}</span></div>
      </div>
      <div class="table-wrap"><table class="franjas">
        <thead><tr><th>Posición</th>${hours.map((m, i) => `<th class="${franja[i].bad ? "bad" : ""}" ${franja[i].bad ? `data-tip="${toHHMM(m)} a ${toHHMM(m + 60)}|${!franja[i].farm && nd.farm ? "Sin farmacéutico. " : ""}${!franja[i].resp && nd.resp ? "Sin responsable." : ""}"` : ""}>${toHHMM(m).slice(0, 2)}h</th>`).join("")}</tr></thead>
        <tbody>
          ${roles.map((r) => `<tr><th>${esc(VAC_ROLE[r] || r)}</th>${franja.map((f, i) => `<td class="${f.byRole[r] ? "" : "zero"} ${(RESP.includes(r) && nd.resp && !f.resp) || (FARMA.includes(r) && nd.farm && !f.farm) ? "bad" : ""}" data-tip="${esc(VAC_ROLE[r] || r)} · ${toHHMM(hours[i])} a ${toHHMM(hours[i] + 60)}|${f.byRole[r] || 0} persona(s)">${f.byRole[r] || "·"}</td>`).join("")}</tr>`).join("")}
          <tr class="tot"><th>Total</th>${franja.map((f) => `<td>${f.total}</td>`).join("")}</tr>
        </tbody>
      </table></div>
      <div class="vac-lists">
        <div><h4>Fuera de la tienda ese día</h4>${fuera.length ? `<ul>${fuera.map(({ p, st }) => `<li><b>${esc(p.name)}</b> · ${esc(VAC_ROLE[p.role] || "")} — ${st.st === "vac" ? `vacaciones hasta el ${dm(st.per.hasta)}` : st.st === "lic" ? `licencia hasta el ${dm(st.per.hasta)}` : st.st === "pre" ? `ingresa el ${dm(p.ingreso)}` : `en ${esc(storeName(st.store))}`}</li>`).join("")}</ul>` : `<p class="muted small">Nadie.</p>`}</div>
        <div><h4>Presentes sin turno cargado</h4>${sinTurno.length ? `<ul>${sinTurno.map(({ p }) => `<li>${esc(p.name)} · ${esc(VAC_ROLE[p.role] || "")}</li>`).join("")}</ul><p class="muted small">No suman en las franjas hasta que se les cargue el turno.</p>` : `<p class="muted small">Todos tienen turno.</p>`}</div>
      </div>
    </section>

    ${ed ? `
    <section class="panel vac-edit">
      <header class="panel-head"><h3>Equipo, turnos y horario · ${esc(storeName(s))}</h3><span class="muted small">Los cambios quedan en la barra de arriba hasta que tocás <b>Guardar cambios</b></span></header>
      <div class="vac-forms one">
        <div class="vf">
          <h4>🕘 Horario de la tienda</h4>
          <div class="vf-row"><label>Abre<input type="time" data-hor="abre" value="${esc(h.abre)}"></label><label>Cierra<input type="time" data-hor="cierra" value="${esc(h.cierra)}"></label></div>
          <p class="muted small">Define las franjas y los turnos rápidos (Mañana / Intermedio / Tarde). Si cierra a la misma hora que abre se toma como 24 h.</p>
        </div>
      </div>

      <h4 class="vac-sub">Turnos y vacaciones del equipo</h4>
      <div class="table-wrap"><table class="rank vac-team">
        <thead><tr><th>Colaborador</th><th>Posición</th><th>Turno</th><th>Vacaciones / licencias cargadas</th></tr></thead>
        <tbody>${people.filter((p) => p.base === s).map((p) => {
          const t = turnoOf(p.id), pf = presetOf(t);
          const pers = v.periodos.filter((x) => x.personId === p.id).sort((x, y) => x.desde.localeCompare(y.desde));
          return `<tr>
            <td><button class="vrow-btn" data-vact="menu" data-id="${esc(p.id)}" title="Acciones">⋯</button> <b>${esc(p.name)}</b>${p.nuevo ? ` <span class="tag">Nuevo ingreso ${dm(p.ingreso)}</span>` : ""}</td>
            <td>${esc(VAC_ROLE[p.role] || p.role)}</td>
            <td class="vt-turno">${turnoSelect(`data-turno="${esc(p.id)}"`, t)}${pf === "custom" ? `<span class="vf-row"><input type="time" data-tin="${esc(p.id)}" data-k="entra" value="${esc(t.entra)}"><input type="time" data-tin="${esc(p.id)}" data-k="sale" value="${esc(t.sale)}"></span>` : ""}</td>
            <td>${pers.map((x) => `<span class="vchip ${x.tipo === "licencia" ? "lic" : "vac"}"><a href="#" data-vact="edit-per" data-id="${esc(x.id)}" title="Editar">${x.tipo === "licencia" ? "Lic." : "Vac."} ${dm(x.desde)}–${dm(x.hasta)}${x.nota ? ` · ${esc(x.nota)}` : ""}</a><button data-vact="del-per" data-id="${esc(x.id)}" title="Quitar">×</button></span>`).join("") || `<span class="muted small">—</span>`}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>

      ${storeMovs.length ? `<h4 class="vac-sub">Movimientos que afectan a esta tienda</h4>
      <ul class="vac-movs">${storeMovs.map((m) => `<li><b>${esc(personName(m.personId))}</b> trabaja en <b>${esc(storeName(m.store))}</b> del ${dm(m.desde)} al ${dm(m.hasta)}${m.entra ? ` · turno ${esc(m.entra)}–${esc(m.sale)}` : ""} <button class="linkbtn" data-vact="edit-mov" data-id="${esc(m.id)}">Editar</button> <button class="note-del" data-vact="del-mov" data-id="${esc(m.id)}" title="Quitar">×</button></li>`).join("")}</ul>` : ""}
    </section>` : `<p class="muted small vac-ro">Para cargar o mover gente hace falta el modo editor (ver la pestaña Manual).</p>`}
  `;
}

function vacChanged() { markDirty(); renderVac(); }
async function confirmStore(s) {
  if (!isEditor()) {
    toast("Para confirmar, este dispositivo tiene que tener el acceso de confirmación. Está explicado en la pestaña Manual.", 7000);
    return;
  }
  let who = localStorage.getItem(LS.name);
  if (!who) {
    who = (prompt("¿Con qué nombre queda registrada la confirmación?", "Eduardo") || "").trim();
    if (!who) return;
    localStorage.setItem(LS.name, who);
  }
  vacData().confirmaciones[s] = { by: who, at: new Date().toISOString(), sig: vacSig(s) };
  markDirty();
  renderVac();
  await save();
  renderVac();
}
$("#vac").addEventListener("click", (e) => {
  const b = e.target.closest("[data-vact]");
  if (!b) return;
  const a = b.dataset.vact, v = vacData();
  if (a === "menu") { e.preventDefault(); openVacMenu(b, b.dataset.id); return; }
  if (a === "dlg") { openVacDialog(b.dataset.k, {}); return; }
  if (a === "edit-per") { e.preventDefault(); openVacDialog("periodo", { perId: b.dataset.id }); return; }
  if (a === "edit-mov") { openVacDialog("mov", { movId: b.dataset.id }); return; }
  if (a === "week" && b.dataset.per && isEditor()) { vacUI.day = b.dataset.day < v.temporada.desde ? v.temporada.desde : b.dataset.day; renderVac(); openVacDialog("periodo", { perId: b.dataset.per }); return; }
  if (a === "store") { vacUI.store = b.dataset.id; renderVac(); }
  else if (a === "week") { vacUI.day = b.dataset.day < v.temporada.desde ? v.temporada.desde : b.dataset.day; renderVac(); }
  else if (a === "prevday" || a === "nextday") {
    const d = addDaysISO(vacUI.day, a === "prevday" ? -1 : 1);
    if (d >= v.temporada.desde && d <= v.temporada.hasta) { vacUI.day = d; renderVac(); }
  }
  else if (a === "confirm") confirmStore(vacUI.store);
  else if (a === "unconfirm") { if (confirm("¿Quitar la confirmación de esta tienda?")) { delete v.confirmaciones[vacUI.store]; vacChanged(); } }
  else if (a === "del-per") { v.periodos = v.periodos.filter((x) => x.id !== b.dataset.id); vacChanged(); }
  else if (a === "del-mov") { v.movimientos = v.movimientos.filter((x) => x.id !== b.dataset.id); vacChanged(); }
  else if (a === "del-ing") {
    if (!confirm("¿Quitar esta incorporación prevista?")) return;
    const id = b.dataset.id;
    v.ingresos = v.ingresos.filter((x) => x.id !== id);
    v.periodos = v.periodos.filter((x) => x.personId !== id);
    v.movimientos = v.movimientos.filter((x) => x.personId !== id);
    delete v.turnos[id];
    vacChanged();
  }
});
$("#vac").addEventListener("change", (e) => {
  const t = e.target, v = vacData(), s = vacUI.store;
  if (t.id === "vac-day") { if (t.value) { vacUI.day = t.value; renderVac(); } return; }
  if (t.dataset.turno) {
    const id = t.dataset.turno, pr = presets(s);
    if (!t.value) delete v.turnos[id];
    else if (t.value === "custom") v.turnos[id] = v.turnos[id] || { entra: pr.manana.entra, sale: pr.manana.sale, custom: true };
    else v.turnos[id] = { entra: pr[t.value].entra, sale: pr[t.value].sale };
    if (t.value === "custom") v.turnos[id].custom = true;
    vacChanged();
  } else if (t.dataset.tin) {
    v.turnos[t.dataset.tin] = { ...(v.turnos[t.dataset.tin] || {}), [t.dataset.k]: t.value, custom: true };
    vacChanged();
  } else if (t.dataset.hor) {
    v.horarios[s] = { ...horario(s), [t.dataset.hor]: t.value };
    vacChanged();
  }
});
$("#vac").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target), k = e.target.dataset.form, v = vacData(), s = vacUI.store;
  const desde = f.get("desde"), hasta = f.get("hasta") || desde;
  if (hasta < desde) return toast("La fecha “hasta” es anterior a “desde”.");
  const pr = presets(s)[f.get("preset")];
  if (k === "periodo") {
    const pid = f.get("personId");
    if (v.periodos.some((x) => x.personId === pid && x.desde <= hasta && desde <= x.hasta)) toast("Ojo: se superpone con otro período de esa persona.", 5000);
    v.periodos.push({ id: uid("v"), personId: pid, desde, hasta, tipo: f.get("tipo") });
  } else if (k === "mov") {
    const m = { id: uid("m"), personId: f.get("personId"), store: f.get("store"), desde, hasta };
    if (pr) { m.entra = pr.entra; m.sale = pr.sale; }
    v.movimientos.push(m);
  } else if (k === "ingreso") {
    const id = uid("i");
    v.ingresos.push({ id, name: f.get("name").trim(), role: f.get("role"), store: s, desde });
    if (pr) v.turnos[id] = { entra: pr.entra, sale: pr.sale };
  }
  vacChanged();
});

// --- Botones de acción del cronograma (menú ⋯ y diálogos)
const vacMenu = document.createElement("div");
vacMenu.className = "popover vac-menu";
vacMenu.hidden = true;
document.body.appendChild(vacMenu);
const findPlan = (id) => allPlanPeople(true).find((p) => p.id === id);

function openVacMenu(btn, id) {
  const p = findPlan(id);
  if (!p) return;
  const items = [
    ["periodo:vacaciones", "🏖", "Agregar vacaciones"],
    ["periodo:licencia", "🩺", "Agregar licencia"],
    ["mov", "🔁", "Mandar a cubrir a otra tienda (por fechas)"],
    ["cambio", "🏪", "Cambiar de tienda (definitivo)"],
    ["turno", "🕘", "Cambiar turno"],
    ["editar", "✏️", "Ver / editar sus vacaciones"],
    ["quitar", "🗑", p.nuevo ? "Eliminar esta incorporación" : "Quitar del cronograma"],
  ];
  vacMenu.innerHTML = `<div class="pm-name">${esc(p.name)}</div><div class="pm-sub">${esc(VAC_ROLE[p.role] || p.role)} · ${esc(storeName(p.base))}</div>
    <div class="vm-list">${items.map(([k, i, l]) => `<button type="button" data-vm="${k}" class="${k === "quitar" ? "danger" : ""}"><span>${i}</span>${l}</button>`).join("")}</div>`;
  vacMenu.hidden = false;
  const r = btn.getBoundingClientRect();
  const w = 290;
  vacMenu.style.width = w + "px";
  vacMenu.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - w - 8)) + "px";
  vacMenu.style.top = r.bottom + scrollY + 4 + "px";
  vacMenu.onclick = (e) => {
    const b = e.target.closest("[data-vm]");
    if (!b) return;
    vacMenu.hidden = true;
    const [k, tipo] = b.dataset.vm.split(":");
    openVacDialog(k, { personId: id, tipo });
  };
}
document.addEventListener("click", (e) => {
  if (!vacMenu.hidden && !vacMenu.contains(e.target) && !e.target.closest("[data-vact='menu']")) vacMenu.hidden = true;
});

const dlg = document.createElement("dialog");
dlg.id = "vac-dlg";
dlg.innerHTML = `<form class="dialog-body" method="dialog"></form>`;
document.body.appendChild(dlg);
const dlgForm = dlg.querySelector("form");

function openVacDialog(kind, o = {}) {
  const v = vacData(), s = vacUI.store, all = allPlanPeople();
  const dMin = v.temporada.desde, dMax = v.temporada.hasta;
  const p = o.personId ? findPlan(o.personId) : null;
  const prs = presets(p ? p.base : s);
  const presetOpts = (sel, first) => `${first}${Object.entries(prs).map(([k, x]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${x.label} (${x.entra}–${x.sale})</option>`).join("")}`;
  const allOpts = (sel) => state.data.stores.map((st) => { const l = all.filter((x) => x.base === st.id).sort(byRole); return l.length ? `<optgroup label="${esc(st.name)}">${l.map((x) => `<option value="${esc(x.id)}" ${x.id === sel ? "selected" : ""}>${esc(x.name)} · ${esc(VAC_ROLE[x.role] || x.role)}</option>`).join("")}</optgroup>` : ""; }).join("");
  const storeOpts = (sel, floats = false) => state.data.stores.filter((x) => floats || !isFloatStore(x.id)).map((x) => `<option value="${esc(x.id)}" ${x.id === sel ? "selected" : ""}>${esc(x.name)}</option>`).join("");
  const dates = (a = "", b = "") => `<div class="vf-row"><label>Desde<input type="date" name="desde" required min="${dMin}" max="${dMax}" value="${a}"></label><label>Hasta<input type="date" name="hasta" required min="${dMin}" max="${dMax}" value="${b}"></label></div>`;
  const who = p ? `<p class="dlg-who"><b>${esc(p.name)}</b> · ${esc(VAC_ROLE[p.role] || p.role)} · ${esc(storeName(p.base))}</p>` : "";
  const footer = (ok, extra = "") => `<div class="row end">${extra}<span class="spacer"></span><button type="button" class="btn ghost small" data-dlg="cancel">Cancelar</button><button type="submit" class="btn primary small">${ok}</button></div>`;
  let html = "", onSubmit = null;

  if (kind === "periodo") {
    const per = o.perId ? v.periodos.find((x) => x.id === o.perId) : null;
    const tipo = per?.tipo || o.tipo || "vacaciones";
    const pid = per?.personId || o.personId;
    const pp = pid ? findPlan(pid) : null;
    html = `<h3>${per ? "Editar" : "Agregar"} ${tipo === "licencia" ? "licencia" : "vacaciones"}</h3>
      ${pp ? `<p class="dlg-who"><b>${esc(pp.name)}</b> · ${esc(VAC_ROLE[pp.role] || pp.role)} · ${esc(storeName(pp.base))}</p>` : `<label>Colaborador<select name="personId" required><option value="">Elegí…</option>${allOpts(vacUI.store && "")}</select></label>`}
      <label>Tipo<select name="tipo"><option value="vacaciones" ${tipo !== "licencia" ? "selected" : ""}>Vacaciones</option><option value="licencia" ${tipo === "licencia" ? "selected" : ""}>Licencia</option></select></label>
      ${dates(per?.desde, per?.hasta)}
      <label>Nota (opcional)<input name="nota" value="${esc(per?.nota || "")}" placeholder="Ej.: quedan 5 días para julio"></label>
      ${footer(per ? "Guardar" : "Agregar", per ? `<button type="button" class="btn danger small" data-dlg="del-per">Eliminar</button>` : "")}`;
    onSubmit = (f) => {
      const personId = pid || f.get("personId");
      const rec = { personId, tipo: f.get("tipo"), desde: f.get("desde"), hasta: f.get("hasta") };
      if (f.get("nota").trim()) rec.nota = f.get("nota").trim();
      if (v.periodos.some((x) => x.id !== per?.id && x.personId === personId && x.desde <= rec.hasta && rec.desde <= x.hasta)) toast("Ojo: se superpone con otro período de esa persona.", 5000);
      if (per) { Object.assign(per, rec); if (!rec.nota) delete per.nota; } else v.periodos.push({ id: uid("v"), ...rec });
    };
    dlg.dataset.perId = per?.id || "";
  }

  if (kind === "mov") {
    const m = o.movId ? v.movimientos.find((x) => x.id === o.movId) : null;
    const pid = m?.personId || o.personId;
    const pre = m?.entra ? Object.keys(prs).find((k) => prs[k].entra === m.entra && prs[k].sale === m.sale) : "";
    const defStore = m?.store || (pid && findPlan(pid)?.base !== s ? s : "");
    html = `<h3>${m ? "Editar cobertura" : "Mover / cubrir en otra tienda"}</h3>
      <p class="muted small">Por un período: la persona trabaja en otra tienda y después vuelve a la suya.</p>
      <label>Colaborador<select name="personId" required><option value="">Elegí…</option>${allOpts(pid)}</select></label>
      <label>Trabaja en<select name="store" required><option value="">Elegí la tienda…</option>${storeOpts(defStore)}</select></label>
      ${dates(m?.desde, m?.hasta)}
      <label>Turno en ese período<select name="preset">${presetOpts(pre, `<option value="">Mantiene su turno</option>`)}</select></label>
      ${footer(m ? "Guardar" : "Agregar", m ? `<button type="button" class="btn danger small" data-dlg="del-mov">Eliminar</button>` : "")}`;
    onSubmit = (f) => {
      const rec = { personId: f.get("personId"), store: f.get("store"), desde: f.get("desde"), hasta: f.get("hasta") };
      const pr = prs[f.get("preset")];
      if (pr) { rec.entra = pr.entra; rec.sale = pr.sale; }
      if (m) { delete m.entra; delete m.sale; Object.assign(m, rec); } else v.movimientos.push({ id: uid("m"), ...rec });
      if (!m && rec.store !== s) toast(`Cargado. Lo ves en el flujo de ${storeName(rec.store)} como “viene a cubrir”.`, 5000);
    };
    dlg.dataset.movId = m?.id || "";
  }

  if (kind === "cambio") {
    html = `<h3>Cambiar de tienda (definitivo)</h3>${who}
      <p class="muted small">Pasa a ser de la otra tienda desde ahora: también cambia en el Organigrama. Para un reemplazo por fechas usá “Mandar a cubrir”.</p>
      <label>Nueva tienda<select name="store" required>${storeOpts(p.base, true)}</select></label>
      ${footer("Cambiar")}`;
    onSubmit = (f) => {
      const to = f.get("store");
      if (p.nuevo) { v.ingresos.find((i) => i.id === p.id).store = to; return; }
      const real = state.data.people.find((x) => x.id === p.id);
      if (isFloatStore(real.store) && !isFloatStore(to)) real.trabajaEn = to;
      else { real.store = to; delete real.trabajaEn; }
      renderStores(); renderChart();
      toast(`${p.name} ahora es de ${storeName(to)}.`);
    };
  }

  if (kind === "turno") {
    const t = turnoOf(p.id);
    const pre = t ? Object.keys(prs).find((k) => prs[k].entra === t.entra && prs[k].sale === t.sale) || "custom" : "";
    html = `<h3>Turno</h3>${who}
      <label>Turno<select name="preset" data-dlg-turno>${presetOpts(pre, `<option value="">— Sin turno —</option>`)}<option value="custom" ${pre === "custom" ? "selected" : ""}>Otro horario…</option></select></label>
      <div class="vf-row dlg-custom" ${pre === "custom" ? "" : "hidden"}><label>Entra<input type="time" name="entra" value="${esc(t?.entra || prs.manana.entra)}"></label><label>Sale<input type="time" name="sale" value="${esc(t?.sale || prs.manana.sale)}"></label></div>
      ${footer("Guardar")}`;
    onSubmit = (f) => {
      const k = f.get("preset");
      if (!k) delete v.turnos[p.id];
      else if (k === "custom") v.turnos[p.id] = { entra: f.get("entra"), sale: f.get("sale"), custom: true };
      else v.turnos[p.id] = { entra: prs[k].entra, sale: prs[k].sale };
    };
  }

  if (kind === "editar") {
    const pers = v.periodos.filter((x) => x.personId === p.id).sort((a, b) => a.desde.localeCompare(b.desde));
    const movs = v.movimientos.filter((x) => x.personId === p.id).sort((a, b) => a.desde.localeCompare(b.desde));
    html = `<h3>Vacaciones y movimientos</h3>${who}
      <ul class="dlg-list">
        ${pers.map((x) => `<li><span class="vchip ${x.tipo === "licencia" ? "lic" : "vac"}">${x.tipo === "licencia" ? "Licencia" : "Vacaciones"} ${dm(x.desde)} al ${dm(x.hasta)}</span>${x.nota ? ` <span class="muted small">${esc(x.nota)}</span>` : ""}
          <span class="spacer"></span><button type="button" class="btn ghost small" data-dlg="go-per" data-id="${x.id}">Editar</button><button type="button" class="btn ghost small" data-dlg="rm-per" data-id="${x.id}">Eliminar</button></li>`).join("")}
        ${movs.map((x) => `<li><span class="vchip mov">En ${esc(storeName(x.store))} ${dm(x.desde)} al ${dm(x.hasta)}</span>
          <span class="spacer"></span><button type="button" class="btn ghost small" data-dlg="go-mov" data-id="${x.id}">Editar</button><button type="button" class="btn ghost small" data-dlg="rm-mov" data-id="${x.id}">Eliminar</button></li>`).join("")}
        ${pers.length || movs.length ? "" : `<li class="muted small">No tiene nada cargado.</li>`}
      </ul>
      <div class="row end"><button type="button" class="btn small" data-dlg="add-vac">+ Agregar vacaciones</button><span class="spacer"></span><button type="button" class="btn ghost small" data-dlg="cancel">Cerrar</button></div>`;
  }

  if (kind === "quitar") {
    html = p.nuevo
      ? `<h3>Eliminar incorporación</h3>${who}<p>Se borra del cronograma junto con sus vacaciones y movimientos.</p>${footer("Eliminar")}`
      : `<h3>Quitar del cronograma</h3>${who}
        <label class="check"><input type="radio" name="modo" value="crono" checked> Solo del cronograma de vacaciones (sigue en el Organigrama)</label>
        <label class="check"><input type="radio" name="modo" value="baja"> Es baja: quitarlo también del Organigrama</label>
        <p class="muted small">Se borran sus vacaciones y movimientos cargados.</p>${footer("Quitar")}`;
    onSubmit = (f) => {
      v.periodos = v.periodos.filter((x) => x.personId !== p.id);
      v.movimientos = v.movimientos.filter((x) => x.personId !== p.id);
      delete v.turnos[p.id];
      if (p.nuevo) v.ingresos = v.ingresos.filter((x) => x.id !== p.id);
      else if (f.get("modo") === "baja") { state.data.people = state.data.people.filter((x) => x.id !== p.id); renderStores(); renderChart(); }
      else v.excluidos.push(p.id);
    };
  }

  if (kind === "agregar") {
    html = `<h3>Agregar persona al cronograma de ${esc(storeName(s))}</h3>
      <div class="dlg-tabs">
        <label class="kchip"><input type="radio" name="modo" value="nuevo" checked><span>Nueva incorporación</span></label>
        <label class="kchip"><input type="radio" name="modo" value="otra"><span>Alguien de otra tienda (por fechas)</span></label>
        ${v.excluidos.some((id) => state.data.people.find((x) => x.id === id && baseStore(x) === s)) ? `<label class="kchip"><input type="radio" name="modo" value="volver"><span>Volver a sumar a alguien quitado</span></label>` : ""}
      </div>
      <div data-modo="nuevo">
        <label>Nombre y apellido<input name="name" placeholder="Nombre (o “A cubrir”)"></label>
        <label>Puesto<select name="role">${VAC_ROLE_ORDER.filter((r) => r !== "NA").map((r) => `<option value="${r}" ${r === "APB" ? "selected" : ""}>${VAC_ROLE[r]}</option>`).join("")}</select></label>
        <label>Fecha de ingreso<input type="date" name="ingreso" min="${dMin}" max="${dMax}"></label>
        <label>Turno<select name="preset">${presetOpts("", `<option value="">— Sin turno —</option>`)}</select></label>
      </div>
      <div data-modo="otra" hidden>
        <label>Colaborador<select name="personId"><option value="">Elegí…</option>${allOpts("")}</select></label>
        ${dates().replaceAll("required ", "")}
        <label>Turno en ese período<select name="preset2">${presetOpts("", `<option value="">Mantiene su turno</option>`)}</select></label>
      </div>
      <div data-modo="volver" hidden>
        <label>Colaborador<select name="volver">${v.excluidos.map((id) => state.data.people.find((x) => x.id === id && baseStore(x) === s)).filter(Boolean).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></label>
      </div>
      ${footer("Agregar")}`;
    onSubmit = (f) => {
      const modo = f.get("modo");
      if (modo === "nuevo") {
        if (!f.get("name").trim() || !f.get("ingreso")) throw new Error("Completá nombre y fecha de ingreso.");
        const id = uid("i");
        v.ingresos.push({ id, name: f.get("name").trim(), role: f.get("role"), store: s, desde: f.get("ingreso") });
        const pr = prs[f.get("preset")];
        if (pr) v.turnos[id] = { entra: pr.entra, sale: pr.sale };
      } else if (modo === "otra") {
        if (!f.get("personId") || !f.get("desde") || !f.get("hasta")) throw new Error("Elegí la persona y las fechas.");
        const rec = { id: uid("m"), personId: f.get("personId"), store: s, desde: f.get("desde"), hasta: f.get("hasta") };
        const pr = prs[f.get("preset2")];
        if (pr) { rec.entra = pr.entra; rec.sale = pr.sale; }
        v.movimientos.push(rec);
      } else {
        v.excluidos = v.excluidos.filter((id) => id !== f.get("volver"));
      }
    };
  }

  dlgForm.innerHTML = html;
  dlgForm.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(dlgForm);
    if (f.get("desde") && f.get("hasta") && f.get("hasta") < f.get("desde")) return toast("La fecha “hasta” es anterior a “desde”.");
    try { onSubmit && onSubmit(f); } catch (ex) { return toast(ex.message); }
    dlg.close();
    vacChanged();
  };
  dlgForm.onclick = (e) => {
    const b = e.target.closest("[data-dlg]");
    if (!b) return;
    const a = b.dataset.dlg;
    if (a === "cancel") dlg.close();
    if (a === "del-per" && confirm("¿Eliminar este período?")) { v.periodos = v.periodos.filter((x) => x.id !== dlg.dataset.perId); dlg.close(); vacChanged(); }
    if (a === "del-mov" && confirm("¿Eliminar esta cobertura?")) { v.movimientos = v.movimientos.filter((x) => x.id !== dlg.dataset.movId); dlg.close(); vacChanged(); }
    if (a === "go-per") openVacDialog("periodo", { perId: b.dataset.id });
    if (a === "go-mov") openVacDialog("mov", { movId: b.dataset.id });
    if (a === "rm-per" && confirm("¿Eliminar este período?")) { v.periodos = v.periodos.filter((x) => x.id !== b.dataset.id); vacChanged(); openVacDialog("editar", o); }
    if (a === "rm-mov" && confirm("¿Eliminar esta cobertura?")) { v.movimientos = v.movimientos.filter((x) => x.id !== b.dataset.id); vacChanged(); openVacDialog("editar", o); }
    if (a === "add-vac") openVacDialog("periodo", { personId: o.personId, tipo: "vacaciones" });
  };
  dlgForm.onchange = (e) => {
    if (e.target.name === "modo") dlgForm.querySelectorAll("[data-modo]").forEach((d) => (d.hidden = d.dataset.modo !== e.target.value));
    if (e.target.hasAttribute("data-dlg-turno")) dlgForm.querySelector(".dlg-custom").hidden = e.target.value !== "custom";
  };
  if (!dlg.open) dlg.showModal();
}

// ---------- Auto-actualización: si hay una versión nueva publicada, recargar ----------
const APP_VERSION = new URL(import.meta.url).searchParams.get("v") || "";
async function checkVersion() {
  try {
    const html = await (await fetch(`index.html?t=${Date.now()}`, { cache: "no-store" })).text();
    const m = html.match(/js\/app\.js\?v=([\w-]+)/);
    if (m && APP_VERSION && m[1] !== APP_VERSION && sessionStorage.getItem("a3_reloaded") !== m[1]) {
      sessionStorage.setItem("a3_reloaded", m[1]);
      if (state.dirty) { toast("Hay una versión nueva del sitio. Guardá tus cambios y recargá la página.", 8000); return; }
      location.replace(location.pathname + "?v=" + m[1]);
    }
  } catch {}
}
checkVersion();
setInterval(checkVersion, 5 * 60 * 1000);

// ---------- Inicio ----------
async function start(pw, remember) {
  await login(pw);
  if (remember) localStorage.setItem(LS.pw, pw);
  $("#login").hidden = true;
  $("#app").hidden = false;
  document.title = CONFIG.siteTitle;
  renderAll();
  const npw = localStorage.getItem(LS.npw);
  if (npw && isEditor()) unlockNotes(npw).then(() => renderAll()).catch(() => localStorage.removeItem(LS.npw));
}

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#login-error");
  const btn = $("#login-form button");
  err.hidden = true;
  btn.disabled = true;
  btn.textContent = "Ingresando…";
  try {
    await start($("#pw").value, $("#remember").checked);
  } catch (ex) {
    err.textContent = ex.message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = "Ingresar";
  }
});

const saved = localStorage.getItem(LS.pw);
if (saved) start(saved, true).catch(() => localStorage.removeItem(LS.pw));
