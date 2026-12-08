"use strict";
/* Bridge for a host app (the future AI Assistant). The host loads Kana Nhí in an iframe with ?embed=1 and receives
   { source: "kana-nhi", type, data } messages. Types: ready, profile-added, letter-open, practice-done, quiz-done.
   The host may send { target: "kana-nhi", cmd } with cmd:
     "progress"  -> every learner on this device: name, letters known, minutes, streak;
     "context"   -> the current learner's full summary (Coach.context), for an AI model to coach from;
     "plan"      -> the current learner's plan for today;
     "open", ch  -> opens that letter (the AI can send the child straight to the letter it recommends);
     "quiz", set -> starts a quiz round on that set (hira, hiraD, kata, kataD).
   Outside an iframe the same events fire on window as "kana-nhi:<type>" CustomEvents.
   Nhà Học Nhí (the family hub) opens the game with ?embed=1&hub=1&child=<childId> and speaks the shared bridge:
     "hello", child {id, name, av} -> uses (or makes) the profile linked to that child and answers with its summary;
     "summary" (all: true)        -> the summary of the current child, or of every linked child;
     "pause"                      -> leaves the writing pad (time is up) and answers { paused: true }.
   After each practice or quiz the game also sends a "summary" on its own.
   "Hỏi Cú Sensei" inside the hub sends { type: "ask", id, data: { question, context } } and the hub answers with
   { cmd: "answer", re: id, reply, ai }: the hub holds the family sign-in and the AI call, so this game never sees a token. ?quiet=1 = loaded hidden, only to answer. */
const Bridge = (() => {
  const params = new URLSearchParams(location.search);
  const embedded = params.get("embed") === "1" && window.parent !== window;
  const hub = embedded && params.get("hub") === "1", quiet = hub && params.get("quiet") === "1", childParam = hub && !quiet ? params.get("child") : null;
  if (quiet) Voice.say = Voice.seq = () => {};
  if (childParam) document.documentElement.classList.add("in-hub");
  function post(msg) { try { window.parent.postMessage(msg, "*"); } catch (e) {} }
  function emit(type, data) {
    const detail = data || {};
    try { window.dispatchEvent(new CustomEvent("kana-nhi:" + type, { detail })); } catch (e) {}
    if (embedded) post({ source: "kana-nhi", type, data: detail });
    const p = me();
    if (hub && p && p.childId && (type === "practice-done" || type === "quiz-done")) post({ source: "kana-nhi", type: "summary", data: summaryOf(p) });
  }
  /* the shared summary every game in Nhà Học Nhí sends */
  function summaryOf(p, now = Date.now()) {
    const all = KANA.LIST.map(k => k.ch), c = Progress.counts(p, all), done = c.known + c.mastered, s = Path.session(p, now), st = s.station;
    const next = s.check ? "Kiểm tra tuần (8 câu)" : st ? (st.kind === "review" ? st.name : "Trạm " + st.name) + (s.fresh.length ? ": chữ mới " + s.fresh.join(" ") : s.letters.length ? ": tập " + s.letters.slice(0, 3).join(" ") : "") : "";
    return { childId: p.childId, name: p.name, minutesToday: Progress.minutes(p, now), minutesWeek: Progress.minutes(p, now, 7), streak: Progress.streak(p, now), done, total: all.length,
      label: "Thuộc " + done + "/" + all.length + " chữ", next, weak: Coach.report(p, now).weak.map(w => w.ch),
      goal: p.onboarded ? Path.GOALS[Path.goalOf(p)].name : "", weekNote: p.onboarded ? Path.parentNote(p, now) : "" };
  }
  const norm = s => String(s || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("vi");
  /* the profile for a hub child: already linked, or an old one with the same name, or a new one */
  function linkChild(c) {
    if (!c || typeof c.id !== "string" || !c.id) return null;
    let p = DATA.profiles.find(x => x.childId === c.id) || DATA.profiles.find(x => !x.childId && norm(x.name) === norm(c.name));
    if (!p) { p = Progress.newProfile(c.name, c.av); DATA.profiles.push(p); emit("profile-added", { id: p.id, name: p.name }); }
    p.childId = c.id.slice(0, 40);
    if (c.name) p.name = String(c.name).trim().slice(0, 20) || p.name;
    if (c.av) p.av = String(c.av).slice(0, 8);
    if (c.age && !p.age) { const a = Math.round(+c.age); if (a >= 3 && a <= 15) p.age = a; }
    const changed = DATA.cur !== p.id; DATA.cur = p.id; save();
    if (changed || on("who") || !document.querySelector(".screen.on")) openHome();
    return p;
  }
  /* at start inside the hub: open the linked child's home at once, or wait for hello (no "who is learning" screen) */
  let helloSeen = false;
  function boot() {
    if (!childParam) return false;
    const p = DATA.profiles.find(x => x.childId === childParam);
    if (p) { DATA.cur = p.id; save(); openHome(); return true; }
    setTimeout(() => { if (!helloSeen && !document.querySelector(".screen.on")) me() ? openHome() : openWho(); }, 3000);
    return true;
  }
  function progress() {
    const all = KANA.LIST.map(k => k.ch);
    return DATA.profiles.map(p => { const c = Progress.counts(p, all); return { id: p.id, name: p.name, av: p.av, focus: Coach.focus(p), sets: Coach.report(p).sets, known: c.known + c.mastered, mastered: c.mastered, total: all.length, streak: Progress.streak(p), minutesToday: Progress.minutes(p), minutesWeek: Progress.minutes(p, Date.now(), 7) }; });
  }
  function answer(cmd, m) {
    const p = me();
    if (cmd === "progress") return progress();
    if (cmd === "context") return p ? Coach.context(p) : null;
    if (cmd === "plan") return p ? Coach.plan(p) : [];
    if (cmd === "open" && p && KANA.get(m.ch)) { Learn.start([m.ch], 0, true); return { opened: m.ch }; }
    if (cmd === "quiz" && p && KANA.SETS.some(s => s.id === m.set)) { QuizScreen.start(m.set); return { quiz: m.set }; }
    if (cmd === "hello" && hub && !quiet) { helloSeen = true; const q = linkChild(m.child); return q ? summaryOf(q) : null; }
    if (cmd === "summary") return m.all ? DATA.profiles.filter(x => x.childId).map(x => summaryOf(x)) : p && p.childId ? summaryOf(p) : null;
    if (cmd === "pause") { if (on("learn") || on("quiz")) openHome(); return { paused: true }; }
    return null;
  }
  /* Cú Sensei inside the hub: the hub holds the family sign-in and asks the AI (or its own rules) for us */
  const waiting = new Map(); let askSeq = 0;
  function askHub(question, context, ms = 25000) {
    if (!hub || quiet) return Promise.reject(new Error("no-hub"));
    const id = "k" + (++askSeq);
    return new Promise((res, rej) => {
      const t = setTimeout(() => { waiting.delete(id); rej(new Error("timeout")); }, ms);
      waiting.set(id, r => { clearTimeout(t); res(r); });
      post({ source: "kana-nhi", type: "ask", id, data: { question, context } });
    });
  }
  window.addEventListener("message", e => {
    const m = e.data;
    if (!embedded || !m || m.target !== "kana-nhi" || e.source !== window.parent) return;
    if (m.cmd === "answer") { const f = waiting.get(m.re); if (f) { waiting.delete(m.re); f(m); } return; }
    e.source.postMessage({ source: "kana-nhi", type: m.cmd, id: m.id, data: answer(m.cmd, m) }, e.origin === "null" ? "*" : e.origin);
  });
  return { emit, progress, answer, embedded, hub, quiet, boot, summaryOf, linkChild, askHub };
})();
