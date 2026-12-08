"use strict";
/* Cú Sensei on the home screen: what today's session holds (Path.greet, Path.session), and "Học tiếp".
   An AI answer takes a few seconds, so the child never waits for it:
   - the home message is the built-in one at once; inside Nhà Học Nhí (or with AI.endpoint) an AI greeting is asked for in the
     background and replaces it when it arrives, kept 20 minutes for the same session plan;
   - "Hỏi Cú" answers at once with the built-in tips, and the AI's answer follows as "Cú nói thêm" when it comes.
   The AI receives Path.brief (goal, station, today's letters, the last session, weak letters): short, no name.
   The hub answers { ai: false } when it used its own rules (not signed in, offline): those answers are not shown here. */
const Assistant = (() => {
  const greetCache = {}, TTL = 20 * 60e3;
  let spoke = false, pending = false;
  const KIND = { warm: "ôn lại", practice: "viết lại", fresh: "chữ mới" };
  const aiOn = () => !!(AI.endpoint || (Bridge.hub && !Bridge.quiet));
  const planKey = s => (s.station ? s.station.id : "-") + ":" + s.letters.join("");

  function render() {
    const p = me(); if (!p) return;
    const s = Path.session(p), key = planKey(s), c = greetCache[p.id];
    const cached = c && c.key === key && Date.now() - c.t < TTL ? c.text : "";
    $("coachMsg").textContent = cached || Path.greet(p);
    $("coachAiTag").hidden = !cached;
    const box = $("planList"); box.textContent = "";
    for (const kind of ["warm", "practice", "fresh"]) for (const ch of s[kind]) {
      const b = el("button", "plan-chip " + kind); b.dataset.ch = ch;
      b.append(el("span", "pc-ch", ch), el("span", "pc-why", KIND[kind]));
      b.onclick = () => Session.start();
      box.append(b);
    }
    if (s.station && s.station.kind === "review") { const b = el("button", "plan-chip review"); b.append(el("span", "pc-ch", "★"), el("span", "pc-why", s.station.name)); b.onclick = () => Session.start(); box.append(b); }
    $("goSub").textContent = s.station ? (s.station.kind === "review" ? s.station.name : "Trạm " + s.station.name) + " · buổi " + (Path.sessionsOn(p, s.station.id) + 1) : s.letters.length ? "Ôn lại chữ đã học" : "Đã xong mục tiêu";
    $("goBtn").disabled = !(s.letters.length || s.quiz);
    $("coachAsk").hidden = false;
    $("coachAi").textContent = "";
    if (!spoke) { spoke = true; Cu.say($("coachMsg").textContent); }
    if (aiOn() && !cached) prefetch(p, key);
  }
  /* the AI greeting, in the background */
  async function prefetch(p, key) {
    if (pending) return; pending = true;
    const id = p.id;
    try {
      const text = await ask("Chào bé thật ngắn, tối đa 2 câu: nhắc lại lần trước bé đã học chữ gì (nếu có), rồi nói hôm nay mình học gì, đúng theo dữ liệu.", 20000);
      if (text) {
        greetCache[id] = { key, t: Date.now(), text };
        const q = me();
        if (on("home") && q && q.id === id && planKey(Path.session(q)) === key) { $("coachMsg").textContent = text; $("coachAiTag").hidden = false; }
      }
    } catch (e) { /* offline or not signed in: the built-in greeting stays */ }
    finally { pending = false; }
  }
  async function ask(question, ms = 25000) {
    const p = me(); if (!p) return null;
    const ctx = Path.brief(p);
    if (Bridge.hub && !Bridge.quiet) { const r = await Bridge.askHub(question, ctx, ms); return r && r.ai !== false ? String(r.reply || "").slice(0, 600) : null; }
    if (!AI.endpoint) return null;
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), ms);
    try {
      const res = await fetch(AI.endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ context: ctx, question }), signal: ctl && ctl.signal });
      if (!res.ok) throw new Error("AI " + res.status);
      const j = await res.json(); return String(j.reply || "").slice(0, 600);
    } finally { if (t) clearTimeout(t); }
  }
  /* the built-in answer, ready at once */
  function localAnswer(p) {
    const s = Path.session(p), tips = Coach.tips(p).filter(t => !t.startsWith("So sánh"));
    const today = s.station && s.station.kind === "review" ? "Hôm nay con qua " + s.station.name + " nhé." : s.letters.length ? "Hôm nay con luyện " + Path.listVi(s.letters) + "." : "";
    return [today].concat(tips.slice(0, 1)).filter(Boolean).join(" ") || "Con bấm Học tiếp, Cú sẽ dẫn con từng bước nhé!";
  }
  $("quizGo").onclick = () => { const s = Path.session(me()); QuizScreen.start((s.station && s.station.set) || Coach.focus(me())); };
  $("coachAsk").onclick = async () => {
    const p = me(), now = localAnswer(p), out = $("coachAi");
    out.textContent = now; Cu.say(now);
    if (!aiOn()) return;
    const think = el("span", "thinking", " 🦉 Cú đang nghĩ thêm…"); out.append(think);
    try {
      const more = await ask("Hôm nay con nên luyện gì và luyện thế nào?");
      think.remove();
      if (more) { out.append(el("span", "ai-more", " Cú nói thêm: " + more)); Cu.say(more, { queue: true }); }
    } catch (e) { think.remove(); }
  };
  return { render, ask, localAnswer, get greeting() { const p = me(); return p && greetCache[p.id]; } };
})();
