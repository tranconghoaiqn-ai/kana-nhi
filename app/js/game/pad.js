"use strict";
/* The writing pad: an SVG square in KanjiVG's 109-unit box.
   Layers from bottom to top: practice grid, faded model letter, stroke animation, finished strokes, hint (numbered dot + arrow), the live stroke.
   Input: Pointer Events, so S Pen, finger and mouse all work. While a pen is in use, touches are ignored (a palm resting on the screen),
   and coalesced events give every point the tablet reports, for a smooth line. */
const NS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

function createPad(host, { onStroke, onDone }) {
  const svg = svgEl("svg", { viewBox: "0 0 109 109", class: "pad-svg", role: "img", "aria-label": "Khung tập viết" }, host);
  const grid = svgEl("g", { class: "grid-l" }, svg);
  svgEl("rect", { x: 1, y: 1, width: 107, height: 107, rx: 6, class: "frame" }, grid);
  svgEl("line", { x1: 54.5, y1: 3, x2: 54.5, y2: 106, class: "guide" }, grid);
  svgEl("line", { x1: 3, y1: 54.5, x2: 106, y2: 54.5, class: "guide" }, grid);
  const modelG = svgEl("g", { class: "model" }, svg), animG = svgEl("g", { class: "anim" }, svg), inkG = svgEl("g", { class: "ink" }, svg),
    failG = svgEl("g", { class: "fail" }, svg), hintG = svgEl("g", { class: "hint" }, svg);
  const live = svgEl("path", { class: "live", d: "" }, svg);
  const S = { ch: "", strokes: null, mode: "watch", idx: 0, mistakes: [], fails: 0, hint: false, t0: 0, anim: 0, guides: true, ease: 1, focus: -1 };

  function load(ch, mode) {
    S.ch = ch; S.strokes = STROKES[ch]; S.mode = mode; S.idx = 0; S.mistakes = []; S.fails = 0; S.hint = false; S.focus = -1; S.t0 = Date.now(); S.anim++;
    [modelG, animG, inkG, failG, hintG].forEach(g => { g.textContent = ""; }); live.setAttribute("d", "");
    S.strokes.d.forEach((d, i) => svgEl("path", { d, "data-i": i }, modelG));
    modelG.style.opacity = mode === "free" ? 0 : 1;
    drawHint();
  }
  /* numbered dot where the next stroke starts, and an arrow along its first part */
  function drawHint() {
    hintG.textContent = "";
    const show = S.mode === "trace" || (S.mode === "free" && (S.hint || S.fails >= 2));
    if (!show || !S.strokes || S.idx >= S.strokes.d.length) return;
    if (S.mode === "free") svgEl("path", { d: S.strokes.d[S.idx], class: "ghost" }, hintG);
    else if (S.focus === S.idx) svgEl("path", { d: S.strokes.d[S.idx], class: "focus" }, hintG);
    const p = S.strokes.pts[S.idx], a = p[0], b = p[Math.min(5, p.length - 1)];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    const g = svgEl("g", { transform: `translate(${a[0]} ${a[1]})` }, hintG);
    svgEl("path", { d: "M5 0 L15 0 M11 -4 L15 0 L11 4", class: "arrow", transform: `rotate(${ang})` }, g);
    svgEl("circle", { r: 5.2, class: "dot" }, g);
    const t = svgEl("text", { y: 2.4, class: "num" }, g); t.textContent = S.idx + 1;
  }
  function animate(speed = 1) {
    const token = ++S.anim; animG.textContent = ""; inkG.textContent = ""; hintG.textContent = "";
    const paths = S.strokes.d.map(d => svgEl("path", { d }, animG));
    paths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L + " " + L; p.style.strokeDashoffset = L; });
    return new Promise(done => {
      let i = 0, t0 = 0;
      function frame(t) {
        if (token !== S.anim) return done(false);
        if (i >= paths.length) { setTimeout(() => { if (token === S.anim) { animG.textContent = ""; drawHint(); } done(true); }, 500); return; }
        const p = paths[i], L = p.getTotalLength(), dur = (350 + L * 9) / speed;
        if (!t0) t0 = t;
        const k = Math.max(0, Math.min(1, (t - t0) / dur)); p.style.strokeDashoffset = L * (1 - k);
        if (k >= 1) { i++; t0 = t + 250 / speed; }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  /* Cú writes one stroke slowly (hint level 3), then the child writes it: the strokes already done stay */
  function playStroke(idx = S.idx, speed = 0.7) {
    if (!S.strokes || idx >= S.strokes.d.length) return Promise.resolve(false);
    const token = ++S.anim; animG.textContent = "";
    const p = svgEl("path", { d: S.strokes.d[idx], class: "solo" }, animG), L = p.getTotalLength();
    p.style.strokeDasharray = L + " " + L; p.style.strokeDashoffset = L;
    return new Promise(done => {
      let t0 = 0;
      function frame(t) {
        if (token !== S.anim) return done(false);
        if (!t0) t0 = t;
        const k = Math.max(0, Math.min(1, (t - t0) / ((350 + L * 9) / speed))); p.style.strokeDashoffset = L * (1 - k);
        if (k < 1) return requestAnimationFrame(frame);
        setTimeout(() => { if (token === S.anim) animG.textContent = ""; done(true); }, 600);
      }
      requestAnimationFrame(frame);
    });
  }
  /* hint level 2 while tracing: the stroke to write lights up */
  function focus(idx = S.idx) { S.focus = idx; drawHint(); }
  function setEase(v) { S.ease = v > 0 ? v : 1; }

  /* --- input --- */
  let pts = null, pid = null, lastPen = 0, width = 5.5;
  const toBox = e => { const m = svg.getScreenCTM().inverse(); const q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; const r = q.matrixTransform(m); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10]; };
  const pathOf = p => "M" + p.map(q => q[0] + " " + q[1]).join("L");
  svg.addEventListener("pointerdown", e => {
    if (S.mode === "watch" || !S.strokes || S.idx >= S.strokes.d.length) return;
    if (e.pointerType === "pen") lastPen = Date.now();
    else if (e.pointerType === "touch" && Date.now() - lastPen < 1500) return;
    if (pid !== null) return;
    pid = e.pointerId; svg.setPointerCapture(pid); e.preventDefault();
    pts = [toBox(e)]; width = e.pointerType === "pen" && e.pressure ? 3.5 + e.pressure * 4 : 5.5;
    live.style.strokeWidth = width; live.setAttribute("d", pathOf(pts));
  });
  svg.addEventListener("pointermove", e => {
    if (e.pointerId !== pid) return;
    if (e.pointerType === "pen") lastPen = Date.now();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const c of (evs.length ? evs : [e])) pts.push(toBox(c));
    live.setAttribute("d", pathOf(pts));
  });
  const end = e => {
    if (e.pointerId !== pid) return;
    pid = null; const user = pts; pts = null; live.setAttribute("d", "");
    if (user && user.length) finish(user);
  };
  svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);

  function finish(user) {
    const level = S.mode === "free" ? 1 : 0, model = S.strokes.pts;
    const res = Stroke.match(user, model, S.idx, level, S.ease);
    if (res.ok) {
      svgEl("path", { d: S.strokes.d[S.idx], class: "done-stroke" }, inkG);
      S.idx++; S.fails = 0; S.hint = false; S.focus = -1; drawHint();
      onStroke && onStroke({ ...res, idx: S.idx - 1, left: S.strokes.d.length - S.idx });
      if (S.idx >= S.strokes.d.length) setTimeout(() => onDone && onDone({ ch: S.ch, mode: S.mode, mistakes: S.mistakes.slice(), strokes: S.strokes.d.length, sec: (Date.now() - S.t0) / 1000 }), 450);
    } else {
      S.mistakes.push({ stroke: S.idx, reason: res.reason }); S.fails++;
      const f = svgEl("path", { d: pathOf(user), class: "bad" }, failG); f.style.strokeWidth = width;
      setTimeout(() => f.remove(), 700);
      host.classList.remove("shake"); void host.offsetWidth; host.classList.add("shake");
      drawHint();
      onStroke && onStroke({ ...res, idx: S.idx });
    }
  }
  function clear() { load(S.ch, S.mode); }
  function showHint() { S.hint = true; drawHint(); }
  function setGuides(v) { S.guides = v; grid.style.display = v ? "" : "none"; }
  /* for tests and the AI host: draw a stroke from model points, as if a child had written it */
  function simulate(points) { finish(points); }
  return { load, animate, playStroke, focus, setEase, clear, showHint, setGuides, simulate, state: S, svg };
}
