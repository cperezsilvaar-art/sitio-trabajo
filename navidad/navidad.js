(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const CFG = window.NAV_CONFIG;
  const ANIO = CFG.ANIO_NUEVO;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let toastT;
  const toast = (m, ms) => { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms || 2800); };

  $("#anio").textContent = ANIO;
  $("#lista-tiendas").innerHTML = CFG.TIENDAS.map((t) => `<option value="${esc(t)}">`).join("");

  // Link recibido por WhatsApp. Dos formatos:
  //  - con planilla:  #m=ID.CODIGO  (el mensaje está guardado en la planilla)
  //  - sin planilla:  #c=CARTA      (el mensaje viaja completo dentro del link)
  const b64 = (t) => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64 = (t) => decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/"))));
  const empacar = (m) => b64(JSON.stringify([m.id, m.arbol, m.nombre, m.tienda, m.para, m.texto, m.color, m.fecha]));
  const desempacar = (t) => {
    try {
      const a = JSON.parse(unb64(t)), c = (v, n) => String(v == null ? "" : v).slice(0, n);
      return { id: c(a[0], 20), arbol: c(a[1], 10), nombre: c(a[2], 40), tienda: c(a[3], 30), para: c(a[4], 40), texto: c(a[5], 220), color: c(a[6], 10), fecha: c(a[7], 30) };
    } catch (e) { return null; }
  };
  const hm = location.hash.match(/^#m=([\w-]+)(?:\.([\w-]+))?/), hc = location.hash.match(/^#c=([\w-]+)/);
  const linkM = hm ? { id: hm[1], token: hm[2] || "" } : hc ? { carta: hc[1] } : null;
  let pendiente = linkM;
  const linkMensaje = (m) => location.origin + location.pathname + (CFG.ENDPOINT ? "#m=" + m.id + "." + m.token : "#c=" + empacar(m));

  // ---------------- Pestañas ----------------
  function setTab(t) {
    $$(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    $("#v-marcos").hidden = t !== "marcos";
    $("#v-arbol").hidden = t !== "arbol";
    if (t === "marcos") resetFoto(); else { stopCam(); loadMsgs(); }
    history.replaceState(null, "", t === "arbol" ? "#arbol" : "#marcos");
  }
  $$(".tab").forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));

  // ---------------- Nieve ----------------
  (function snow() {
    const cv = $("#snow"), x = cv.getContext("2d");
    let fl = [];
    const size = () => { cv.width = innerWidth; cv.height = innerHeight; fl = Array.from({ length: Math.min(90, innerWidth / 6) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * 2.5, s: 0.3 + Math.random() * 0.9, d: Math.random() * 6 })); };
    size(); addEventListener("resize", size);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    (function loop() {
      x.clearRect(0, 0, cv.width, cv.height);
      x.fillStyle = "rgba(255,255,255,.75)";
      fl.forEach((f) => { f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4; if (f.y > cv.height) { f.y = -5; f.x = Math.random() * cv.width; } x.beginPath(); x.arc(f.x, f.y, f.r, 0, 7); x.fill(); });
      requestAnimationFrame(loop);
    })();
  })();

  // =====================================================================
  //                              MARCOS
  // =====================================================================
  const W = 1080, H = 1350;
  const C = { navy: "#0f2756", navy2: "#1b3a75", gold: "#d8b25e", gold2: "#f3d58b", red: "#e23b3b", red2: "#b9202a", green: "#1f6b45", green2: "#2f8a5a", cream: "#fbf6ea" };
  const SERIF = "Georgia, 'DejaVu Serif', 'Times New Roman', serif";
  const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function rr(x, a, b, w, h, r) { r = Math.min(r || 0, w / 2, h / 2); x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function text(x, t, cx, y, font, color, maxW) {
    x.textAlign = "center"; x.fillStyle = color;
    let size = +font.match(/(\d+)px/)[1];
    x.font = font;
    while (maxW && x.measureText(t).width > maxW && size > 14) { size -= 2; x.font = font.replace(/\d+px/, size + "px"); }
    x.fillText(t, cx, y);
  }
  function wrap(x, t, cx, y, maxW, lh, font, color) {
    x.font = font; x.fillStyle = color; x.textAlign = "center";
    const words = t.split(" "); let line = ""; const lines = [];
    words.forEach((w) => { const s = line ? line + " " + w : w; if (x.measureText(s).width > maxW && line) { lines.push(line); line = w; } else line = s; });
    lines.push(line);
    lines.forEach((l, i) => x.fillText(l, cx, y + i * lh));
  }
  function bgNavy(x) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1a3f78"); g.addColorStop(0.5, C.navy2); g.addColorStop(1, C.navy); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  function bokeh(x, seed, n, area) {
    const r = rng(seed); area = area || { x: 0, y: 0, w: W, h: H };
    for (let i = 0; i < n; i++) {
      const px = area.x + r() * area.w, py = area.y + r() * area.h, rad = 4 + r() * (r() < 0.2 ? 40 : 16);
      const k = r(), col = k < 0.55 ? "216,178,94" : k < 0.85 ? "63,167,181" : "255,255,255";
      const g = x.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, `rgba(${col},${0.35 + r() * 0.5})`); g.addColorStop(0.7, `rgba(${col},${0.15})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
    }
  }
  function snowDots(x, seed, n, area) {
    const r = rng(seed); x.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < n; i++) { x.beginPath(); x.arc(area.x + r() * area.w, area.y + r() * area.h, 2 + r() * 4, 0, 7); x.fill(); }
  }
  function flake(x, cx, cy, s, col) {
    x.save(); x.translate(cx, cy); x.strokeStyle = col || "#fff"; x.lineWidth = s / 8; x.lineCap = "round";
    for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -s); x.moveTo(0, -s * 0.6); x.lineTo(s * 0.22, -s * 0.8); x.moveTo(0, -s * 0.6); x.lineTo(-s * 0.22, -s * 0.8); x.stroke(); }
    x.restore();
  }
  function ribbonH(x, y, h) {
    const g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#f2564f"); g.addColorStop(0.5, C.red); g.addColorStop(1, C.red2);
    x.fillStyle = g; x.fillRect(0, y, W, h);
    x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(0, y + 6, W, 4);
  }
  function bow(x, cx, cy, s) {
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.fillStyle = C.red2;
    x.beginPath(); x.moveTo(-8, 8); x.lineTo(-70, 130); x.lineTo(-40, 118); x.lineTo(-26, 146); x.lineTo(8, 14); x.fill();
    x.beginPath(); x.moveTo(8, 8); x.lineTo(76, 120); x.lineTo(44, 116); x.lineTo(36, 146); x.lineTo(-6, 14); x.fill();
    [-1, 1].forEach((d) => {
      x.beginPath(); x.ellipse(d * 58, -14, 64, 36, d * -0.4, 0, 7); x.fillStyle = C.red; x.fill();
      x.beginPath(); x.ellipse(d * 52, -12, 32, 14, d * -0.4, 0, 7); x.fillStyle = C.red2; x.fill();
    });
    x.beginPath(); x.arc(0, 0, 24, 0, 7); x.fillStyle = "#c92a33"; x.fill();
    x.restore();
  }
  function pine(x, cx, by, s) {
    x.fillStyle = "#5a3a22"; x.fillRect(cx - 8 * s, by - 18 * s, 16 * s, 18 * s);
    [[0, 120, 70], [40, 95, 55], [75, 70, 40]].forEach(([dy, hw, hh], i) => {
      x.fillStyle = i % 2 ? C.green2 : C.green;
      x.beginPath(); x.moveTo(cx, by - 18 * s - dy * s - hh * s * 1.6); x.lineTo(cx + hw * s / 2, by - 18 * s - dy * s); x.lineTo(cx - hw * s / 2, by - 18 * s - dy * s); x.closePath(); x.fill();
    });
    x.fillStyle = "rgba(255,255,255,.9)";
    [[-20, -60], [18, -95], [-8, -130]].forEach(([dx, dy]) => { x.beginPath(); x.arc(cx + dx * s, by + dy * s, 5 * s, 0, 7); x.fill(); });
  }
  function wreath(x, cx, cy, r) {
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; x.fillStyle = i % 2 ? C.green : C.green2; x.beginPath(); x.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.32, r * 0.18, a + 1, 0, 7); x.fill(); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; x.fillStyle = C.red; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.11, 0, 7); x.fill(); }
    bow(x, cx, cy + r, r / 150);
  }
  function heart(x, cx, cy, s, col) {
    x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = col;
    x.beginPath(); x.moveTo(0, 6); x.bezierCurveTo(-14, -6, -6, -18, 0, -9); x.bezierCurveTo(6, -18, 14, -6, 0, 6); x.fill(); x.restore();
  }
  function burst(x, cx, cy, R, col, seed) {
    const r = rng(seed); x.strokeStyle = col; x.fillStyle = col; x.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + r() * 0.1, r0 = R * 0.25, r1 = R * (0.75 + r() * 0.25);
      x.lineWidth = 3 + r() * 3; x.globalAlpha = 0.85;
      x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke();
      x.beginPath(); x.arc(cx + Math.cos(a) * (r1 + 10), cy + Math.sin(a) * (r1 + 10), 4, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  }
  function hole(x, a) { x.save(); x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000"; rr(x, a.x, a.y, a.w, a.h, a.r); x.fill(); x.restore(); }
  function border(x, a, col, lw) { x.strokeStyle = col; x.lineWidth = lw; rr(x, a.x - lw / 2, a.y - lw / 2, a.w + lw, a.h + lw, (a.r || 0) + lw / 2); x.stroke(); }
  const pie = () => {
    const t = ($("#tienda").value || "").trim();
    if (CFG.LUGAR) return "Navidad 2026 · " + CFG.LUGAR + (t && !CFG.SIN_TIENDA ? " · " + t : "");
    return t ? `Navidad 2026 · Farmatodo ${t}` : "Navidad 2026 · Farmatodo Argentina";
  };

  const MARCOS = [
    {
      id: "navidad", nombre: "¡Feliz Navidad!", a: { x: 60, y: 300, w: 960, h: 800, r: 30 },
      draw(x, a) {
        bgNavy(x); bokeh(x, 3, 90);
        ribbonH(x, 54, 52);
        text(x, "¡Feliz Navidad!", W / 2, 245, `700 128px ${SERIF}`, C.gold, W - 120);
        hole(x, a); border(x, a, C.gold, 8);
        bow(x, 880, 80, 0.9);
        text(x, "FAMILIA FARMATODO", W / 2, 1185, `900 56px ${SANS}`, "#fff", W - 120);
        text(x, pie(), W / 2, 1262, `600 32px ${SANS}`, C.gold2, W - 120);
        flake(x, 120, 1220, 26); flake(x, 960, 1220, 26);
      }
    },
    {
      id: "hogar", nombre: "Esta farmacia es un hogar", a: { x: 120, y: 360, w: 840, h: 700, r: 0 },
      draw(x, a) {
        bgNavy(x); bokeh(x, 9, 60); snowDots(x, 4, 70, { x: 0, y: 0, w: W, h: H });
        // techo
        x.fillStyle = C.red2; x.beginPath(); x.moveTo(70, 370); x.lineTo(W / 2, 120); x.lineTo(W - 70, 370); x.closePath(); x.fill();
        x.fillStyle = C.red; x.beginPath(); x.moveTo(110, 360); x.lineTo(W / 2, 150); x.lineTo(W - 110, 360); x.closePath(); x.fill();
        x.strokeStyle = "#fff"; x.lineWidth = 16; x.lineJoin = "round"; x.beginPath(); x.moveTo(70, 372); x.lineTo(W / 2, 118); x.lineTo(W - 70, 372); x.stroke();
        text(x, "ESTA FARMACIA ES", W / 2, 345, `900 40px ${SANS}`, "#fff");
        wreath(x, W / 2, 245, 44);
        x.fillStyle = C.cream; x.fillRect(a.x - 18, a.y - 8, a.w + 36, a.h + 26);
        hole(x, a);
        pine(x, 85, 1110, 1.25); pine(x, W - 85, 1110, 1.25);
        text(x, "un hogar", W / 2, 1200, `italic 700 112px ${SERIF}`, C.gold, W - 200);
        text(x, pie(), W / 2, 1290, `600 30px ${SANS}`, "#d9e2fa", W - 120);
      }
    },
    {
      id: "gracias", nombre: "Gracias por este año", a: { x: 170, y: 170, w: 740, h: 800, r: 0 },
      draw(x, a) {
        bgNavy(x); bokeh(x, 21, 110);
        x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 30; x.shadowOffsetY = 12;
        x.fillStyle = "#fff"; x.fillRect(130, 130, 820, 1080); x.restore();
        hole(x, a);
        text(x, "Gracias por este año", W / 2, 1065, `italic 700 66px ${SERIF}`, C.navy, 760);
        heart(x, W / 2, 1120, 2.2, C.red);
        text(x, "Gracias por estar, por cada sonrisa", W / 2, 1175, `500 28px ${SANS}`, "#555", 760);
        // moño en la esquina
        x.save(); x.translate(900, 150); x.rotate(Math.PI / 4); x.fillStyle = C.red; x.fillRect(-160, -22, 320, 44); x.restore();
        bow(x, 905, 145, 0.7);
        text(x, pie(), W / 2, 1290, `600 32px ${SANS}`, C.gold2, W - 120);
      }
    },
    {
      id: "equipo", nombre: "Cerramos el año como equipo", a: { x: 70, y: 270, w: 940, h: 830, r: 24 },
      draw(x, a) {
        const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#ef4a45"); g.addColorStop(1, C.red2); x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.setLineDash([18, 14]); x.strokeStyle = C.gold2; x.lineWidth = 5; x.strokeRect(24, 24, W - 48, H - 48); x.setLineDash([]);
        const r = rng(5); for (let i = 0; i < 12; i++) flake(x, (i % 2 ? W - 150 : 50) + r() * 100, 50 + r() * 190, 10 + r() * 14, "rgba(255,255,255,.7)");
        text(x, "CERRAMOS EL AÑO", W / 2, 130, `900 58px ${SANS}`, "#fff");
        text(x, "como equipo", W / 2, 232, `italic 700 104px ${SERIF}`, C.gold2);
        hole(x, a); border(x, a, "#fff", 8);
        text(x, "¡Feliz Navidad, familia Farmatodo!", W / 2, 1192, `800 50px ${SANS}`, "#fff", W - 110);
        text(x, pie(), W / 2, 1268, `600 32px ${SANS}`, "#ffe2a8", W - 120);
      }
    },
    {
      id: "anio", nombre: `¡Feliz ${ANIO}!`, a: { x: 60, y: 300, w: 960, h: 760, r: 30 },
      draw(x, a) {
        x.fillStyle = "#0a1b40"; x.fillRect(0, 0, W, H); bokeh(x, 33, 50);
        burst(x, 140, 110, 110, C.gold, 1); burst(x, 940, 150, 130, "#3fa7b5", 2); burst(x, 540, 60, 70, C.red, 3);
        burst(x, 120, 1190, 90, C.red, 4); burst(x, 960, 1200, 100, C.gold, 5);
        text(x, `¡Feliz ${ANIO}!`, W / 2, 255, `700 150px ${SERIF}`, C.gold, W - 120);
        hole(x, a); border(x, a, C.gold, 8);
        wrap(x, "Que este nuevo año nos encuentre unidos y con ganas de seguir creciendo juntos", W / 2, 1135, 820, 48, `italic 500 38px ${SERIF}`, "#fff");
        text(x, pie().replace("Navidad 2026", `Año Nuevo ${ANIO}`), W / 2, 1300, `600 30px ${SANS}`, C.gold2, W - 120);
      }
    },
    {
      id: "palabra", nombre: "Me llevo de este año…", palabra: true, a: { x: 60, y: 190, w: 960, h: 840, r: 30 },
      draw(x, a) {
        bgNavy(x); bokeh(x, 41, 80);
        x.fillStyle = C.gold; x.letterSpacing = "8px";
        text(x, "MOMENTO DE COMPARTIR", W / 2, 128, `800 36px ${SANS}`, C.gold);
        x.letterSpacing = "0px";
        hole(x, a); border(x, a, C.gold, 8);
        text(x, "Me llevo de este año", W / 2, 1115, `italic 600 54px ${SERIF}`, "#fff");
        const p = (($("#palabra").value || "").trim() || "Gratitud");
        x.save(); x.fillStyle = C.red; rr(x, 140, 1150, W - 280, 120, 60); x.fill(); x.restore();
        text(x, p.charAt(0).toUpperCase() + p.slice(1), W / 2, 1238, `700 82px ${SERIF}`, C.gold2, W - 340);
        text(x, pie(), W / 2, 1318, `600 26px ${SANS}`, "#d9e2fa", W - 120);
      }
    }
  ];

  let cur = MARCOS[0];
  const frameCanvas = (m) => { const c = document.createElement("canvas"); c.width = W; c.height = H; m.draw(c.getContext("2d"), m.a); return c; };

  function buildThumbs() {
    $("#thumbs").innerHTML = MARCOS.map((m) => {
      const c = document.createElement("canvas"); c.width = 216; c.height = 270;
      const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 0, 270); g.addColorStop(0, "#8fa9d6"); g.addColorStop(1, "#4b6aa3"); x.fillStyle = g; x.fillRect(0, 0, 216, 270);
      x.fillStyle = "rgba(255,255,255,.55)"; const s = 216 / W, A = m.a;
      x.beginPath(); x.arc((A.x + A.w / 2) * s, (A.y + A.h * 0.42) * s, A.w * 0.12 * s, 0, 7); x.fill();
      x.beginPath(); x.ellipse((A.x + A.w / 2) * s, (A.y + A.h * 0.85) * s, A.w * 0.22 * s, A.h * 0.2 * s, 0, Math.PI, 0); x.fill();
      x.drawImage(frameCanvas(m), 0, 0, 216, 270);
      return `<button class="thumb ${m === cur ? "on" : ""}" data-id="${m.id}"><img src="${c.toDataURL("image/jpeg", 0.85)}" alt=""><span>${esc(m.nombre)}</span></button>`;
    }).join("");
    $$(".thumb").forEach((b) => (b.onclick = () => { cur = MARCOS.find((m) => m.id === b.dataset.id); $$(".thumb").forEach((t) => t.classList.toggle("on", t === b)); applyFrame(); if (!$("#foto-res").hidden) resetFoto(); }));
  }

  function applyFrame() {
    const v = $("#cam"), a = cur.a;
    v.style.left = (a.x / W) * 100 + "%"; v.style.top = (a.y / H) * 100 + "%";
    v.style.width = (a.w / W) * 100 + "%"; v.style.height = (a.h / H) * 100 + "%";
    v.style.borderRadius = (a.r / W) * 100 + "% / " + (a.r / H) * 100 + "%";
    $("#palabra-wrap").hidden = !cur.palabra;
    const c = $("#marco"); c.width = W; c.height = H;
    const x = c.getContext("2d"); x.clearRect(0, 0, W, H); cur.draw(x, a);
  }
  let redrawT;
  ["#tienda", "#palabra"].forEach((s) => $(s).addEventListener("input", () => {
    localStorage.setItem("nav_" + s.slice(1), $(s).value);
    clearTimeout(redrawT); redrawT = setTimeout(applyFrame, 150);
  }));
  $("#tienda").value = localStorage.getItem("nav_tienda") || new URLSearchParams(location.search).get("t") || "";
  $("#palabra").value = localStorage.getItem("nav_palabra") || "";

  // ---------------- Cámara ----------------
  let stream = null, facing = "user", lastBlob = null;
  async function startCam() {
    stopCam(); const msg = $("#cam-msg"); msg.hidden = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      const v = $("#cam"); v.srcObject = stream; v.classList.toggle("back", facing !== "user"); await v.play().catch(() => {});
    } catch (e) { msg.textContent = "No pudimos abrir la cámara. Tocá 🖼 para elegir una foto de tu galería."; msg.hidden = false; }
  }
  function stopCam() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } }
  function resetFoto() {
    $("#foto-res").hidden = true; $("#cam").hidden = false; $("#marco").hidden = false;
    $("#act-live").hidden = false; $("#act-done").hidden = true;
    applyFrame(); startCam();
  }
  function compose(src, sw, sh, mirror) {
    const a = cur.a, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const r = Math.max(a.w / sw, a.h / sh), dw = sw * r, dh = sh * r;
    x.save(); rr(x, a.x, a.y, a.w, a.h, a.r); x.clip();
    if (mirror) { x.translate(a.x * 2 + a.w, 0); x.scale(-1, 1); }
    x.drawImage(src, a.x + (a.w - dw) / 2, a.y + (a.h - dh) / 2, dw, dh);
    x.restore();
    x.drawImage(frameCanvas(cur), 0, 0);
    return c;
  }
  function showResult(c) {
    stopCam();
    c.toBlob((b) => {
      lastBlob = b;
      const img = $("#foto-res"); img.src = URL.createObjectURL(b); img.hidden = false;
      $("#cam").hidden = true; $("#marco").hidden = true; $("#act-live").hidden = true; $("#act-done").hidden = false;
    }, "image/jpeg", 0.92);
    toast("¡Qué linda foto! 🎄 Compartila con tu equipo");
  }
  $("#btn-shot").onclick = () => {
    const v = $("#cam");
    if (!stream || !v.videoWidth) { $("#foto-file").click(); return; }
    let n = 3; const cEl = $("#count"); cEl.hidden = false; cEl.textContent = n;
    const iv = setInterval(() => { n--; if (n > 0) cEl.textContent = n; else { clearInterval(iv); cEl.hidden = true; showResult(compose(v, v.videoWidth, v.videoHeight, facing === "user")); } }, 800);
  };
  $("#foto-file").onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const im = new Image(); im.onload = () => { showResult(compose(im, im.naturalWidth, im.naturalHeight, false)); URL.revokeObjectURL(im.src); };
    im.src = URL.createObjectURL(f); e.target.value = "";
  };
  $("#btn-flip").onclick = () => { facing = facing === "user" ? "environment" : "user"; startCam(); };
  $("#btn-otra").onclick = resetFoto;
  const fname = () => `farmatodo-${cur.id}.jpg`;
  $("#btn-bajar").onclick = () => { if (!lastBlob) return; const a = document.createElement("a"); a.href = URL.createObjectURL(lastBlob); a.download = fname(); a.click(); };
  $("#btn-comp").onclick = async () => {
    if (!lastBlob) return;
    const file = new File([lastBlob], fname(), { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: "¡Feliz Navidad, familia Farmatodo! 🎄" }); } catch {} }
    else { $("#btn-bajar").click(); toast("Guardamos la foto: compartila desde tu galería 📲"); }
  };

  // =====================================================================
  //                           ÁRBOL DE MENSAJES
  // =====================================================================
  const COLORES = { rojo: "#e23b3b", dorado: "#d8b25e", azul: "#3fa7b5", plata: "#c9d1e3" };
  const IDEAS = CFG.IDEAS || ["¡Gracias por este año juntos!", "Fue un placer trabajar con vos", "¡Feliz Navidad, equipo!", `Por un ${ANIO} lleno de logros`, "Gracias por cada sonrisa al cliente"];
  const PALABRAS_NO = ["boludo", "pelotudo", "idiota", "forro", "mierda", "puta", "concha", "tarado", "imbecil", "imbécil", "pendejo", "garca"];
  const KEY_MIOS = "nav_mensajes", KEY_COLG = "nav_colgados", KEY_ARBOL = "nav_arbol", KEY_BORRADOS = "nav_borrados";
  const ARBOL = CFG.ARBOL || "tiendas";
  const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
  // Mis mensajes enviados en ESTE árbol
  const misMensajes = () => leer(KEY_MIOS).filter((m) => m.token && (m.arbol || "tiendas") === ARBOL);
  // Los que colgué hace un rato: se ven enseguida aunque la planilla tarde unos segundos
  const colgadosRecien = () => leer(KEY_COLG).filter((c) => Date.now() - c.t < 2 * 60000 && (c.m.arbol || "tiendas") === ARBOL).map((c) => c.m);
  const codigo = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
  const api = async (params) => { const u = new URL(CFG.ENDPOINT); Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v)); return (await fetch(u.toString())).json(); };
  // Apps Script no deja leer la respuesta de un POST desde el navegador: se envía y se vuelve a leer.
  const enviar = (o) => CFG.ENDPOINT && fetch(CFG.ENDPOINT, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(o) }).catch(() => {});
  const DOMINIOS = CFG.EMAIL_DOMINIOS || ["farmatodo.com"];
  // ¿Quién cuelga? Tiendas: un gerente o senior (con email corporativo). Oficina: quien recibe el mensaje.
  const GERENTE = CFG.APRUEBA_GERENTE !== false;
  const QUIEN = GERENTE ? "un gerente o senior" : "quien lo recibe";
  const emailOk = (e) => DOMINIOS.includes((String(e).match(/^[^\s@]+@([^\s@]+)$/) || [])[1]);

  let MSGS = [], modo = "local", ultimoId = null;

  async function loadMsgs() {
    if (!CFG.ENDPOINT) { modo = "local"; MSGS = leer(KEY_ARBOL).filter((m) => (m.arbol || "tiendas") === ARBOL); }
    else {
      try {
        const srv = (await api({ accion: "mensajes", arbol: ARBOL })).mensajes || [];
        const ids = new Set(srv.map((m) => m.id));
        // + los recién colgados y los que este celular colgó antes de conectar la planilla
        // Con planilla, todos ven lo mismo: lo que está en la planilla (+ lo que este celular colgó hace menos de 2 min).
        MSGS = srv.concat(colgadosRecien().filter((m) => !ids.has(m.id)));
        modo = "real";
      } catch (e) { MSGS = []; modo = "sin conexión"; }
    }
    MSGS.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    const tiendas = [...new Set(MSGS.map((m) => m.tienda).filter(Boolean))].sort();
    const f = $("#filtro"), v = f.value;
    f.innerHTML = `<option value="">${CFG.FILTRO_TODOS || "Todas las tiendas"}</option>` + tiendas.map((t) => `<option>${esc(t)}</option>`).join("");
    f.value = tiendas.includes(v) ? v : "";
    drawTree(); drawList(); drawMios();
    if (pendiente) { const p = pendiente; pendiente = null; abrirLink(p); }
    $("#modo").textContent = modo === "sin conexión" ? "Sin conexión: probá de nuevo en un rato." : modo === "local" ? "🎄 En este árbol se cuelgan los mensajes que te mandan por WhatsApp y vos aceptás." : "";
  }
  $("#filtro").onchange = () => { drawTree(); drawList(); };
  const visibles = () => { const t = $("#filtro").value; return MSGS.filter((m) => !t || m.tienda === t); };

  // Lugares para las esferas dentro del árbol (siempre los mismos)
  const TIERS = [[200, 58, 300, 175, 100, 175], [200, 125, 325, 290, 75, 290], [200, 220, 352, 420, 48, 420]];
  const inTri = (px, py, t) => { const [x1, y1, x2, y2, x3, y3] = t; const d = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1), e = (x3 - x2) * (py - y2) - (y3 - y2) * (px - x2), f = (x1 - x3) * (py - y3) - (y1 - y3) * (px - x3); return (d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0); };
  const SLOTS = (() => {
    const r = rng(77), pts = [];
    for (let k = 0; k < 6000 && pts.length < 95; k++) {
      const px = 60 + r() * 280, py = 85 + r() * 320;
      if (!TIERS.some((t) => inTri(px, py + 12, t) && inTri(px, py - 6, t))) continue;
      if (pts.some((p) => (p[0] - px) ** 2 + (p[1] - py) ** 2 < 21 * 21)) continue;
      pts.push([px, py]);
    }
    return pts;
  })();

  function drawTree() {
    const list = visibles();
    const shown = list.slice(-SLOTS.length);
    const mios = new Set(misMensajes().map((m) => m.id));
    let s = `<defs>
      <radialGradient id="gTree" cx="50%" cy="20%" r="80%"><stop offset="0" stop-color="#2f8a5a"/><stop offset="1" stop-color="#155234"/></radialGradient>
      <radialGradient id="shine" cx="35%" cy="30%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>`;
    // regalos y tronco
    s += `<rect x="182" y="420" width="36" height="46" fill="#5a3a22"/>`;
    s += `<g><rect x="96" y="440" width="58" height="48" rx="4" fill="#e23b3b"/><rect x="121" y="440" width="8" height="48" fill="#d8b25e"/><rect x="96" y="458" width="58" height="8" fill="#d8b25e"/></g>`;
    s += `<g><rect x="236" y="450" width="70" height="40" rx="4" fill="#d8b25e"/><rect x="267" y="450" width="8" height="40" fill="#e23b3b"/><rect x="236" y="465" width="70" height="8" fill="#e23b3b"/></g>`;
    s += `<g><rect x="160" y="462" width="46" height="30" rx="4" fill="#3fa7b5"/><rect x="179" y="462" width="7" height="30" fill="#fff"/></g>`;
    s += `<ellipse cx="200" cy="500" rx="170" ry="16" fill="rgba(255,255,255,.12)"/>`;
    // copas
    TIERS.slice().reverse().forEach((t) => { s += `<polygon points="${t[0]},${t[1]} ${t[2]},${t[3]} ${t[4]},${t[5]}" fill="url(#gTree)" stroke="#124a2f" stroke-width="2" stroke-linejoin="round"/>`; });
    // guirnaldas con luces
    const garlands = [[118, 165, 282, 140], [96, 275, 300, 245], [70, 405, 330, 375]];
    garlands.forEach(([x1, y1, x2, y2], gi) => {
      s += `<path d="M${x1} ${y1} Q200 ${(y1 + y2) / 2 + 26} ${x2} ${y2}" fill="none" stroke="#d8b25e" stroke-width="2.5" opacity=".8"/>`;
      for (let i = 1; i < 9; i++) {
        const tt = i / 9, mx = 200, my = (y1 + y2) / 2 + 26;
        const lx = (1 - tt) ** 2 * x1 + 2 * (1 - tt) * tt * mx + tt ** 2 * x2, ly = (1 - tt) ** 2 * y1 + 2 * (1 - tt) * tt * my + tt ** 2 * y2;
        s += `<circle class="light" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.6" fill="${["#fff6c2", "#ffd36b", "#ff8a8a", "#9ff0ff"][(i + gi) % 4]}" style="animation-delay:${((i * 0.37 + gi * 0.5) % 1.6).toFixed(2)}s"/>`;
      }
    });
    // estrella
    const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2, rad = i % 2 ? r : R; return `${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`; }).join(" ");
    s += `<polygon class="star" points="${star(200, 46, 26, 11)}" fill="#f3d58b" stroke="#d8b25e" stroke-width="2"/>`;
    // esferas
    shown.forEach((m, i) => {
      const [px, py] = SLOTS[i];
      const col = COLORES[m.color] || COLORES.rojo;
      const cls = "orn" + (m.id === ultimoId ? " new" : "") + (mios.has(m.id) ? " mine" : "");
      s += `<g class="${cls}" data-id="${esc(m.id)}" tabindex="0" role="button" aria-label="De: ${esc(m.nombre)} · Para: ${esc(m.para)}"><title>De: ${esc(m.nombre)} · Para: ${esc(m.para)}</title>
        <line x1="${px.toFixed(1)}" y1="${(py - 14).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py - 9).toFixed(1)}" stroke="#d8b25e" stroke-width="1"/>
        <rect x="${(px - 3).toFixed(1)}" y="${(py - 11).toFixed(1)}" width="6" height="4" rx="1" fill="#b99545"/>
        <circle class="ball" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="8.5" fill="${col}"/>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="8.5" fill="url(#shine)"/>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="13" fill="transparent"/>
      </g>`;
    });
    $("#tree").innerHTML = s;
    $$("#tree .orn").forEach((g) => { g.onclick = () => openMsg(g.dataset.id); g.onkeydown = (e) => { if (e.key === "Enter") openMsg(g.dataset.id); }; });
    const n = list.length;
    $("#tree-count").textContent = n ? `🎄 ${n} mensaje${n === 1 ? "" : "s"} colgado${n === 1 ? "" : "s"}${n > SLOTS.length ? ` · en el árbol se ven los ${SLOTS.length} más recientes` : ""}` : "El árbol está esperando el primer mensaje ✨";
    ultimoId = null;
  }

  function drawList() {
    const list = visibles().slice().reverse();
    $("#msgs").innerHTML = list.map((m) => `<div class="msg" data-id="${esc(m.id)}" style="--c:${COLORES[m.color] || COLORES.rojo}"><p>“${esc(m.texto)}”</p><small>De <b>${esc(m.nombre)}</b> · ${esc(m.tienda)} → para ${esc(m.para || "todo el equipo")}</small></div>`).join("") || `<p class="fine">Todavía no hay mensajes colgados. ¡Escribí el primero!</p>`;
    $$("#msgs .msg").forEach((d) => (d.onclick = () => openMsg(d.dataset.id)));
  }

  // ---------------- Mis mensajes enviados ----------------
  function drawMios() {
    let box = $("#mios");
    if (!box) {
      box = document.createElement("div"); box.id = "mios"; box.className = "mios";
      $("#btn-escribir").insertAdjacentElement("afterend", box);
    }
    const mios = misMensajes().slice(-8).reverse();
    if (!mios.length) { box.hidden = true; return; }
    box.hidden = false;
    const colg = new Set(CFG.ENDPOINT ? MSGS.map((m) => m.id) : []);
    box.innerHTML = `<h3>📨 Mis mensajes enviados</h3>` + mios.map((m) => {
      const ok = colg.has(m.id);
      return `<div class="mio" data-id="${esc(m.id)}"><div><b>Para ${esc(m.para)}</b><span>“${esc(m.texto.length > 60 ? m.texto.slice(0, 58) + "…" : m.texto)}”</span>
        <em class="${ok ? "ok" : ""}">${ok ? "🎄 Ya cuelga del árbol" : CFG.ENDPOINT ? `⏳ Esperando que ${QUIEN} lo cuelgue` : `💬 Se cuelga cuando ${QUIEN} lo acepte`}</em></div>
        ${ok ? "" : `<a class="btn wa mini" href="${waHref(m)}" target="_blank" rel="noopener" title="Reenviar por WhatsApp">${WA_ICON}</a>`}</div>`;
    }).join("");
    // Los que no están colgados: ¿siguen esperando o los eliminaron?
    mios.filter((m) => !colg.has(m.id) && m.carta !== false).forEach((m) => {
      const em = box.querySelector(`.mio[data-id="${m.id}"] em`);
      if (em && CFG.ENDPOINT) em.textContent = "💬 Enviado antes de conectar la planilla: solo lo ve quien lo aceptó";
    });
    const reciente = (m) => Date.now() - new Date(m.fecha) < 3 * 60000;
    if (CFG.ENDPOINT) mios.filter((m) => !colg.has(m.id) && m.carta === false && !reciente(m)).forEach(async (m) => {
      try {
        const j = await api({ accion: "ver", id: m.id, token: m.token });
        const em = box.querySelector(`.mio[data-id="${m.id}"] em`); if (!em) return;
        if (!j.mensaje) { em.textContent = "🍂 No fue colgado"; em.className = "no"; const a = em.closest(".mio").querySelector(".wa"); if (a) a.remove(); }
        else if (j.mensaje.estado === "visible") { em.textContent = "🎄 Ya cuelga del árbol"; em.className = "ok"; }
      } catch (e) {}
    });
  }

  function tarjeta(html) {
    $("#read-body").innerHTML = html;
    $("#m-read").hidden = false;
  }
  // La esfera grande muestra De: y Para:, y abajo el mensaje.
  const cuerpo = (m) => `<div class="bola ${m.color === "dorado" || m.color === "plata" ? "clara" : ""}" style="--c:${COLORES[m.color] || COLORES.rojo}">
        <span class="lb">De:</span><b>${esc(m.nombre)}</b>
        <span class="lb">Para:</span><b>${esc(m.para || "Todo el equipo")}</b>
      </div>
      <p class="texto">“${esc(m.texto)}”</p>
      <p class="tienda">${esc(m.tienda)}</p>`;

  function openMsg(id) {
    const m = MSGS.find((x) => x.id === id); if (!m) return;
    const mio = misMensajes().some((x) => x.id === id);
    tarjeta(cuerpo(m) + (mio ? "" : `<div class="read-acts"><button class="btn gold" id="btn-responder">💌 Responderle con otro mensaje</button></div>`));
    const r = $("#btn-responder");
    if (r) r.onclick = () => responder(m);
  }
  function responder(m) { $("#m-read").hidden = true; $("#btn-escribir").click(); $("#f-para").value = m.nombre; }

  // ---------------- Link de WhatsApp: colgar o eliminar ----------------
  async function abrirLink(link) {
    let m, id, token;
    if (link.carta) { // sin planilla: el mensaje viene en el link y se cuelga en el árbol de este celular
      m = desempacar(link.carta);
      if (!m || !m.id || !m.texto) { toast("El link está incompleto. Pedile a quien te lo mandó que lo reenvíe 🙏", 5000); return; }
      m.arbol = ARBOL; id = m.id;
      m.estado = leer(KEY_ARBOL).some((x) => x.id === id) ? "visible" : leer(KEY_BORRADOS).includes(id) ? "borrado" : "pendiente";
      if (m.estado === "borrado") m = null;
    } else {
      id = link.id; token = link.token;
      if (!token) { toast("El link está incompleto. Pedile a quien te lo mandó que lo reenvíe 🙏", 5000); return; }
      if (!CFG.ENDPOINT) { toast("Este link es de cuando el árbol usaba la planilla. Pedile que te lo reenvíe 🙏", 5000); return; }
      let j;
      try { j = await api({ accion: "ver", id, token }); } catch (e) { toast("Sin conexión. Probá de nuevo en un rato 🙏", 4500); return; }
      m = j.mensaje;
    }
    if (!m) { tarjeta(`<div class="share"><h2>🍂 Este mensaje ya no está</h2><p>Lo eliminaron o el link está incompleto.</p></div>`); return; }
    if (m.estado === "visible") {
      if (!MSGS.some((x) => x.id === id)) { MSGS.push(m); drawTree(); drawList(); }
      tarjeta(`<p class="regalo">🎄 Este mensaje ya cuelga del árbol</p>` + cuerpo(m) + `<div class="read-acts"><button class="btn gold" id="btn-responder">💌 Responderle con otro mensaje</button></div>`);
      $("#btn-responder").onclick = () => responder(m); return;
    }
    if (m.estado !== "pendiente") { tarjeta(`<div class="share"><h2>Este mensaje fue retirado</h2><p>RRHH lo sacó del árbol.</p></div>`); return; }
    const mio = misMensajes().find((x) => x.id === id);
    if (mio) {
      tarjeta(`<p class="regalo">⏳ Tu mensaje todavía no está colgado</p>` + cuerpo(m) +
        `<p class="fine">Lo cuelga ${QUIEN} cuando abre el link. Si todavía no se lo mandaste, hacelo ahora:</p>
        <div class="read-acts"><a class="btn wa" href="${waHref(mio)}" target="_blank" rel="noopener">${WA_ICON} Mandarlo por WhatsApp</a></div>`);
      return;
    }
    const fwd = "https://wa.me/?text=" + encodeURIComponent(`🎄 ${m.nombre} me mandó un mensaje navideño para el árbol${m.tienda ? " de " + m.tienda : ""}. ¿Lo podés colgar vos? 👉 ${link.carta ? location.origin + location.pathname + "#c=" + link.carta : linkMensaje({ id, token })}`);
    tarjeta(`<p class="regalo">💌 ¡Te mandaron un mensaje navideño!</p>` + cuerpo(m) + `
      <div class="decidir">
        <p class="lbl">¿Lo colgamos en el árbol?</p>
        ${GERENTE ? `<p class="fine">Lo deciden los gerentes y seniors con su email corporativo.</p>
        <input id="d-email" type="email" inputmode="email" autocomplete="email" maxlength="80" placeholder="nombre.apellido@${esc(DOMINIOS[0])}" value="${esc(localStorage.getItem("nav_email") || "")}">` : `<p class="fine">Vos decidís si se ve en el árbol de todos.</p>`}
        <p class="err" id="d-err" hidden></p>
        <div class="read-acts dos">
          <button class="btn gold" id="d-colgar">🎄 Colgarlo en el árbol</button>
          <button class="btn ghost" id="d-eliminar">🗑 Eliminarlo</button>
        </div>
        ${GERENTE ? `<a class="link-x" href="${fwd}" target="_blank" rel="noopener">¿No tenés email corporativo? Reenviáselo a tu gerente por WhatsApp</a>` : ""}
      </div>`);
    const pedirEmail = () => {
      if (!GERENTE) return localStorage.getItem("nav_email") || "-";
      const e = $("#d-email").value.trim().toLowerCase();
      if (emailOk(e)) { localStorage.setItem("nav_email", e); return e; }
      $("#d-err").textContent = `Poné tu email corporativo (@${DOMINIOS.join(" o @")}). Si no tenés, reenviáselo a tu gerente 👇`;
      $("#d-err").hidden = false; $("#d-email").focus(); return null;
    };
    $("#d-colgar").onclick = () => {
      const email = pedirEmail(); if (!email) return;
      m.arbol = m.arbol || ARBOL;
      if (link.carta) { const { estado, ...guardar } = m; localStorage.setItem(KEY_ARBOL, JSON.stringify(leer(KEY_ARBOL).filter((x) => x.id !== id).concat(guardar))); }
      else enviar({ accion: "decidir", op: "colgar", id, token, email });
      if (!link.carta) localStorage.setItem(KEY_COLG, JSON.stringify(leer(KEY_COLG).filter((c) => Date.now() - c.t < 10 * 60000).concat({ t: Date.now(), m })));
      if (!MSGS.some((x) => x.id === id)) MSGS.push(m);
      ultimoId = id; $("#filtro").value = ""; drawTree(); drawList();
      tarjeta(`<p class="regalo">🎄 ¡Listo! Ya cuelga del árbol</p>` + cuerpo(m) + `<div class="read-acts"><button class="btn gold" id="btn-responder">💌 Responderle con otro mensaje</button><button class="link-x" id="btn-ver-arbol">Ver el árbol</button></div>`);
      $("#btn-responder").onclick = () => responder(m);
      $("#btn-ver-arbol").onclick = () => { $("#m-read").hidden = true; $("#tree").scrollIntoView({ behavior: "smooth", block: "center" }); };
    };
    $("#d-eliminar").onclick = () => {
      const email = pedirEmail(); if (!email) return;
      if (!confirm("¿Eliminar este mensaje? No se va a colgar en el árbol.")) return;
      if (link.carta) localStorage.setItem(KEY_BORRADOS, JSON.stringify(leer(KEY_BORRADOS).concat(id)));
      else enviar({ accion: "decidir", op: "eliminar", id, token, email });
      tarjeta(`<div class="share"><h2>🗑 Mensaje eliminado</h2><p>No se va a colgar en el árbol.</p></div>`);
    };
  }

  // ---------------- Mandar por WhatsApp ----------------
  const WA_ICON = `<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6a10.6 10.6 0 0 1-5.4-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.6.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.8.8a3.3 3.3 0 0 0 2.2-1.5 2.7 2.7 0 0 0 .2-1.5c-.1-.2-.3-.3-.6-.4z"/></svg>`;
  const waTexto = (m) => `¡Hola ${m.para}! 🎄 Te escribí un mensaje navideño. Abrilo acá y colgalo en nuestro árbol 👉 ${linkMensaje(m)}`;
  const waHref = (m) => "https://wa.me/?text=" + encodeURIComponent(waTexto(m));
  function mandar(m) {
    let box = $("#m-share");
    if (!box) {
      box = document.createElement("div"); box.className = "modal"; box.id = "m-share";
      document.body.appendChild(box);
    }
    box.innerHTML = `<div class="card-x share">
      <div class="orn-big" style="background:${COLORES[m.color] || COLORES.rojo}"></div>
      <h2>Último paso: mandalo por WhatsApp 💬</h2>
      <p>Tu mensaje <b>todavía no está en el árbol</b>. Mandáselo a <b>${esc(m.para)}</b>: ${GERENTE ? "cuando lo abra, un gerente o senior lo cuelga con un toque" : "cuando lo abra, lo cuelga con un toque"}.</p>
      <a class="btn wa big" id="btn-wa" href="${waHref(m)}" target="_blank" rel="noopener">${WA_ICON} Mandar por WhatsApp</a>
      <button class="btn ghost big" id="btn-copiar">🔗 Copiar el link</button>
      <button class="link-x" id="btn-luego">Lo mando después</button>
    </div>`;
    const cerrar = () => { box.hidden = true; drawMios(); };
    $("#btn-luego").onclick = () => { cerrar(); toast("Queda en “Mis mensajes enviados”. Sin WhatsApp no se cuelga 😉", 4500); };
    $("#btn-wa").addEventListener("click", () => setTimeout(() => { cerrar(); toast("¡Enviado! Se cuelga cuando lo acepten 🎄", 4000); }, 400));
    $("#btn-copiar").onclick = async () => {
      try { await navigator.clipboard.writeText(waTexto(m)); toast("Link copiado 📋 Pegalo en WhatsApp"); }
      catch (e) { prompt("Copiá este texto:", waTexto(m)); }
    };
    box.hidden = false;
  }

  // ---------------- Formulario ----------------
  let colorSel = "rojo";
  $("#colors").innerHTML = Object.entries(COLORES).map(([k, v]) => `<button type="button" data-c="${k}" style="background:${v}" aria-label="${k}" class="${k === colorSel ? "on" : ""}"></button>`).join("");
  $$("#colors button").forEach((b) => (b.onclick = () => { colorSel = b.dataset.c; $$("#colors button").forEach((x) => x.classList.toggle("on", x === b)); }));
  // Mensajes predeterminados (tiendas): se elige una frase, sin texto libre.
  const PREDEF = CFG.MENSAJES && CFG.MENSAJES.length ? CFG.MENSAJES : null;
  if (PREDEF) {
    const ta = $("#f-texto"); ta.required = false;
    ta.closest("label").hidden = true; $("#ideas").hidden = true; $(".counter").hidden = true;
    const box = document.createElement("div"); box.className = "predef"; box.id = "predef";
    box.innerHTML = `<p class="lbl">Elegí tu mensaje</p>` + PREDEF.map((t, i) => `<button type="button" data-i="${i}">${esc(t)}</button>`).join("");
    $("#ideas").insertAdjacentElement("afterend", box);
    $$("#predef button").forEach((b) => (b.onclick = () => { ta.value = PREDEF[+b.dataset.i]; $$("#predef button").forEach((x) => x.classList.toggle("on", x === b)); $("#f-err").hidden = true; }));
  }
  $("#ideas").innerHTML = IDEAS.map((t) => `<button type="button">${esc(t)}</button>`).join("");
  $$("#ideas button").forEach((b) => (b.onclick = () => { $("#f-texto").value = b.textContent; $("#f-cnt").textContent = b.textContent.length; }));
  $("#f-texto").oninput = () => ($("#f-cnt").textContent = $("#f-texto").value.length);
  $("#btn-escribir").onclick = () => {
    $("#f-nombre").value = localStorage.getItem("nav_nombre") || "";
    if ($("#f-email")) $("#f-email").value = localStorage.getItem("nav_email") || "";
    $("#f-tienda").value = $("#f-tienda").value || $("#tienda").value || localStorage.getItem("nav_tienda") || "";
    $("#f-err").hidden = true; $("#m-form").hidden = false;
  };
  $$("[data-close]").forEach((b) => (b.onclick = () => (b.closest(".modal").hidden = true)));
  $$(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) m.hidden = true; }));

  $("#f-msg").onsubmit = (e) => {
    e.preventDefault();
    const err = (t, el) => { $("#f-err").textContent = t; $("#f-err").hidden = false; if (el) el.focus(); };
    const m = {
      id: Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4),
      token: codigo(16), arbol: ARBOL, carta: !CFG.ENDPOINT,
      fecha: new Date().toISOString(),
      nombre: $("#f-nombre").value.trim(), email: $("#f-email") ? $("#f-email").value.trim().toLowerCase() : "", tienda: $("#f-tienda").value.trim(),
      para: $("#f-para").value.trim(),
      texto: $("#f-texto").value.trim().replace(/\s+/g, " "), color: colorSel
    };
    const bajo = (m.texto + " " + m.para + " " + m.nombre).toLowerCase();
    if (PALABRAS_NO.some((p) => bajo.includes(p))) return err("Usemos mensajes lindos 💛 Revisá el texto, por favor.");
    if (!m.para) return err("¿Para quién es? Poné su nombre (o “Equipo …”).", $("#f-para"));
    if (PREDEF && !PREDEF.includes(m.texto)) return err("Elegí uno de los mensajes 👆");
    if (m.texto.length < 3) return;
    if (CFG.EMAIL_REQUERIDO && !emailOk(m.email)) return err(`Para dejar tu mensaje usá tu email corporativo (@${DOMINIOS.join(" o @")}).`, $("#f-email"));
    if (m.email) localStorage.setItem("nav_email", m.email);
    localStorage.setItem("nav_nombre", m.nombre);
    if (m.tienda && !CFG.SIN_TIENDA) localStorage.setItem("nav_tienda", m.tienda);
    localStorage.setItem(KEY_MIOS, JSON.stringify(leer(KEY_MIOS).concat(m)));
    enviar(Object.assign({ accion: "mensaje" }, m));
    $("#m-form").hidden = true; $("#f-texto").value = ""; $("#f-para").value = ""; $("#f-cnt").textContent = 0; $$("#predef button").forEach((x) => x.classList.remove("on"));
    drawMios(); mandar(m);
  };
  setInterval(() => { if (!$("#v-arbol").hidden && CFG.ENDPOINT && $("#m-form").hidden && $("#m-read").hidden) loadMsgs(); }, 60000);

  // ---------------- Arranque ----------------
  buildThumbs();
  // Para sitios con intro (oficina corporativa): la intro decide qué pestaña abrir.
  window.NavApp = { setTab, abrirFormulario: () => $("#btn-escribir").click(), linkMensaje: linkM ? (linkM.id || "carta") : null };
  if (!CFG.INTRO) setTab(linkM || location.hash === "#arbol" ? "arbol" : "marcos");
})();
