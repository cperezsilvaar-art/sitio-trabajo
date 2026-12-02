// Intro tipo "video" (≈29 s) con música original generada en el navegador (sin archivos ni derechos de autor).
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
  $("#tree-intro").innerHTML = treeSVG();
  $("#tree-menu").innerHTML = treeSVG();

  // ---------- Fondo animado (nieve + destellos) ----------
  const cv = $("#intro-bg"), cx = cv.getContext("2d");
  let flakes = [], glows = [], bgOn = true;
  function size() {
    cv.width = innerWidth; cv.height = innerHeight;
    flakes = Array.from({ length: 110 }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * 3, s: 0.4 + Math.random(), d: Math.random() * 6 }));
    glows = Array.from({ length: 26 }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 6 + Math.random() * 30, a: Math.random() * 6, c: Math.random() < 0.6 ? "216,178,94" : "63,167,181" }));
  }
  size(); addEventListener("resize", size);
  function bgLoop() {
    if (!bgOn) return;
    cx.clearRect(0, 0, cv.width, cv.height);
    glows.forEach((g) => { g.a += 0.02; g.y -= 0.15; if (g.y < -40) g.y = cv.height + 40; const al = 0.25 + Math.sin(g.a) * 0.15; const gr = cx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r); gr.addColorStop(0, `rgba(${g.c},${al})`); gr.addColorStop(1, `rgba(${g.c},0)`); cx.fillStyle = gr; cx.beginPath(); cx.arc(g.x, g.y, g.r, 0, 7); cx.fill(); });
    cx.fillStyle = "rgba(255,255,255,.85)";
    flakes.forEach((f) => { f.y += f.s; f.d += 0.012; f.x += Math.sin(f.d) * 0.5; if (f.y > cv.height) { f.y = -5; f.x = Math.random() * cv.width; } cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 7); cx.fill(); });
    requestAnimationFrame(bgLoop);
  }
  bgLoop();

  // ---------- Música ----------
  const BPM = 104, BEAT = 60 / BPM, BAR = BEAT * 4, BARS = 12, END = BARS * BAR + 1.6; // ≈ 29.3 s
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
    master = ac.createGain(); master.gain.value = 0.9;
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
  function sleigh(t, v) {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 7000;
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    s.connect(hp); hp.connect(g); out(g, 0.2); s.start(t); s.stop(t + 0.15);
  }
  function kick(t, v) {
    const o = ac.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); out(g, 0); o.start(t); o.stop(t + 0.32);
  }
  function scheduleMusic(t0) {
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
  const SCENE_LEN = BAR * 1.5;
  let raf = null, startT = 0, clock = null, running = false;

  function play() {
    $("#intro-start").hidden = true; $("#intro-menu").hidden = true; $("#intro-hud").hidden = false;
    bgOn || (bgOn = true);
    try { if (!ac) setupAudio(); if (ac && ac.state === "suspended") ac.resume(); } catch (e) { ac = null; }
    if (ac) { master.gain.value = muted ? 0 : 0.9; startT = ac.currentTime + 0.15; scheduleMusic(startT); clock = () => ac.currentTime - startT; }
    else { const p0 = performance.now() + 150; clock = () => (performance.now() - p0) / 1000; }
    running = true;
    tick();
  }
  function tick() {
    if (!running) return;
    const t = clock();
    const idx = Math.max(0, Math.floor(t / SCENE_LEN));
    scenes.forEach((s, i) => s.classList.toggle("on", t >= 0 && i === Math.min(idx, scenes.length - 1)));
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
    running = false; cancelAnimationFrame(raf);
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
  $("#btn-mute").onclick = () => { muted = !muted; $("#btn-mute").textContent = muted ? "🔇" : "🔊"; if (master) master.gain.value = muted ? 0 : 0.9; };
  $("#btn-again").onclick = play;
  $("#go-foto").onclick = () => go("marcos");
  $("#go-msg").onclick = () => go("arbol", true);
  $("#go-ver").onclick = () => go("arbol");
  document.querySelectorAll("[data-intro]").forEach((b) => (b.onclick = reopen));
})();
