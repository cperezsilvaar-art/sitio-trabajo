// Intro tipo "video" (≈29 s) con música original generada en el navegador (sin archivos ni derechos de autor).
// La usan los dos sitios: oficina (MUSICA "navidad", campanitas) y tiendas (MUSICA "energia", pop/dance motivacional).
(function () {
  const $ = (s) => document.querySelector(s);
  const CFG = window.NAV_CONFIG;
  const intro = $("#intro");

  // ---------- Árbol (SVG) ----------
  function treeSVG() {
    const lights = [[100, 62], [82, 92], [118, 90], [70, 126], [100, 120], [132, 124], [58, 160], [90, 156], [116, 162], [144, 156]];
    const cols = ["#fff6c2", "#ffd36b", "#ff8a8a", "#9ff0ff"];
    return `<svg class="tree-i" viewBox="0 0 200 220" aria-hidden="true">
      <polygon points="100,14 108,32 128,32 112,44 118,64 100,52 82,64 88,44 72,32 92,32" fill="#f3d58b"/>
      <polygon points="100,40 150,104 50,104" fill="#2f8a5a"/>
      <polygon points="100,72 165,146 35,146" fill="#237a4c"/>
      <polygon points="100,104 180,186 20,186" fill="#1f6b45"/>
      <rect x="88" y="186" width="24" height="24" fill="#5a3a22"/>
      ${lights.map(([x, y], i) => `<circle class="lt" cx="${x}" cy="${y}" r="5" fill="${cols[i % 4]}" style="animation-delay:${(i * 0.23) % 1.1}s"/>`).join("")}
    </svg>`;
  }
  if ($("#tree-intro")) $("#tree-intro").innerHTML = treeSVG();
  if ($("#tree-menu")) $("#tree-menu").innerHTML = treeSVG();
  const ENERGIA = CFG.MUSICA === "energia";
  const VOL = ENERGIA ? 0.72 : 0.9; // volumen general
  if (ENERGIA) intro.classList.add("energia");

  // ---------- Fondo animado (nieve + destellos) ----------
  const cv = $("#intro-bg"), cx = cv.getContext("2d");
  let flakes = [], glows = [], bgOn = true;
  function size() {
    cv.width = innerWidth; cv.height = innerHeight;
    const CONF = ["#d8b25e", "#f3d58b", "#e23b3b", "#3fa7b5", "#ffffff"];
    flakes = Array.from({ length: 110 }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * 3, s: (0.4 + Math.random()) * (ENERGIA ? 1.6 : 1), d: Math.random() * 6, c: CONF[Math.floor(Math.random() * CONF.length)] }));
    glows = Array.from({ length: 26 }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 6 + Math.random() * 30, a: Math.random() * 6, c: Math.random() < 0.6 ? "216,178,94" : "63,167,181" }));
  }
  size(); addEventListener("resize", size);
  function bgLoop() {
    if (!bgOn) return;
    cx.clearRect(0, 0, cv.width, cv.height);
    glows.forEach((g) => { g.a += 0.02; g.y -= 0.15; if (g.y < -40) g.y = cv.height + 40; const al = 0.25 + Math.sin(g.a) * 0.15; const gr = cx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r); gr.addColorStop(0, `rgba(${g.c},${al})`); gr.addColorStop(1, `rgba(${g.c},0)`); cx.fillStyle = gr; cx.beginPath(); cx.arc(g.x, g.y, g.r, 0, 7); cx.fill(); });
    cx.fillStyle = "rgba(255,255,255,.85)";
    flakes.forEach((f) => {
      f.y += f.s; f.d += ENERGIA ? 0.05 : 0.012; f.x += Math.sin(f.d) * 0.5; if (f.y > cv.height) { f.y = -5; f.x = Math.random() * cv.width; }
      if (ENERGIA) { cx.save(); cx.translate(f.x, f.y); cx.rotate(f.d); cx.fillStyle = f.c; cx.fillRect(-f.r * 1.4, -f.r * 0.6, f.r * 2.8, f.r * 1.2); cx.restore(); }
      else { cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 7); cx.fill(); }
    });
    requestAnimationFrame(bgLoop);
  }
  bgLoop();

  // ---------- Música ----------
  // Oficina: 104 BPM × 12 compases (≈29,3 s). Tiendas: 124 BPM × 14 compases (≈28,9 s).
  const BPM = ENERGIA ? 124 : 104, BEAT = 60 / BPM, BAR = BEAT * 4, BARS = ENERGIA ? 14 : 12, END = BARS * BAR + (ENERGIA ? 1.8 : 1.6);
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // Progresión (I–V–vi–IV en Re mayor) y cierre que levanta.
  const CHORDS = ["D", "A", "Bm", "G", "D", "A", "Bm", "G", "D", "A", "G", "A"];
  const TRI = { D: [62, 66, 69], A: [61, 64, 69], Bm: [62, 66, 71], G: [62, 67, 71] };
  const ROOT = { D: 50, A: 45, Bm: 47, G: 43 };
  // Melodía de campanitas (corcheas: [posición 0-7, nota MIDI])
  const ARP = { D: [74, 78, 81, 86], A: [73, 76, 81, 85], Bm: [74, 78, 83, 86], G: [74, 79, 83, 86] };
  const MEL = [
    null, null, null, null,
    [[0, 78], [2, 81], [4, 83], [5, 81], [6, 78]],
    [[0, 76], [2, 81], [4, 85], [5, 83], [6, 81]],
    [[0, 86], [2, 85], [4, 83], [5, 78], [6, 83]],
    [[0, 79], [1, 81], [2, 83], [3, 86], [5, 83], [6, 81]],
    [[0, 78], [2, 81], [4, 83], [5, 81], [6, 86]],
    [[0, 85], [2, 88], [4, 85], [5, 83], [6, 81]],
    [[0, 79], [1, 83], [2, 86], [3, 83], [4, 79], [6, 83], [7, 86]],
    [[0, 88], [2, 85], [4, 81], [6, 85], [7, 88]]
  ];
  let ac = null, master = null, rev = null, muted = false;

  function setupAudio(ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && !AC) return null;
    ac = ctx || new AC();
    master = ac.createGain(); master.gain.value = VOL;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    // Reverb generada (sala cálida)
    rev = ac.createConvolver();
    const len = ac.sampleRate * 2.2, buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev.buffer = buf;
    const rg = ac.createGain(); rg.gain.value = 0.35; rev.connect(rg); rg.connect(master);
    return ac;
  }
  function out(node, wet) { node.connect(master); if (wet) { const g = ac.createGain(); g.gain.value = wet; node.connect(g); g.connect(rev); } }

  function bell(t, m, v) {
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4);
    [[1, 1], [2.76, 0.25], [5.4, 0.08]].forEach(([k, a]) => { const o = ac.createOscillator(); o.type = "sine"; o.frequency.value = mf(m) * k; const og = ac.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.5); });
    out(g, 0.8);
  }
  function pad(t, notes, dur, v) {
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.gain.setValueAtTime(v, t + dur - 0.3); g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; lp.connect(g);
    notes.forEach((m) => [-6, 6].forEach((det) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = mf(m); o.detune.value = det; const og = ac.createGain(); og.gain.value = 0.12; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.7); }));
    out(g, 0.6);
  }
  function bass(t, m, dur, v) {
    const o = ac.createOscillator(); o.type = "triangle"; o.frequency.value = mf(m);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); out(g, 0.1); o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  const nbuf = () => { if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; };
  function sleigh(t, v) {
    const s = ac.createBufferSource(); s.buffer = nbuf();
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 7000;
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    s.connect(hp); hp.connect(g); out(g, 0.2); s.start(t); s.stop(t + 0.15);
  }
  function kick(t, v) {
    const o = ac.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); out(g, 0); o.start(t); o.stop(t + 0.32);
  }
  // ---------- Instrumentos extra para la música "energía" ----------
  function ruido(t, dur, tipo, f, q, wet, f2) {
    const s = ac.createBufferSource(); s.buffer = nbuf();
    const fl = ac.createBiquadFilter(); fl.type = tipo; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    const g = ac.createGain(); s.connect(fl); fl.connect(g); out(g, wet); s.start(t); s.stop(t + dur + 0.05); return g;
  }
  function hat(t, v) { const g = ruido(t, 0.06, "highpass", 8000, 0.7, 0.05); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); }
  function clap(t, v) {
    const g = ruido(t, 0.25, "bandpass", 1400, 1.2, 0.35);
    [0, 0.012, 0.024].forEach((d) => { g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(v * 0.3, t + d + 0.01); });
    g.gain.setValueAtTime(v * 0.6, t + 0.035); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  }
  function riser(t, dur, v) { const g = ruido(t, dur, "bandpass", 300, 2, 0.4, 7000); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.04); }
  function crash(t, v) { const g = ruido(t, 2, "highpass", 4500, 0.7, 0.5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2); }
  function sawBass(t, m, dur, v) {
    const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = mf(m);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 4; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(200, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(lp); lp.connect(g); out(g, 0); o.start(t); o.stop(t + dur + 0.02);
  }
  function pluck(t, m, v, cut) {
    const o = ac.createOscillator(); o.type = "square"; o.frequency.value = mf(m);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(cut, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.25);
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(lp); lp.connect(g); out(g, 0.4); o.start(t); o.stop(t + 0.32);
  }
  function stab(t, notes, dur, v) {
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3500; lp.connect(g);
    notes.forEach((m) => [-12, 0, 12].forEach((det) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = mf(m); o.detune.value = det; const og = ac.createGain(); og.gain.value = 0.1; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.02); }));
    out(g, 0.35);
  }
  function lead(t, m, dur, v) {
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v * 0.8, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.15);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4200; lp.connect(g);
    [["sawtooth", -7], ["square", 7]].forEach(([ty, det]) => { const o = ac.createOscillator(); o.type = ty; o.frequency.value = mf(m); o.detune.value = det; const og = ac.createGain(); og.gain.value = 0.35; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.2); });
    out(g, 0.45);
  }

  // ---------- Música "energía" (tiendas): Am–F–C–G, intro → subida → explosión en el compás 8 ----------
  const E = {
    CH: ["Am", "F", "C", "G", "Am", "F", "C", "G", "Am", "F", "C", "G", "F", "G"],
    TRI: { Am: [57, 60, 64], F: [57, 60, 65], C: [55, 60, 64], G: [55, 59, 62] },
    ROOT: { Am: 45, F: 41, C: 48, G: 43 },
    LEAD: { 8: [[0, 76], [2, 76], [3, 74], [4, 72], [6, 74]], 9: [[0, 72], [2, 69], [4, 72], [5, 74], [6, 76]], 10: [[0, 79], [2, 76], [4, 74], [6, 72]], 11: [[0, 74], [2, 71], [3, 72], [4, 74], [6, 79]], 12: [[0, 81], [2, 79], [4, 77], [6, 76]], 13: [[0, 74], [2, 76], [4, 79], [5, 81], [6, 83]] }
  };
  const DROP = 8; // compás de la explosión
  function scheduleEnergia(t0) {
    E.CH.forEach((ch, b) => {
      const t = t0 + b * BAR, tri = E.TRI[ch], r = E.ROOT[ch], drop = b >= DROP;
      const arp = [0, 1, 2, 1, 0, 1, 2, 1].map((i) => tri[i] + (drop ? 24 : 12));
      for (let i = 0; i < 8; i++) pluck(t + i * BEAT / 2, arp[i], drop ? 0.05 : b < 2 ? 0.11 : 0.09, drop ? 3200 : b < 2 ? 700 + b * 900 + i * 60 : 1800 + (b - 2) * 250);
      if (b >= 2 && b !== DROP - 1) for (let i = 0; i < 4; i++) kick(t + i * BEAT, drop ? 0.85 : 0.65);
      if (b === DROP - 1) { kick(t, 0.65); kick(t + BEAT, 0.65); }
      if (b >= 1) for (let i = 0; i < 4; i++) hat(t + i * BEAT + BEAT / 2, drop ? 0.16 : 0.11);
      if (drop) for (let i = 0; i < 8; i++) hat(t + i * BEAT / 2 + BEAT / 4, 0.05);
      if (b >= 4) { clap(t + BEAT, drop ? 0.5 : 0.35); clap(t + 3 * BEAT, drop ? 0.5 : 0.35); }
      if (b >= 2 && b !== DROP - 1) for (let i = 0; i < 4; i++) sawBass(t + i * BEAT + BEAT / 2, r, BEAT * 0.45, drop ? 0.3 : 0.24);
      if (drop) { for (let i = 0; i < 4; i++) stab(t + i * BEAT + BEAT / 2, tri, 0.22, 0.1); pad(t, tri.map((x) => x + 12), BAR, 0.06); }
      else pad(t, tri, BAR, b < 2 ? 0.05 : 0.07);
      if (E.LEAD[b]) E.LEAD[b].forEach(([p, m], i, arr) => { const nx = arr[i + 1] ? arr[i + 1][0] : 8; lead(t + p * BEAT / 2, m, (nx - p) * BEAT / 2 * 0.9, 0.16); });
      if (b === DROP - 2) { riser(t, BAR * 2, 0.25); for (let i = 4; i < 8; i++) clap(t + i * BEAT / 2, 0.16 + i * 0.02); }
      if (b === DROP - 1) for (let i = 0; i < 14; i++) clap(t + i * BEAT / 4, 0.14 + i * 0.022);
      if (b === DROP || b === 12) crash(t, 0.3);
    });
    const tf = t0 + E.CH.length * BAR; // final: Do mayor bien arriba
    kick(tf, 0.9); crash(tf, 0.35); stab(tf, [60, 64, 67, 72], 1.6, 0.16); sawBass(tf, 48, 1.6, 0.32); lead(tf, 84, 1.4, 0.18); pad(tf, [60, 64, 67, 72], 1.2, 0.1);
  }

  function scheduleMusic(t0) {
    if (ENERGIA) return scheduleEnergia(t0);
    CHORDS.forEach((ch, b) => {
      const t = t0 + b * BAR;
      pad(t, TRI[ch], BAR, b < 4 ? 0.10 : 0.13);
      if (b >= 2) { bass(t, ROOT[ch], BEAT * 1.8, 0.32); bass(t + BEAT * 2, ROOT[ch], BEAT * 1.8, 0.28); }
      if (b < 4) ARP[ch].concat(ARP[ch].slice().reverse()).forEach((m, i) => bell(t + i * BEAT / 2, m, 0.10));
      if (MEL[b]) MEL[b].forEach(([p, m]) => { bell(t + p * BEAT / 2, m, 0.2); if (b >= 8) bell(t + p * BEAT / 2, m - 12, 0.07); });
      if (b >= 4) for (let i = 0; i < 8; i++) sleigh(t + i * BEAT / 2, i % 2 ? 0.05 : 0.09);
      if (b >= 6) for (let i = 0; i < 4; i++) kick(t + i * BEAT, 0.5);
      if (b === 11) for (let i = 0; i < 8; i++) sleigh(t + BAR / 2 + i * BEAT / 4, 0.06);
    });
    const tf = t0 + BARS * BAR; // acorde final de Re mayor
    pad(tf, [62, 66, 69, 74], 1.0, 0.16); bass(tf, 38, 1.6, 0.4); kick(tf, 0.6);
    [86, 90, 93, 98].forEach((m, i) => bell(tf + i * 0.06, m, 0.16));
  }

  // ---------- Escenas (cada 1,5 compases, en sincronía con la música) ----------
  const scenes = Array.from(document.querySelectorAll("#intro .scene"));
  // Cada escena puede decir en qué compás empieza (data-b); si no, se reparten parejas.
  const STARTS = scenes.map((s, i) => (s.dataset.b != null ? parseFloat(s.dataset.b) : (i * BARS) / scenes.length) * BAR);
  let lastIdx = -1;
  let raf = null, startT = 0, clock = null, running = false;

  function play() {
    $("#intro-start").hidden = true; $("#intro-menu").hidden = true; $("#intro-hud").hidden = false;
    bgOn || (bgOn = true);
    try { if (!ac) setupAudio(); if (ac && ac.state === "suspended") ac.resume(); } catch (e) { ac = null; }
    if (ac) { master.gain.value = muted ? 0 : VOL; startT = ac.currentTime + 0.15; scheduleMusic(startT); clock = () => ac.currentTime - startT; }
    else { const p0 = performance.now() + 150; clock = () => (performance.now() - p0) / 1000; }
    running = true; lastIdx = -1;
    intro.style.setProperty("--beat", BEAT + "s");
    tick();
  }
  function tick() {
    if (!running) return;
    const t = clock();
    let idx = 0; STARTS.forEach((st, i) => { if (t >= st) idx = i; });
    scenes.forEach((s, i) => s.classList.toggle("on", t >= 0 && i === idx));
    if (idx !== lastIdx) { lastIdx = idx; if (scenes[idx].classList.contains("boom")) { intro.classList.remove("flash"); void intro.offsetWidth; intro.classList.add("flash"); } }
    if (ENERGIA) intro.classList.toggle("pulse", t >= DROP * BAR && t < BARS * BAR);
    $("#intro-bar").style.width = Math.min(100, (t / END) * 100) + "%";
    if (t >= END - 0.2) return finish();
    raf = requestAnimationFrame(tick);
  }
  function stopMusic() {
    if (!ac) return;
    try { master.gain.setTargetAtTime(0, ac.currentTime, 0.15); } catch (e) {}
    const old = ac; ac = null; setTimeout(() => old.close().catch(() => {}), 600);
  }
  function finish(skip) {
    running = false; cancelAnimationFrame(raf); intro.classList.remove("pulse", "flash");
    if (skip) stopMusic(); else setTimeout(stopMusic, 1200);
    scenes.forEach((s) => s.classList.remove("on"));
    $("#intro-hud").hidden = true; $("#intro-menu").hidden = false;
  }
  function go(tab, escribir) {
    intro.hidden = true; bgOn = false; stopMusic();
    window.NavApp.setTab(tab);
    if (escribir) setTimeout(() => window.NavApp.abrirFormulario(), 350);
    window.scrollTo(0, 0);
  }
  function reopen() {
    intro.hidden = false;
    $("#intro-start").hidden = true; $("#intro-hud").hidden = true; $("#intro-menu").hidden = false;
    if (!bgOn) { bgOn = true; size(); bgLoop(); }
  }

  // Genera la música completa sin reproducirla (para revisarla o exportarla).
  window.renderMusica = async function () {
    const sr = 44100, off = new OfflineAudioContext(2, Math.ceil(sr * (END + 1)), sr);
    const prev = ac; setupAudio(off); noiseBuf = null;
    scheduleMusic(0.05);
    const buf = await off.startRendering();
    ac = prev; noiseBuf = null;
    return buf;
  };

  // Llegó desde un link de WhatsApp (#m=ID.CODIGO): primero su regalo, el video es opcional.
  if (window.NavApp && window.NavApp.linkMensaje) {
    const st = $("#intro-start");
    st.querySelector("h1").textContent = "💌 ¡Te mandaron un mensaje navideño!";
    st.querySelector(".s").textContent = "Un compañero te escribió para el árbol. Tocá para abrirlo.";
    const b = document.createElement("button");
    b.className = "btn gold big"; b.id = "btn-regalo"; b.textContent = "🎁 Abrir mi mensaje";
    b.style.maxWidth = "320px";
    st.insertBefore(b, $("#btn-play"));
    b.onclick = () => go("arbol");
    $("#btn-play").style.cssText = "width:64px;height:64px;font-size:1.5rem;margin-top:22px";
    st.querySelector(".vol").textContent = "o mirá primero nuestro video de Navidad 🔊";
    $("#btn-skip-start").hidden = true;
  }

  $("#btn-play").onclick = play;
  $("#btn-skip-start").onclick = () => finish(true);
  $("#btn-skip").onclick = () => finish(true);
  $("#btn-mute").onclick = () => { muted = !muted; $("#btn-mute").textContent = muted ? "🔇" : "🔊"; if (master) master.gain.value = muted ? 0 : VOL; };
  $("#btn-again").onclick = play;
  $("#go-foto").onclick = () => go("marcos");
  $("#go-msg").onclick = () => go("arbol", true);
  $("#go-ver").onclick = () => go("arbol");
  document.querySelectorAll("[data-intro]").forEach((b) => (b.onclick = reopen));
  // Link directo a una pestaña (…/#arbol o …/#marcos): sin intro.
  if (!(window.NavApp && window.NavApp.linkMensaje)) { const h = location.hash.slice(1); if (h === "arbol" || h === "marcos") go(h); }
})();
