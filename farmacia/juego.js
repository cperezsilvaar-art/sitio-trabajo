(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const CFG = window.FARMA_CONFIG;
  const T = window.FarmaTrack;
  const KEY_PROG = "ftd_progreso";

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const starsFor = (p) => (p >= 90 ? 3 : p >= 60 ? 2 : 1);
  const starStr = (n) => "★".repeat(n) + "☆".repeat(3 - n);

  // ====================== CONTENIDO (fiel a la infografía) ======================
  const CONDUCTAS = [
    { n: 1, t: "Soy cercano con el cliente", c: "var(--c1)", b: "Sonrío y saludo · hago contacto visual · soy amable y educado · me despido y agradezco su visita." },
    { n: 2, t: "Actúo con agilidad", c: "var(--c2)", b: "Lo acompaño a buscar sus productos · le ofrezco cesta o carrito · cero colas: reacciono de inmediato · pauso lo que hago para atenderlo." },
    { n: 3, t: "Brindo soluciones", c: "var(--c3)", b: "Pregunto y escucho activamente · soluciono, sin excusas · lo mantengo informado si hay demora · si no hay producto, ofrezco un sustituto." },
    { n: 4, t: "Personalizo el trato", c: "var(--c4)", b: "Identifico su perfil · lo llamo por su nombre · lo asesoro en su compra · le cuento las ofertas que le interesan." },
    { n: 5, t: "Deleite al cliente", c: "var(--c5)", b: "Hago todo para obtener un “gracias” · creo experiencias inolvidables · busco formas simples y efectivas · uso todos los recursos para sorprender." }
  ];
  const M1_PREG = [
    { q: "Entra una señora a la farmacia. Levantás la vista, la mirás a los ojos y le decís “¡Buen día!” con una sonrisa.", a: 1 },
    { q: "Un cliente termina su compra y, antes de que se vaya, le agradecés por venir y lo saludás.", a: 1 },
    { q: "Un señor da vueltas buscando un protector solar. Dejás de acomodar y lo acompañás hasta la góndola.", a: 2 },
    { q: "Ves que se están juntando 3 personas en caja. Sin que nadie te lo pida, abrís otra caja.", a: 2 },
    { q: "Una clienta viene con las manos llenas de productos. Le acercás una cesta.", a: 2 },
    { q: "El medicamento que pide no está. Le ofrecés un sustituto equivalente.", a: 3 },
    { q: "Un cliente tiene un problema con un cambio. Lo escuchás, preguntás y lo resolvés sin poner excusas.", a: 3 },
    { q: "El sistema está lento. Le avisás al cliente que hay demora y lo mantenés informado.", a: 3 },
    { q: "Un cliente frecuente entra. Lo llamás por su nombre y le contás que su crema favorita está en oferta.", a: 4 },
    { q: "Por su perfil, notás que la clienta busca rutina de cuidado facial y la asesorás en su compra.", a: 4 },
    { q: "Es el cumpleaños de una clienta habitual y le preparás un detalle con una muestra. Te dice “¡gracias!” emocionada.", a: 5 },
    { q: "Usás todos los recursos que tenés para sorprender al cliente con una solución que no esperaba.", a: 5 }
  ];

  const M2_CARTAS = [
    { area: "🏬 Exterior de tienda", q: "La fachada está pintada y el aviso luminoso funciona perfecto.", ok: true, r: "Fachada, pintura y avisos en buen estado." },
    { area: "🏬 Exterior de tienda", q: "Los vidrios de la entrada tienen marcas de manos y el estacionamiento tiene basura.", ok: false, r: "Vidrios, jardines y estacionamiento limpios." },
    { area: "🏬 Exterior de tienda", q: "La cartelería externa todavía muestra la promo del mes pasado.", ok: false, r: "Cartelería externa visible y actualizada." },
    { area: "🚪 Entrada de tienda", q: "Los carros y cestas están limpios y ordenados junto a la puerta.", ok: true, r: "Carros y cestas limpios y ordenados." },
    { area: "🚪 Entrada de tienda", q: "Pusieron cajas de mercadería delante del tótem y no se puede pasar bien.", ok: false, r: "Acceso despejado; tótem operativo." },
    { area: "🚪 Entrada de tienda", q: "Está lloviendo y el piso de la entrada está mojado y resbaloso.", ok: false, r: "Puertas operativas, piso limpio y seco." },
    { area: "🧾 Cajas · SCO · Oficina AC", q: "La caja 2 no tiene bolsas ni rollo de papel para el ticket.", ok: false, r: "Insumos para operar siempre disponibles." },
    { area: "🧾 Cajas · SCO · Oficina AC", q: "El mostrador está ordenado, con planograma y precios correctos.", ok: true, r: "Mostrador ordenado, con planograma y precio." },
    { area: "🧾 Cajas · SCO · Oficina AC", q: "Uno de los autopagos (SCO) está fuera de servicio desde ayer.", ok: false, r: "Cajas y autopago limpias y 100% operativas." },
    { area: "🚻 Baños de clientes", q: "Espejo, lavamanos y piso limpios; jabón y papel abastecidos.", ok: true, r: "Espejo, lavamanos y piso limpios · suministros siempre abastecidos." },
    { area: "🚻 Baños de clientes", q: "El baño para personas con discapacidad se usa para guardar cajas.", ok: false, r: "Baño para discapacitados en buen estado." },
    { area: "🛒 Piso de ventas", q: "A media tarde hay cajas de reposición en el medio del pasillo.", ok: false, r: "Pasillos limpios y despejados." },
    { area: "🛒 Piso de ventas", q: "Las góndolas están limpias, frenteadas y surtidas.", ok: true, r: "Góndolas limpias, frenteadas y surtidas." },
    { area: "📦 Depósito (DQQ)", q: "Se reciben dos proveedores al mismo tiempo para ganar tiempo.", ok: false, r: "Recepción ordenada: un proveedor a la vez." },
    { area: "📦 Depósito (DQQ)", q: "Los racks están identificados por categoría.", ok: true, r: "Racks por categoría e identificados." },
    { area: "📦 Depósito (DQQ)", q: "Hay unidades sueltas apoyadas arriba de los racks.", ok: false, r: "Cero cajas con producto; cero unidades sueltas." },
    { area: "🖥️ Oficina de gerencia", q: "En la oficina hay una caja con productos de venta “para después”.", ok: false, r: "Cero productos de venta en la oficina." },
    { area: "🖥️ Oficina de gerencia", q: "Las cámaras graban y la caja fuerte está anclada.", ok: true, r: "Cámaras grabando; caja fuerte anclada." },
    { area: "☕ Áreas internas", q: "En un locker sin nombre hay un perfume sin factura.", ok: false, r: "Lockers identificados; sin productos sin factura." },
    { area: "☕ Áreas internas", q: "El comedor y la sala de descanso están limpios.", ok: true, r: "Comedor y sala de descanso limpios." }
  ];

  const M3_CATS = [
    { cat: "Cuidado capilar", p: ["🧴"], intruso: "🍼" },
    { cat: "Higiene bucal", p: ["🪥"], intruso: "🧦" },
    { cat: "Vitaminas y suplementos", p: ["💊"], intruso: "🧻" }
  ];
  const M3_ERRORES = {
    hueco: { t: "¡Un “0” en la góndola!", r: "Surtido completo · cero “0”. Validación de ceros: reponer, pedir o corregir el stock." },
    sinprecio: { t: "Producto sin precio", r: "Etiquetado perfecto: un precio correcto y visible para cada producto, sin excepción." },
    frenteo: { t: "Producto mal frenteado", r: "Frenteo: el producto al frente, derecho y visible. El cliente ve lo que compra." },
    intruso: { t: "Fuera de planograma", r: "Lay out y planograma 100% implementados: cada categoría en su lugar." },
    vencido: { t: "Oferta vencida", r: "Ofertas de la semana activas desde el primer día: precio en sistema, en góndola y comunicado. Habladores actualizados." }
  };

  const PILARES = [
    { k: "sobrevuelo", ic: "🔍", t: "Sobrevuelo diario", d: "Recorrido completo de la tienda al abrir: piso, góndolas, cajas, depósito y baños.", q: "Son las 8:00 y abrís la tienda. Antes que nada, recorrés piso, góndolas, cajas, depósito y baños." },
    { k: "conteos", ic: "📋", t: "Validación de conteos del día anterior", d: "Revisar los ajustes de ayer: recontar los más grandes antes de dar por bueno el conteo.", q: "Ayer el conteo dio un ajuste de -40 unidades en un producto. Antes de darlo por bueno, lo volvés a contar." },
    { k: "ceros", ic: "0️⃣", t: "Validación de ceros", d: "Ningún “0” en planograma sin gestión: reponer, pedir o corregir el stock.", q: "El sistema marca stock 0 en un producto del planograma. Revisás: ¿hay que reponer, pedir o corregir?" },
    { k: "checklist", ic: "✅", t: "Check list de planogramas", d: "Planograma correcto, frenteo, precio y surtido: registrar el checklist en el sistema.", q: "Llegó la nueva versión del planograma de CATMAN. Verificás frenteo, precio y surtido y lo registrás en el sistema." },
    { k: "adt", ic: "👥", t: "ADT · Asignación de tareas", d: "Cada colaborador sabe qué hacer, dónde y para cuándo; el gerente da seguimiento.", q: "Nadie sabe quién repone dermo hoy. Le asignás a cada colaborador qué hacer, dónde y para cuándo, y das seguimiento." }
  ];

  const MISIONES = [
    { id: "m1", n: 1, t: "5 conductas de servicio", s: "¿Qué conducta es? 8 situaciones reales.", c: "var(--m1)" },
    { id: "m2", n: 2, t: "Estándar operacional", s: "¿Está listo para el cliente? Deslizá y decidí.", c: "var(--m2)" },
    { id: "m3", n: 3, t: "Estándar comercial", s: "La góndola perfecta: encontrá los 5 errores.", c: "var(--m3)" },
    { id: "m4", n: 4, t: "5 pilares de la operación", s: "Levantá la tienda pilar por pilar.", c: "var(--m4)" }
  ];

  // ====================== ESTADO ======================
  const getProg = () => { try { return JSON.parse(localStorage.getItem(KEY_PROG)) || {}; } catch { return {}; } };
  const saveProg = (p) => localStorage.setItem(KEY_PROG, JSON.stringify(p));

  function show(id) {
    $$(".screen").forEach((s) => (s.hidden = s.id !== id));
    window.scrollTo(0, 0);
  }

  let toastTimer;
  function toast(msg, ms) {
    const t = $("#toast");
    t.innerHTML = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), ms || 2600);
  }

  function modal({ icon, title, body, actions }) {
    $("#modal-icon").textContent = icon || "";
    $("#modal-title").textContent = title || "";
    $("#modal-body").innerHTML = body || "";
    const box = $("#modal-actions");
    box.innerHTML = "";
    (actions || []).forEach((a) => {
      const b = document.createElement("button");
      b.className = "btn " + (a.cls || "primary");
      b.textContent = a.label;
      b.onclick = () => { $("#modal").hidden = true; a.fn && a.fn(); };
      box.appendChild(b);
    });
    $("#modal").hidden = false;
  }

  // ====================== REGISTRO ======================
  function initRegistro() {
    $("#lista-tiendas").innerHTML = CFG.TIENDAS.map((t) => `<option value="${esc(t)}">`).join("");
    $("#r-rol").innerHTML = `<option value="" disabled selected>Elegí tu puesto</option>` + CFG.ROLES.map((r) => `<option>${esc(r)}</option>`).join("");
    const qs = new URLSearchParams(location.search);
    if (qs.get("t")) $("#r-tienda").value = qs.get("t");
    $("#f-registro").onsubmit = (e) => {
      e.preventDefault();
      const u = T.setUser({
        nombre: $("#r-nombre").value.trim(),
        tienda: $("#r-tienda").value.trim(),
        rol: $("#r-rol").value,
        origen: qs.get("t") || qs.get("qr") != null ? "qr" : "directo"
      });
      T.track("registro");
      T.track("ingreso");
      goMapa();
    };
  }

  // ====================== MAPA ======================
  function goMapa() {
    const u = T.getUser();
    const prog = getProg();
    $("#u-nombre").textContent = u.nombre.split(" ")[0];
    $("#u-tienda").textContent = "📍 " + u.tienda + " · " + u.rol;
    const total = MISIONES.reduce((a, m) => a + (prog[m.id] ? prog[m.id].best : 0), 0);
    const hechas = MISIONES.filter((m) => prog[m.id]).length;
    $("#u-puntos").textContent = total;
    $("#prog-bar").style.width = (hechas / 4) * 100 + "%";
    $("#prog-text").textContent = hechas === 4 ? "¡Completaste todas las misiones! Podés rejugar para mejorar tu puntaje de la semana." : `${hechas} de 4 misiones completadas`;

    $("#missions").innerHTML = MISIONES.map((m) => {
      const p = prog[m.id];
      return `<button class="mission" style="background:${m.c}" data-go="${m.id}">
        <span class="num">${m.n}</span>
        <span><h3>${m.t}</h3><p>${m.s}</p></span>
        <span class="stars">${p ? starStr(p.stars) : "▶"}</span>
        ${p ? `<span class="done">${p.best} pts</span>` : ""}
      </button>`;
    }).join("");
    $$("[data-go]").forEach((b) => (b.onclick = () => startMission(b.dataset.go)));

    $$("#equation span").forEach((s) => s.classList.toggle("on", !!prog[s.dataset.m]));
    $("#eq-result").classList.toggle("on", hechas === 4);
    $("#eq-result").onclick = hechas === 4 ? goFinal : null;
    $("#eq-result").style.cursor = hechas === 4 ? "pointer" : "default";

    show("s-mapa");
    renderSemana();
  }

  // ---------- Ganador de la semana ----------
  let rkTab = "personas", rkData = null, rkModo = "demo";
  async function renderSemana() {
    const fin = T.weekEnd();
    const ms = fin - Date.now();
    const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5);
    $("#countdown").textContent = `cierra en ${d}d ${h}h`;
    try {
      const r = await T.fetchEvents({ accion: "semana" });
      rkModo = r.modo;
      rkData = T.weeklyRanking(r.eventos, T.weekStart());
    } catch (e) {
      rkData = T.weeklyRanking(T.localEvents(), T.weekStart());
      rkModo = "sin conexión";
    }
    drawRanking();
  }
  function drawRanking() {
    if (!rkData) return;
    const me = T.getUser();
    const g = rkData.ganador;
    $("#leader").innerHTML = g
      ? `<span class="crown">👑</span><span><small>Va ganando la semana</small><b>${esc(T.shortName(g.nombre))}</b><small>${esc(g.tienda)} · ${g.puntos} pts</small></span>`
      : `<span class="crown">👑</span><span><b>¡Nadie jugó todavía!</b><small>Sé el primero de la semana.</small></span>`;
    const list = rkTab === "personas" ? rkData.personas.slice(0, 8) : rkData.tiendas.slice(0, 8);
    $("#ranking").innerHTML = list.map((x) =>
      rkTab === "personas"
        ? `<li class="${x.id === me.id ? "me" : ""}"><span>${esc(T.shortName(x.nombre))}${x.id === me.id ? " (vos)" : ""}<br><small>${esc(x.tienda)}</small></span><span class="rk-pts">${x.puntos}</span></li>`
        : `<li class="${x.tienda === me.tienda ? "me" : ""}"><span>${esc(x.tienda)}<br><small>${x.personas} jugador${x.personas === 1 ? "" : "es"}</small></span><span class="rk-pts">${x.puntos}</span></li>`
    ).join("") || `<li>Sin partidas esta semana</li>`;
    const pos = rkData.personas.findIndex((p) => p.id === me.id);
    let note = `Semana del ${T.weekLabel(T.weekStart())}. Tu puntaje semanal = la suma de tu mejor resultado en cada misión (máx. 400). Empate: gana quien llegó primero.`;
    if (pos >= 0) note = `Estás en el puesto #${pos + 1}. ` + note;
    if (rkModo === "demo") note += " · Modo demo: incluye jugadores de ejemplo.";
    $("#ranking-note").textContent = note;
  }
  $$("[data-rk]").forEach((b) => (b.onclick = () => { rkTab = b.dataset.rk; $$("[data-rk]").forEach((x) => x.classList.toggle("on", x === b)); drawRanking(); }));

  // ====================== MISIONES: común ======================
  function startMission(id) {
    T.track("mision_inicio", { mision: id });
    ({ m1: startM1, m2: startM2, m3: startM3, m4: startM4 })[id]();
  }

  function finishMission(id, pts, extraBody) {
    pts = Math.max(0, Math.min(100, Math.round(pts)));
    const prog = getProg();
    const prev = prog[id];
    const stars = starsFor(pts);
    const record = !prev || pts > prev.best;
    prog[id] = { best: Math.max(pts, prev ? prev.best : 0), stars: Math.max(stars, prev ? prev.stars : 0), plays: (prev ? prev.plays : 0) + 1 };
    saveProg(prog);
    T.track("mision_fin", { mision: id, puntaje: pts });
    const all = MISIONES.every((m) => prog[m.id]);
    if (all && !prev && MISIONES.filter((m) => getProg()[m.id]).length === 4) T.track("completo");
    const m = MISIONES.find((x) => x.id === id);
    modal({
      icon: stars === 3 ? "🏆" : stars === 2 ? "🎉" : "💪",
      title: `${m.t}: ${pts} pts`,
      body: `<div class="big-stars">${starStr(stars)}</div>${record && prev ? "<p><b>¡Nuevo récord personal!</b></p>" : ""}${extraBody || ""}`,
      actions: [
        { label: "Reintentar", cls: "ghost", fn: () => startMission(id) },
        { label: all ? "Ver mi logro ⭐" : "Siguiente misión →", fn: () => (all ? goFinal() : goMapa()) }
      ]
    });
  }

  function steps(el, n, cur, res) {
    $(el).innerHTML = Array.from({ length: n }, (_, i) => `<span class="${res[i] === true ? "ok" : res[i] === false ? "bad" : i === cur ? "cur" : ""}"></span>`).join("");
  }

  $$("[data-back]").forEach((b) => (b.onclick = () => { stopAll(); goMapa(); }));
  let timers = [];
  function stopAll() { timers.forEach((t) => { clearInterval(t); clearTimeout(t); cancelAnimationFrame(t); }); timers = []; }

  // ====================== M1: CONDUCTAS ======================
  function startM1() {
    stopAll();
    const qs = shuffle(M1_PREG).slice(0, 8);
    let i = 0, pts = 0; const res = [];
    $("#m1-opts").innerHTML = CONDUCTAS.map((c) => `<button class="conducta" style="background:${c.c}" data-c="${c.n}"><span class="n">${c.n}</span><span>${c.t}</span></button>`).join("");
    const render = () => {
      steps("#m1-steps", qs.length, i, res);
      $("#m1-n").textContent = `${i + 1} de ${qs.length}`;
      $("#m1-q").textContent = qs[i].q;
      $("#m1-pts").textContent = pts;
      $$("#m1-opts .conducta").forEach((b) => b.classList.remove("dim", "right", "wrong"));
      locked = false;
    };
    let locked = false;
    $$("#m1-opts .conducta").forEach((b) => (b.onclick = () => {
      if (locked) return; locked = true;
      const pick = +b.dataset.c, ok = pick === qs[i].a;
      const c = CONDUCTAS[qs[i].a - 1];
      res[i] = ok; if (ok) pts += 12.5;
      $$("#m1-opts .conducta").forEach((x) => { if (+x.dataset.c === qs[i].a) x.classList.add("right"); else x.classList.add("dim"); });
      if (!ok) b.classList.add("wrong");
      $("#m1-pts").textContent = Math.round(pts);
      steps("#m1-steps", qs.length, -1, res);
      modal({
        icon: ok ? "✅" : "🤔",
        title: ok ? "¡Exacto!" : "Casi…",
        body: `<p>Es la conducta <b>${c.n}: ${c.t}</b></p><div class="rule">${c.b}</div>`,
        actions: [{ label: i + 1 < qs.length ? "Siguiente" : "Ver resultado", fn: () => { i++; if (i < qs.length) render(); else finishMission("m1", pts, `<p>Acertaste <b>${res.filter(Boolean).length} de ${qs.length}</b> situaciones.</p><div class="rule">En Farmatodo estamos para servir.</div>`); } }]
      });
    }));
    render();
    show("s-m1");
  }

  // ====================== M2: SWIPE OPERACIONAL ======================
  function startM2() {
    stopAll();
    const cards = shuffle(M2_CARTAS).slice(0, 10);
    const LIM = 9000;
    let i = 0, pts = 0, t0 = 0, locked = false; const res = [];
    const card = $("#m2-card");
    const render = () => {
      steps("#m2-steps", cards.length, i, res);
      $("#m2-area").textContent = cards[i].area;
      $("#m2-q").textContent = cards[i].q;
      $("#m2-pts").textContent = Math.round(pts);
      card.style.transform = ""; card.querySelectorAll(".stamp").forEach((s) => (s.style.opacity = 0));
      locked = false; t0 = performance.now();
      tick();
    };
    const tick = () => {
      const el = performance.now() - t0;
      $("#m2-timer").style.width = Math.max(0, 100 - (el / LIM) * 100) + "%";
      if (el >= LIM) return answer(null);
      if (!locked) timers.push(requestAnimationFrame(tick));
    };
    const answer = (val) => {
      if (locked) return; locked = true; stopAll();
      const c = cards[i];
      const ok = val === c.ok;
      const el = performance.now() - t0;
      let gained = 0;
      if (ok) gained = 7 + Math.max(0, 3 * (1 - el / LIM));
      pts += gained; res[i] = ok;
      if (val !== null) card.style.transform = `translateX(${val ? 420 : -420}px) rotate(${val ? 25 : -25}deg)`;
      steps("#m2-steps", cards.length, -1, res);
      setTimeout(() => modal({
        icon: val === null ? "⏰" : ok ? "✅" : "❌",
        title: val === null ? "¡Se acabó el tiempo!" : ok ? `¡Bien! +${Math.round(gained)}` : "No era así",
        body: `<p>${c.ok ? "Esto <b>está listo</b> para el cliente." : "Esto <b>no está listo</b> para el cliente."}</p><div class="rule"><b>${c.area}</b><br>${c.r}</div>`,
        actions: [{ label: i + 1 < cards.length ? "Siguiente" : "Ver resultado", fn: () => { i++; if (i < cards.length) render(); else finishMission("m2", pts, `<p>Acertaste <b>${res.filter(Boolean).length} de ${cards.length}</b>.</p><div class="rule"><b>Regla de oro:</b> si no está limpio, ordenado y en buen estado, no está listo para el cliente.</div>`); } }]
      }), val === null ? 0 : 280);
    };
    $("#m2-ok").onclick = () => answer(true);
    $("#m2-no").onclick = () => answer(false);
    // Arrastre
    let sx = null;
    card.onpointerdown = (e) => { if (locked) return; sx = e.clientX; card.classList.add("dragging"); card.setPointerCapture(e.pointerId); };
    card.onpointermove = (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      card.querySelector(".stamp.ok").style.opacity = Math.max(0, dx / 100);
      card.querySelector(".stamp.no").style.opacity = Math.max(0, -dx / 100);
    };
    card.onpointerup = card.onpointercancel = (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null; card.classList.remove("dragging");
      if (Math.abs(dx) > 90) answer(dx > 0);
      else { card.style.transform = ""; card.querySelectorAll(".stamp").forEach((s) => (s.style.opacity = 0)); }
    };
    show("s-m2");
    render();
  }

  // ====================== M3: GÓNDOLA PERFECTA ======================
  function startM3() {
    stopAll();
    const precios = ["$ 4.990", "$ 8.750", "$ 12.300", "$ 6.400", "$ 3.150", "$ 9.990", "$ 5.200", "$ 7.480"];
    const ROWS = 3, COLS = 5;
    const tipos = shuffle(Object.keys(M3_ERRORES));
    const posiciones = shuffle(Array.from({ length: ROWS * COLS }, (_, k) => k)).slice(0, tipos.length);
    const errAt = {}; posiciones.forEach((p, k) => (errAt[p] = tipos[k]));
    const hoy = T.weekStart();
    const vieja = new Date(hoy.getTime() - 14 * 864e5).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
    let found = 0, lives = 3, time = 60, pts = 0, ended = false, pistas = 0;

    let html = `<div class="cartel">OFERTAS DE LA SEMANA<small>Semana del ${T.weekLabel(hoy)}</small></div>`;
    M3_CATS.forEach((cat, r) => {
      html += `<div class="shelf"><p class="cat">${cat.cat}</p><div class="row">`;
      for (let c = 0; c < COLS; c++) {
        const k = r * COLS + c, e = errAt[k];
        const prod = e === "intruso" ? cat.intruso : cat.p[0];
        let tag = precios[(k * 3) % precios.length];
        if (e === "vencido") tag = `2x1 hasta ${vieja}`;
        else if (k % 7 === 3) tag = "2x1 " + tag;
        html += `<div class="slot ${e ? "err-" + e : ""}" data-k="${k}"><div class="prod">${prod}</div><div class="tag">${tag}</div></div>`;
      }
      html += `</div></div>`;
    });
    $("#m3-gondola").innerHTML = html;
    const upd = () => {
      $("#m3-found").textContent = found; $("#m3-time").textContent = time;
      $("#m3-lives").textContent = "❤️".repeat(lives) + "🤍".repeat(3 - lives);
      $("#m3-pts").textContent = Math.max(0, Math.round(pts));
    };
    const end = (why) => {
      if (ended) return; ended = true; stopAll();
      if (found === 5) pts += Math.min(10, time / 3);
      $$("#m3-gondola .slot").forEach((s) => { const e = errAt[s.dataset.k]; if (e && !s.classList.contains("found")) s.classList.add("reveal"); });
      setTimeout(() => finishMission("m3", pts, `<p>${why}</p><p>Encontraste <b>${found} de 5</b> errores.</p><div class="rule"><b>La góndola perfecta:</b> frenteo · surtido completo · cero “0” · precio correcto en cada producto.</div>`), 900);
    };
    $$("#m3-gondola .slot").forEach((s) => (s.onclick = () => {
      if (ended || s.classList.contains("found")) return;
      const e = errAt[s.dataset.k];
      if (e) {
        s.classList.add("found"); found++; pts += 18;
        toast(`<b>✓ ${M3_ERRORES[e].t}</b><br>${M3_ERRORES[e].r}`, 3200);
        upd();
        if (found === 5) end("¡Góndola perfecta! 🎯");
      } else {
        s.classList.remove("miss"); void s.offsetWidth; s.classList.add("miss");
        lives--; pts -= 4; upd();
        toast("Ese producto está OK 👌");
        if (lives <= 0) end("Te quedaste sin vidas.");
      }
    }));
    $("#m3-pista").onclick = () => {
      if (ended) return;
      const k = Object.keys(errAt).find((k) => !$(`#m3-gondola .slot[data-k="${k}"]`).classList.contains("found"));
      if (!k) return;
      pistas++; pts -= 5; upd();
      const s = $(`#m3-gondola .slot[data-k="${k}"]`);
      s.classList.remove("hint"); void s.offsetWidth; s.classList.add("hint");
      toast("💡 Mirá la zona que titila");
    };
    timers.push(setInterval(() => { time--; upd(); if (time <= 0) end("¡Se acabó el tiempo!"); }, 1000));
    upd();
    show("s-m3");
  }

  // ====================== M4: 5 PILARES ======================
  function startM4() {
    stopAll();
    const orden = PILARES.slice();
    const qs = shuffle(PILARES);
    let i = 0, pts = 0, intentos = 0; const ok = {};
    $("#m4-cols").innerHTML = orden.map((p) => `<div class="col" data-k="${p.k}"><div class="fill"><span class="ic">${p.ic}</span>${p.t.split(" ")[0]}</div></div>`).join("");
    $("#m4-opts").innerHTML = shuffle(PILARES).map((p) => `<button class="pilar" data-k="${p.k}"><span class="ic">${p.ic}</span>${p.t}</button>`).join("");
    $("#m4-temple").classList.remove("fallen");
    const render = () => {
      $("#m4-n").textContent = `${i + 1} de 5`;
      $("#m4-q").textContent = qs[i].q;
      $("#m4-pts").textContent = pts;
      intentos = 0;
    };
    $$("#m4-opts .pilar").forEach((b) => (b.onclick = () => {
      const cur = qs[i];
      if (b.dataset.k === cur.k) {
        const g = intentos === 0 ? 20 : intentos === 1 ? 10 : 4;
        pts += g; ok[cur.k] = true;
        b.classList.add("used");
        $(`#m4-cols .col[data-k="${cur.k}"]`).classList.add("up");
        $("#m4-pts").textContent = pts;
        modal({
          icon: cur.ic, title: `${cur.t} · +${g}`,
          body: `<p class="muted small">DIARIO</p><div class="rule">${cur.d}</div>`,
          actions: [{ label: i + 1 < 5 ? "Siguiente pilar" : "Ver resultado", fn: () => { i++; if (i < 5) render(); else finishMission("m4", pts, `<div class="rule"><b>Todos los días, sin excepción.</b> Si un pilar falla, se cae la tienda: inventario, servicio y venta.</div>`); } }]
        });
      } else {
        intentos++;
        b.classList.remove("wrong"); void b.offsetWidth; b.classList.add("wrong");
        const t = $("#m4-temple"); t.classList.remove("shake"); void t.offsetWidth; t.classList.add("shake");
        toast("¡Cuidado! Si un pilar falla, se cae la tienda 🏚️");
      }
    }));
    render();
    show("s-m4");
  }

  // ====================== FINAL ======================
  function goFinal() {
    const u = T.getUser(), prog = getProg();
    const total = MISIONES.reduce((a, m) => a + (prog[m.id] ? prog[m.id].best : 0), 0);
    $("#c-nombre").textContent = u.nombre;
    $("#c-tienda").textContent = u.tienda + " · " + u.rol;
    $("#c-pts").textContent = total;
    $("#c-stars").textContent = MISIONES.map((m) => starStr(prog[m.id] ? prog[m.id].stars : 0)).join("  ");
    show("s-final");
    confetti();
  }
  $("#btn-volver").onclick = goMapa;
  $("#btn-share").onclick = async () => {
    const u = T.getUser(), prog = getProg();
    const total = MISIONES.reduce((a, m) => a + (prog[m.id] ? prog[m.id].best : 0), 0);
    const text = `¡Completé "La farmacia que queremos" con ${total}/400 puntos! 🏆 ${u.tienda}`;
    T.track("compartir");
    if (navigator.share) { try { await navigator.share({ text, url: CFG.URL_PUBLICA }); } catch {} }
    else { navigator.clipboard && navigator.clipboard.writeText(text + " " + CFG.URL_PUBLICA); toast("Copiado para compartir 📋"); }
  };

  function confetti() {
    const cv = $("#confetti"), ctx = cv.getContext("2d");
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ["#FFC72C", "#3b8fd9", "#d1477a", "#0f8a83", "#4b4fa6", "#fff"];
    const ps = Array.from({ length: 160 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height, r: 4 + Math.random() * 6, c: cols[(Math.random() * cols.length) | 0], vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2, a: Math.random() * 6 }));
    let n = 0;
    const draw = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach((p) => { p.y += p.vy; p.x += p.vx; p.a += 0.1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); });
      if (++n < 260) requestAnimationFrame(draw); else ctx.clearRect(0, 0, cv.width, cv.height);
    };
    draw();
  }

  // ====================== ARRANQUE ======================
  $("#btn-cambiar").onclick = () => {
    if (!confirm("¿Cambiar de usuario? Tu progreso en este teléfono se reinicia.")) return;
    localStorage.removeItem("ftd_usuario"); localStorage.removeItem(KEY_PROG);
    location.reload();
  };

  initRegistro();
  if (T.getUser()) { T.track("ingreso"); goMapa(); }
  else show("s-registro");
})();
