// Registro de actividad: guarda cada evento en este dispositivo y, si hay ENDPOINT, lo envía a la planilla.
(function () {
  const KEY_EVENTS = "ftd_eventos";
  const KEY_USER = "ftd_usuario";

  function uid() {
    return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function getUser() {
    try { return JSON.parse(localStorage.getItem(KEY_USER)) || null; } catch { return null; }
  }
  function setUser(u) {
    if (!u.id) u.id = uid();
    localStorage.setItem(KEY_USER, JSON.stringify(u));
    return u;
  }

  function localEvents() {
    try { return JSON.parse(localStorage.getItem(KEY_EVENTS)) || []; } catch { return []; }
  }

  function track(evento, extra) {
    const u = getUser() || {};
    const ev = Object.assign({
      fecha: new Date().toISOString(),
      id: u.id || "",
      nombre: u.nombre || "",
      tienda: u.tienda || "",
      rol: u.rol || "",
      origen: u.origen || "",
      evento: evento,
      mision: "",
      puntaje: ""
    }, extra || {});
    const all = localEvents();
    all.push(ev);
    localStorage.setItem(KEY_EVENTS, JSON.stringify(all.slice(-2000)));

    const ep = window.FARMA_CONFIG && window.FARMA_CONFIG.ENDPOINT;
    if (ep) {
      // text/plain evita el "preflight" de CORS que Apps Script no responde.
      fetch(ep, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(ev) }).catch(() => {});
    }
  }

  // ---------- Semana y ganador ----------
  // La semana va de lunes 00:00 a domingo 23:59 (hora del dispositivo).
  function weekStart(d) {
    const x = new Date(d || Date.now());
    x.setHours(0, 0, 0, 0);
    const dow = (x.getDay() + 6) % 7; // lunes = 0
    x.setDate(x.getDate() - dow);
    return x;
  }
  function weekEnd(d) {
    const s = weekStart(d);
    return new Date(s.getTime() + 7 * 864e5 - 1);
  }
  function weekLabel(start) {
    const e = new Date(start.getTime() + 6 * 864e5);
    const f = (x) => x.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
    return f(start) + " al " + f(e);
  }

  // Puntaje semanal de una persona = suma del MEJOR puntaje de cada misión jugada en esa semana (5 misiones x 100 + challenge semanal 50 = máx. 550).
  // Desempate: quien llegó primero a ese puntaje.
  function weeklyRanking(events, start) {
    const s = start.getTime(), e = s + 7 * 864e5;
    const people = {};
    events
      .filter((ev) => ev.evento === "mision_fin" && ev.id)
      .map((ev) => Object.assign({}, ev, { t: new Date(ev.fecha).getTime() }))
      .filter((ev) => ev.t >= s && ev.t < e)
      .sort((a, b) => a.t - b.t)
      .forEach((ev) => {
        const p = people[ev.id] || (people[ev.id] = { id: ev.id, nombre: ev.nombre, tienda: ev.tienda, rol: ev.rol, best: {}, puntos: 0, logrado: 0, partidas: 0 });
        p.nombre = ev.nombre || p.nombre; p.tienda = ev.tienda || p.tienda;
        p.partidas++;
        const pts = Number(ev.puntaje) || 0;
        if (pts > (p.best[ev.mision] || 0)) {
          p.best[ev.mision] = pts;
          p.puntos = Object.values(p.best).reduce((a, b) => a + b, 0);
          p.logrado = ev.t;
        }
      });
    const personas = Object.values(people).sort((a, b) => b.puntos - a.puntos || a.logrado - b.logrado);
    const tiendasMap = {};
    personas.forEach((p) => {
      const k = (p.tienda || "Sin tienda").trim();
      const t = tiendasMap[k] || (tiendasMap[k] = { tienda: k, puntos: 0, personas: 0 });
      t.puntos += p.puntos; t.personas++;
    });
    const tiendas = Object.values(tiendasMap).sort((a, b) => b.puntos - a.puntos);
    return { personas, tiendas, ganador: personas[0] || null };
  }

  function shortName(n) {
    const parts = String(n || "").trim().split(/\s+/);
    return parts.length > 1 ? parts[0] + " " + parts[parts.length - 1][0] + "." : parts[0] || "—";
  }

  // ---------- Datos de ejemplo (solo modo demo, sin ENDPOINT) ----------
  function demoEvents() {
    const nombres = ["Ana López", "Carlos Díaz", "Lucía Fernández", "Martín Gómez", "Sofía Ruiz", "Diego Torres", "Valentina Sosa", "Julián Herrera", "Camila Romero", "Tomás Acosta", "Micaela Benítez", "Facundo Ríos", "Agustina Medina", "Nicolás Castro", "Florencia Vega", "Matías Molina", "Rocío Ortiz", "Gonzalo Paz"];
    const tiendas = (window.FARMA_CONFIG && window.FARMA_CONFIG.TIENDAS) || ["Tienda 1", "Tienda 2"];
    const roles = (window.FARMA_CONFIG && window.FARMA_CONFIG.ROLES) || ["Otro"];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out = [];
    const now = Date.now();
    const thisWeek = weekStart().getTime();
    nombres.forEach((nombre, i) => {
      const id = "demo" + i;
      const tienda = tiendas[i % tiendas.length];
      const rol = roles[i % roles.length];
      const actividad = 0.35 + rnd() * 0.65;
      for (let w = 0; w < 5; w++) {
        const ws = thisWeek - w * 7 * 864e5;
        if (rnd() > actividad) continue;
        const visitas = 1 + Math.floor(rnd() * 5 * actividad);
        for (let v = 0; v < visitas; v++) {
          let t = ws + Math.floor(rnd() * 7 * 864e5);
          if (t > now) t = ws + Math.floor(rnd() * Math.max(1, now - ws));
          const base = { id, nombre, tienda, rol, origen: rnd() > 0.3 ? "qr" : "directo" };
          out.push(Object.assign({}, base, { fecha: new Date(t).toISOString(), evento: "ingreso", mision: "", puntaje: "" }));
          ["m1", "m2", "m3", "m4", "m5"].forEach((m, k) => {
            if (rnd() < 0.75 - k * 0.08) {
              const pts = Math.min(100, Math.round(40 + rnd() * 60 * (0.6 + actividad * 0.4)));
              out.push(Object.assign({}, base, { fecha: new Date(t + (k + 1) * 120000).toISOString(), evento: "mision_fin", mision: m, puntaje: pts }));
            }
          });
          if (rnd() < 0.3 * actividad) {
            const f = new Date(t + 900000).toISOString();
            out.push(Object.assign({}, base, { fecha: f, evento: "foto", mision: rnd() > 0.5 ? "conductas" : "pilares", puntaje: "" }));
            out.push(Object.assign({}, base, { fecha: f, evento: "mision_fin", mision: "ch", puntaje: 50 }));
          }
        }
      }
    });
    return out.filter((e) => new Date(e.fecha).getTime() <= now);
  }

  // Trae los eventos: de la planilla si hay ENDPOINT, si no, ejemplo + este dispositivo.
  async function fetchEvents(opts) {
    const ep = window.FARMA_CONFIG && window.FARMA_CONFIG.ENDPOINT;
    if (!ep) return { modo: "demo", eventos: demoEvents().concat(localEvents()) };
    const url = new URL(ep);
    url.searchParams.set("accion", (opts && opts.accion) || "semana");
    if (opts && opts.clave) url.searchParams.set("clave", opts.clave);
    const r = await fetch(url.toString());
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return { modo: "real", eventos: j.eventos || [] };
  }

  window.FarmaTrack = { getUser, setUser, track, localEvents, KEY_EVENTS, weekStart, weekEnd, weekLabel, weeklyRanking, shortName, demoEvents, fetchEvents };
})();
