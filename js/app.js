import { encryptData, decryptData } from "./crypto.js";
import { CONFIG } from "./config.js";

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

const LS = { pw: "a3_pw", token: "a3_token", draft: "a3_draft", store: "a3_store", npw: "a3_npw" };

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
}

// ---------- Organigrama ----------
function renderStores() {
  const { stores, people } = state.data;
  if (!stores.find((s) => s.id === state.store)) state.store = stores[0]?.id;
  const count = (id) => people.filter((p) => p.store === id).length;
  $("#store-pills").innerHTML = stores
    .map((s) => `<button class="pill ${s.id === state.store ? "active" : ""}" data-store="${esc(s.id)}">${esc(s.name)} <span>${count(s.id)}</span></button>`)
    .join("");
  $("#store-select").innerHTML = stores
    .map((s) => `<option value="${esc(s.id)}" ${s.id === state.store ? "selected" : ""}>${esc(s.name)} (${count(s.id)})</option>`)
    .join("");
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
  return `<div class="card role-${p.role} ${p.vacante ? "is-vacant" : ""} ${guest ? "is-guest" : ""}" draggable="${!guest}" data-id="${esc(p.id)}" tabindex="0">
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
  $("#store-title").textContent = store ? store.name : "";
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
      ${p.legajo ? `<dt>Legajo</dt><dd>${esc(p.legajo)}</dd>` : ""}
      <dt>Fecha de ingreso</dt><dd>${p.ingreso ? esc(fmtShort(p.ingreso)) : "—"}</dd>
      <dt>Antigüedad</dt><dd>${esc(tenure(p) || "—")}</dd>
      <dt>Edad</dt><dd>${age(p) !== null ? age(p) + " años" : "—"}</dd>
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
      <button class="btn small" data-act="edit">Editar datos</button>
      <button class="btn small danger" data-act="remove">Quitar del organigrama</button></div>` : ""}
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
    if (b.type === "submit") return;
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
    $("#view-org").hidden = tab.dataset.view !== "org";
    $("#view-minutes").hidden = tab.dataset.view !== "minutes";
    $("#view-casos").hidden = tab.dataset.view !== "casos";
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

    <section class="panel">
      <header class="panel-head">
        <h3>Ranking de colaboradores${aus.store ? ` · ${esc(storeName(aus.store))}` : ""}</h3>
        ${aus.store ? `<button class="btn ghost small" data-aus-store="${aus.store}">Ver todas las tiendas ✕</button>` : `<span class="muted small">${rankShown.length} colaboradores con al menos un día · <span class="st-out">${rankShown.filter((p) => sinInc(p.nombre)).length} sin incorporarse aún</span></span>`}
      </header>
      <div class="table-wrap">
        <table class="rank">
          <thead><tr><th>#</th><th>Colaborador</th><th>Tienda</th><th>Estado</th>${AUS_TYPES.map((t) => `<th class="n">${t.label}</th>`).join("")}<th class="n">Total días</th><th>Por mes</th></tr></thead>
          <tbody>
            ${rankShown.map((p) => `
              <tr class="${p.pos <= 5 ? "hot" : ""} ${sinInc(p.nombre) ? "out" : ""}">
                <td class="pos">${p.pos}</td>
                <td><b>${esc(p.nombre)}</b>${p.activo ? "" : ` <span class="tag">No figura en la nómina actual</span>`}</td>
                <td>${esc(storeName(p.tienda))}</td>
                <td>${sinInc(p.nombre) ? `<span class="st-out">Sin incorporarse aún</span>` : `<span class="st-ok">Activo</span>`}</td>
                ${AUS_TYPES.map((t) => `<td class="n ${p[t.key] ? "" : "zero"}">${p[t.key] ? fmtN(p[t.key]) : "–"}</td>`).join("")}
                <td class="n tot">${fmtN(p.total)}</td>
                <td><span class="months">${A.meses.map((m) => `<span class="mchip ${p.meses[m.key] ? "on" : ""}" title="${esc(m.label)}: ${fmtN(p.meses[m.key] || 0)} días">${esc(m.label.slice(0, 3))}${p.meses[m.key] ? ` ${fmtN(p.meses[m.key])}` : ""}</span>`).join("")}</span></td>
              </tr>`).join("") || `<tr><td colspan="10" class="muted">Sin ausencias en el período.</td></tr>`}
          </tbody>
        </table>
      </div>
      <p class="muted small aus-foot">Fuente: novedades mensuales de RRHH (agosto a noviembre 2026). Solo colaboradores de la nómina actual (sin bajas). Tasa = días de ausencia ÷ (dotación del mes × días corridos). Actualizado: ${esc(fmtShort(A.actualizado))}.</p>
    </section>`;
}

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
  if (s) { aus.store = aus.store === s.dataset.ausStore ? null : s.dataset.ausStore; renderCasos(); }
});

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
