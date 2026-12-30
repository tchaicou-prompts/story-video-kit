// Kit dos Stories Your Band (HyperFrames + GSAP). Fundo SEMPRE a mata da logo com câmera viva, folhas, poeira de luz.
// Uso: const sk = SK(tl, { D, seed }); ... sk.* ... (tudo determinístico e seek-safe; nenhum tween em tempo negativo)
window.SK = function (tl, cfg) {
  const D = cfg.D;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  let seed = cfg.seed || 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const IR = { immediateRender: false };

  // seek-safe: propriedade só no "from" é repetida no "to"
  const _fromTo = tl.fromTo.bind(tl);
  tl.fromTo = (targets, from, to, pos) => {
    const extra = {};
    for (const k of Object.keys(from || {})) if (k !== "immediateRender" && !(k in to)) extra[k] = from[k];
    return _fromTo(targets, from, { ...to, ...extra }, pos);
  };

  // ---------------- camadas de fundo (injetadas; sem mídia) ----------------
  const cam = $("#cam");
  cam.innerHTML = `
    <div id="world"><img src="assets/brand/mata_limpa.png" alt="" /></div>
    <div class="mood" id="mDim"></div><div class="mood" id="mBlue"></div><div class="mood" id="mWarm"></div>
    <div class="mood" id="mGold"></div><div class="mood" id="mNight"></div><div class="mood" id="mStage"></div>
    <div id="beams"></div>
    <div class="fg" id="fgL" style="left: -260px; top: 1460px; width: 760px; height: 620px; background-size: 2160px 3840px; background-position: -40px -3280px"></div>
    <div class="fg" id="fgR" style="left: 620px; top: 1520px; width: 760px; height: 600px; background-size: 2160px 3840px; background-position: -1240px -3300px"></div>
    <div id="gTop"></div><div id="gBot"></div>
    <div id="leaves"></div><div id="motes"></div>`;
  const LEAF = (c) => `<svg class="leaf o" viewBox="0 0 46 26" width="46" height="26"><path d="M2 13 C12 0 34 0 44 13 C34 26 12 26 2 13 Z" fill="${c}"/><path d="M4 13 L42 13" stroke="rgba(0,0,0,0.25)" stroke-width="2"/></svg>`;
  const LC = ["#7fb23a", "#59742d", "#9cc45a", "#edd35c", "#4c6b2a"];
  $("#leaves").innerHTML = Array.from({ length: 14 }, (_, i) => LEAF(LC[i % 5])).join("");
  $("#motes").innerHTML = Array.from({ length: 18 }, () => `<div class="mote o"></div>`).join("");
  const over = $("#over");
  over.insertAdjacentHTML("afterbegin", `<div id="wind"></div><div id="burst"></div><div class="sglow" id="sgO" style="left:-450px;top:-250px;background:radial-gradient(circle,rgba(255,154,46,.9),rgba(255,154,46,0) 65%)"></div><div class="sglow" id="sgG" style="left:630px;top:1250px;background:radial-gradient(circle,rgba(127,178,58,.9),rgba(127,178,58,0) 65%)"></div><div class="sglow" id="sgB" style="left:630px;top:-250px;background:radial-gradient(circle,rgba(111,191,232,.9),rgba(111,191,232,0) 65%)"></div>`);
  $("#wind").innerHTML = Array.from({ length: 16 }, (_, i) => LEAF(LC[(i + 2) % 5])).join("");
  over.insertAdjacentHTML("beforeend", `<div id="flash"></div>
    <div id="leak" style="position:absolute;left:-1400px;top:-300px;width:1200px;height:2600px;transform:rotate(18deg);mix-blend-mode:screen;opacity:0;visibility:hidden;background:linear-gradient(90deg,rgba(255,154,46,0) 0%,rgba(255,170,70,.75) 35%,rgba(255,236,160,.95) 50%,rgba(255,120,60,.6) 65%,rgba(255,154,46,0) 100%);filter:blur(30px)"></div>
    <div id="band" style="position:absolute;left:-1600px;top:-400px;width:900px;height:2800px;transform:rotate(-20deg);opacity:0;visibility:hidden;background:linear-gradient(90deg,#edd35c 0 30%,#ff9a2e 30% 62%,#7fb23a 62% 82%,#6fbfe8 82% 100%);box-shadow:0 0 80px rgba(0,0,0,.5)"></div>
    <div id="scanFx" style="position:absolute;inset:0;opacity:0;visibility:hidden;background:repeating-linear-gradient(0deg,rgba(0,0,0,.32) 0 3px,rgba(255,255,255,.05) 3px 7px)"></div>
    <div id="irisT" style="position:absolute;left:0;top:0;width:1080px;height:1920px;opacity:0;visibility:hidden;background:linear-gradient(rgba(6,14,10,.55),rgba(6,14,10,.75)),url(assets/brand/mata_limpa.png) 50% 50%/1180px 2098px no-repeat"></div>`);

  const sk = { tl, rnd, IR, $, $$ };

  // ---------------- básicos ----------------
  sk.on = (s, t) => tl.set(s, { autoAlpha: 1 }, t);
  sk.off = (s, t) => tl.set(s, { autoAlpha: 0 }, t);
  sk.pop = (s, t, o = {}) => tl.fromTo(s, { autoAlpha: 0, scale: o.from ?? 0.2, rotation: o.r0 ?? (o.r ?? 0) - 12 }, { autoAlpha: 1, scale: 1, rotation: o.r ?? 0, duration: o.d ?? 0.42, ease: o.ease ?? "back.out(2.6)", ...IR }, t);
  sk.slam = (s, t, o = {}) => tl.fromTo(s, { autoAlpha: 0, y: o.y ?? 60, scale: o.from ?? 0.7, filter: "blur(12px)", rotation: o.r0 ?? 0 }, { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)", rotation: o.r ?? 0, duration: o.d ?? 0.34, ease: o.ease ?? "back.out(2.2)", ...IR }, t);
  sk.big = (s, t, o = {}) => tl.fromTo(s, { autoAlpha: 0, scale: o.from ?? 2.6, filter: "blur(18px)", rotation: o.r0 ?? 0 }, { autoAlpha: 1, scale: 1, filter: "blur(0px)", rotation: o.r ?? 0, duration: o.d ?? 0.26, ease: "power4.in", ...IR }, t);
  sk.words = (s, t, st = 0.07, o = {}) => {
    tl.set(s, { autoAlpha: 1 }, t);
    tl.fromTo(`${s} .wd`, { autoAlpha: 0, y: o.y ?? 70, rotation: o.r ?? -6, scale: 0.7, filter: "blur(10px)" }, { autoAlpha: 1, y: 0, rotation: 0, scale: 1, filter: "blur(0px)", duration: 0.34, ease: "back.out(2.2)", stagger: st, ...IR }, t);
  };
  sk.stamp = (s, t, r = -7) => {
    tl.fromTo(s, { autoAlpha: 0, scale: 2.8, rotation: r - 16 }, { autoAlpha: 1, scale: 1, rotation: r, duration: 0.24, ease: "power4.in", ...IR }, t);
    tl.fromTo(s, { scale: 1 }, { scale: 1.07, duration: 0.07, yoyo: true, repeat: 1, ease: "power1.out", ...IR }, t + 0.24);
  };
  const V = { L: [-1300, 0], R: [1300, 0], U: [0, -1600], D: [0, 1600] };
  sk.fly = (s, t, dir = "L", o = {}) => tl.fromTo(s, { autoAlpha: 1, x: V[dir][0], y: V[dir][1], rotation: o.r0 ?? 0, filter: "blur(16px)" }, { x: 0, y: 0, rotation: o.r ?? 0, filter: "blur(0px)", duration: o.d ?? 0.5, ease: o.ease ?? "power4.out", ...IR }, t);
  sk.whipOut = (s, t, dir = "L", d = 0.3) => tl.fromTo(s, { autoAlpha: 1, x: 0, y: 0, filter: "blur(0px)" }, { autoAlpha: 0, x: V[dir][0], y: V[dir][1], filter: "blur(16px)", duration: d, ease: "power3.in", ...IR }, t);
  sk.out = (s, t, d = 0.22) => tl.fromTo(s, { autoAlpha: 1, filter: "blur(0px)" }, { autoAlpha: 0, filter: "blur(10px)", duration: d, ease: "power2.in", ...IR }, t);
  sk.shake = (s, t, amp = 18, n = 6) => {
    for (let i = 0; i < n; i++) tl.fromTo(s, { x: i ? (i % 2 ? amp : -amp) * (1 - (i - 1) / n) : 0 }, { x: (i % 2 ? -amp : amp) * (1 - i / n), duration: 0.045, ease: "none", ...IR }, t + i * 0.045);
    tl.fromTo(s, { x: (n % 2 ? amp : -amp) * (1 - (n - 1) / n) }, { x: 0, duration: 0.06, ...IR }, t + n * 0.045);
  };
  sk.flash = (t, a = 0.85, d = 0.1) => tl.fromTo("#flash", { autoAlpha: a }, { autoAlpha: 0, duration: d, ease: "power2.out", ...IR }, t);
  sk.burst = (t, y = 960, a = 0.9) => { tl.set("#burst", { y: y - 1000 }, t); tl.fromTo("#burst", { autoAlpha: a, scale: 0.2 }, { autoAlpha: 0, scale: 1.3, duration: 0.6, ease: "power2.out", ...IR }, t); };
  sk.glow = (id, t, a = 0.6, d = 0.45) => tl.fromTo(id, { opacity: a }, { opacity: 0, duration: d, ease: "power2.out", ...IR }, t);
  sk.floaty = (s, t, d, amp = 12, rot = 1.2) => tl.fromTo(s, { y: 0, rotation: 0 }, { y: -amp, rotation: rot, duration: d / 2, ease: "sine.inOut", yoyo: true, repeat: 1, ...IR }, t);
  sk.zoomDrift = (s, t, d, s0 = 1, s1 = 1.08) => tl.fromTo(s, { scale: s0 }, { scale: s1, duration: d, ease: "sine.inOut", ...IR }, t);
  sk.mood = (id, t, v, d = 0.5) => tl.to(id, { opacity: v, duration: d, ease: "sine.inOut" }, t);
  sk.draw = (s, t, d = 0.45, ease = "power2.inOut") => { tl.set(s, { autoAlpha: 1, strokeDasharray: 1 }, t); tl.fromTo(s, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d, ease, ...IR }, t); };
  sk.count = (el, t, d, a, b, fmt = (v) => Math.round(v)) => { const o = { v: a }; const node = $(el); tl.fromTo(o, { v: a }, { v: b, duration: d, ease: "power2.out", onUpdate: () => (node.textContent = fmt(o.v)), ...IR }, t); };
  // palavras dos títulos .kw separadas em .wd
  sk.splitWords = () => $$(".kw").forEach((el) => {
    const walk = (node) => Array.from(node.childNodes).forEach((c) => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((p) => { if (!p) return; if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p)); else { const s = document.createElement("span"); s.className = "wd"; s.textContent = p; frag.appendChild(s); } });
        node.replaceChild(frag, c);
      } else if (c.nodeType === 1 && !c.classList.contains("wd")) walk(c);
    });
    walk(el);
  });

  // ---------------- câmera da mata ----------------
  let W = { x: 0, y: 0, scale: 1 };
  const camV = (fx, fy, s) => { let x = 540 - fx * s, y = 960 - fy * s; x = Math.min(0, Math.max(1080 - 1080 * s, x)); y = Math.min(0, Math.max(1920 - 1920 * s, y)); return { x, y, scale: s }; };
  sk.worldSet = (t, fx, fy, s) => { const v = camV(fx, fy, s); tl.set("#world", v, t); W = v; };
  sk.worldTo = (t, fx, fy, s, d, ease = "sine.inOut") => { const v = camV(fx, fy, s); tl.fromTo("#world", { ...W }, { ...v, duration: d, ease, ...IR }, t); W = v; };
  sk.whipBlur = (t, d = 0.5, amt = 18) => {
    tl.fromTo("#world", { filter: "blur(0px)" }, { filter: `blur(${amt}px)`, duration: d / 2, ease: "power2.in", ...IR }, t);
    tl.fromTo("#world", { filter: `blur(${amt}px)` }, { filter: "blur(0px)", duration: d / 2, ease: "power2.out", ...IR }, t + d / 2);
  };
  const windLeaves = $$("#wind .leaf");
  sk.gust = (t, dir = 1) => windLeaves.forEach((l) => {
    const y0 = 150 + rnd() * 1500, dy = (rnd() - 0.5) * 500, sc = 0.8 + rnd() * 1.6;
    tl.fromTo(l, { autoAlpha: 1, x: dir > 0 ? -120 - rnd() * 400 : 1200 + rnd() * 400, y: y0, rotation: rnd() * 360, scale: sc }, { x: dir > 0 ? 1300 : -200, y: y0 + dy, rotation: "+=" + dir * 540, duration: 0.55 + rnd() * 0.3, ease: "power2.in", ...IR }, t + rnd() * 0.15);
    tl.set(l, { autoAlpha: 0 }, t + 1.1);
  });
  // troca de cena com whip pela mata + rajada de folhas
  sk.whip = (t, fx, fy, s, dir = 1) => { sk.gust(t, dir); sk.whipBlur(t, 0.55, 22); sk.worldTo(t, fx, fy, s, 0.55, "power3.inOut"); };
  // fachos de luz de palco (sobre a mata, modo screen)
  sk.beams = (cols) => { $("#beams").innerHTML = cols.map((c, i) => `<div class="beam" id="bm${i}" style="left:${80 + i * (920 / Math.max(1, cols.length - 1)) - 130}px;background:linear-gradient(180deg,${c} 0%,rgba(0,0,0,0) 85%)"></div>`).join(""); };
  sk.beamSwing = (t, d, a = 0.75) => $$("#beams .beam").forEach((b, i) => {
    tl.fromTo(b, { opacity: 0, rotation: (i % 2 ? 1 : -1) * 22 }, { opacity: a, rotation: (i % 2 ? -1 : 1) * 18, duration: d, ease: "sine.inOut", ...IR }, t);
  });

  // camadas que nunca param: folhas, poeira, folhagem
  $$("#leaves .leaf").forEach((l) => {
    const per = 9 + rnd() * 6, f = rnd(), y0 = rnd() * 1700, dy = 300 + rnd() * 300, rot = 720 * (rnd() > 0.5 ? 1 : -1);
    const n = Math.max(0, Math.ceil((D - per * (1 - f)) / per) - 1);
    tl.set(l, { autoAlpha: 0.85, scale: 0.6 + rnd() * 0.9 }, 0);
    tl.fromTo(l, { x: -80 + 1240 * f, y: y0 + dy * f, rotation: rot * f }, { x: 1160, y: y0 + dy, rotation: rot, duration: per * (1 - f), ease: "none", ...IR }, 0);
    tl.fromTo(l, { x: -80, y: y0, rotation: 0 }, { x: 1160, y: y0 + dy, rotation: rot, duration: per, ease: "none", repeat: n, ...IR }, per * (1 - f));
  });
  $$("#motes .mote").forEach((m) => {
    const per = 6 + rnd() * 5, x0 = rnd() * 1080, y0 = 400 + rnd() * 1400, sc = 0.8 + rnd() * 2.2;
    tl.set(m, { autoAlpha: 1, scale: sc, x: x0 }, 0);
    tl.fromTo(m, { y: y0, opacity: 0 }, { y: y0 - 500, opacity: 0.9, duration: per, ease: "sine.inOut", yoyo: true, repeat: Math.max(0, Math.floor(D / per)), ...IR }, rnd() * 1.5);
  });
  tl.fromTo("#fgL", { x: 0, y: 0 }, { x: 60, y: -30, duration: 7, ease: "sine.inOut", yoyo: true, repeat: Math.max(0, Math.ceil(D / 7)), ...IR }, 0);
  tl.fromTo("#fgR", { x: 0, y: 0 }, { x: -50, y: -40, duration: 8, ease: "sine.inOut", yoyo: true, repeat: Math.max(0, Math.ceil(D / 8)), ...IR }, 0);

  // ---------------- ritmo ----------------
  // batidas no tempo do story: bpm + 1ª batida (no tempo do story)
  sk.grid = (bpm, first, from = 0, to = D) => { const P = 60 / bpm, out = []; let t = first; while (t > from + P) t -= P; for (; t < to; t += P) if (t >= from) out.push(+t.toFixed(3)); return out; };
  // pulso no #stage (ou outro alvo) a cada N batidas
  sk.pulse = (beats, every = 2, amp = 0.014, sel = "#stage", skip = []) => beats.filter((b, i) => i % every === 0 && !skip.some(([a, z]) => b >= a && b <= z)).forEach((b) => {
    tl.fromTo(sel, { scale: 1 }, { scale: 1 + amp, duration: 0.07, ease: "power2.out", ...IR }, b);
    tl.fromTo(sel, { scale: 1 + amp }, { scale: 1, duration: 0.3, ease: "power2.out", ...IR }, b + 0.07);
  });
  // brilhos nas bordas alternando cores (nunca no centro)
  sk.edgeGlow = (beats, every = 2, a = 0.5) => beats.filter((b, i) => i % every === 0).forEach((b, i) => sk.glow(["#sgO", "#sgG", "#sgB"][i % 3], b, a, 0.42));
  // soco de zoom num vídeo/janela na batida
  sk.punch = (sel, beats, amp = 0.035) => beats.forEach((b) => {
    tl.fromTo(sel, { scale: 1 }, { scale: 1 + amp, duration: 0.06, ease: "power2.out", ...IR }, b);
    tl.fromTo(sel, { scale: 1 + amp }, { scale: 1, duration: 0.32, ease: "power2.out", ...IR }, b + 0.06);
  });

  // ---------------- janelas de vídeo ----------------
  // entra voando com borda creme levemente girada; sai com whip
  sk.winIn = (s, t, dir = "R", r = -1.5) => sk.fly(s, t, dir, { r0: dir === "L" ? -8 : 8, r, d: 0.45 });
  // revela em círculo a partir de um ponto
  sk.circleIn = (s, t, x, y, d = 0.5) => { tl.set(s, { autoAlpha: 1 }, t); tl.fromTo(s, { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(2300px at ${x}px ${y}px)`, duration: d, ease: "expo.out", ...IR }, t); };
  sk.circleOut = (s, t, x, y, d = 0.45) => tl.fromTo(s, { clipPath: `circle(2300px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)`, duration: d, ease: "expo.in", ...IR }, t);

  // ---------------- transições extras (Reels) ----------------
  // vazamento de luz quente atravessando a tela (cobre o corte em t)
  sk.leak = (t, d = 0.7) => { tl.fromTo("#leak", { autoAlpha: 1, x: 0 }, { autoAlpha: 1, x: 3000, duration: d, ease: "power2.inOut", ...IR }, t - d / 2); tl.set("#leak", { autoAlpha: 0 }, t + d / 2 + 0.02); };
  // faixa diagonal colorida (cores da marca) varre a tela; o corte acontece com a tela coberta
  sk.band = (t, d = 0.5) => { tl.fromTo("#band", { autoAlpha: 1, x: 0 }, { autoAlpha: 1, x: 3400, duration: d, ease: "power3.inOut", ...IR }, t - d / 2); tl.set("#band", { autoAlpha: 0 }, t + d / 2 + 0.02); };
  // glitch: linhas de TV + tremida horizontal + troca de matiz por 0,25 s
  sk.glitch = (t, sel = "#stage", d = 0.26) => {
    tl.fromTo("#scanFx", { autoAlpha: 0.9 }, { autoAlpha: 0, duration: d, ease: "steps(4)", ...IR }, t);
    [0, 1, 2, 3, 4].forEach((i) => tl.fromTo(sel, { x: [18, -26, 12, -8, 0][i], filter: `hue-rotate(${[60, -40, 30, 0, 0][i]}deg) saturate(${[2, 1.6, 1.3, 1, 1][i]})` }, { x: [18, -26, 12, -8, 0][i], filter: `hue-rotate(${[60, -40, 30, 0, 0][i]}deg) saturate(${[2, 1.6, 1.3, 1, 1][i]})`, duration: 0.05, ...IR }, t + i * 0.05));
    tl.set(sel, { x: 0, filter: "none" }, t + d);
  };
  // íris: fecha em círculo num ponto e abre de novo (corte no meio)
  sk.iris = (t, x = 540, y = 960, d = 0.5) => {
    tl.set("#irisT", { autoAlpha: 1 }, t - d / 2);
    tl.fromTo("#irisT", { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(2300px at ${x}px ${y}px)`, duration: d / 2, ease: "power3.in", ...IR }, t - d / 2);
    tl.fromTo("#irisT", { clipPath: `circle(2300px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)`, duration: d / 2, ease: "power3.out", ...IR }, t);
    tl.set("#irisT", { autoAlpha: 0 }, t + d / 2 + 0.02);
  };
  // entrada com zoom + desfoque (de dentro pra fora) e entrada girando
  sk.zoomIn = (s, t, d = 0.35) => tl.fromTo(s, { autoAlpha: 1, scale: 1.6, filter: "blur(24px)" }, { scale: 1, filter: "blur(0px)", duration: d, ease: "power3.out", ...IR }, t);
  sk.spinIn = (s, t, d = 0.45, r = 90) => tl.fromTo(s, { autoAlpha: 1, scale: 0.3, rotation: r, filter: "blur(16px)" }, { scale: 1, rotation: 0, filter: "blur(0px)", duration: d, ease: "back.out(1.6)", ...IR }, t);
  // palavras que pulam na batida (cada .wd do seletor sobe numa batida)
  sk.bounceWords = (s, beatsList) => $$(`${s} .wd`).forEach((w, i) => { const t = beatsList[i % beatsList.length]; if (t != null) tl.fromTo(w, { y: 0, scale: 1 }, { y: -26, scale: 1.12, duration: 0.09, yoyo: true, repeat: 1, ease: "power2.out", ...IR }, t); });
  // contorno da janela pisca na batida
  sk.borderBeat = (s, beatsList, c = "#edd35c") => beatsList.forEach((t) => tl.fromTo(s, { boxShadow: `0 0 0 10px ${c}, 0 0 60px 10px ${c}` }, { boxShadow: "0 0 0 0px rgba(0,0,0,0), 0 30px 80px rgba(0,0,0,.55)", duration: 0.32, ease: "power2.out", ...IR }, t));

  // ---------------- cartela final (logo + convite + WhatsApp + @) ----------------
  // elementos estáticos em #end (ver build); t = início; o último segundo fica parado para o loop/leitura
  sk.endCard = (t, o = {}) => {
    tl.set("#endPanel", { autoAlpha: 1 }, t);
    tl.fromTo("#endPanel", { clipPath: "circle(0px at 540px 960px)" }, { clipPath: "circle(1400px at 540px 960px)", duration: 0.45, ease: "expo.out", ...IR }, t);
    sk.gust(t, 1);
    tl.fromTo("#endLogo", { autoAlpha: 0, scale: 1.4, rotation: -8, filter: "blur(14px)" }, { autoAlpha: 1, scale: 1, rotation: -2, filter: "blur(0px)", duration: 0.42, ease: "back.out(2)", ...IR }, t + 0.12);
    sk.slam("#eA", t + 0.35, { y: 30 });
    sk.stamp("#eB", t + 0.6, -2);
    sk.slam("#eWpp", t + 0.85, { y: 30, from: 0.85, ease: "back.out(2.4)" });
    sk.slam("#eIg", t + 1.0, { y: 20, from: 0.95, d: 0.4 });
    if ($("#eHint")) sk.slam("#eHint", t + 1.15, { y: 20, from: 0.9 });
    tl.fromTo("#endLogo", { y: 0 }, { y: -12, duration: 1.1, ease: "sine.inOut", yoyo: true, repeat: Math.max(0, Math.floor((D - t - 1.6) / 1.1)), ...IR }, t + 0.6);
    tl.fromTo("#eWpp > div", { scale: 1 }, { scale: 1.06, duration: 0.18, yoyo: true, repeat: 1, ease: "sine.inOut", ...IR }, t + 1.6);
    sk.burst(t + 0.15, 700, 0.7);
  };

  return sk;
};
