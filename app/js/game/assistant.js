"use strict";
/* Cú Sensei on the home screen: a message for the child and today's plan, both from Coach (core/coach.js), which reads the profile.
   Inside Nhà Học Nhí, "Hỏi Cú Sensei" asks the hub (which uses Claude when the family is signed in, else its rules).
   Standalone, with AI.endpoint set in config.js, "Hỏi Cú Sensei" sends the profile summary to that endpoint for an answer in an AI model's own words;
   without it, or offline, the built-in rules answer. */
const Assistant = (() => {
  let plan = [];
  function render() {
    const p = me(); if (!p) return;
    $("coachMsg").textContent = Coach.message(p);
    plan = Coach.plan(p);
    const box = $("planList"); box.textContent = "";
    plan.forEach(it => {
      const b = el("button", "plan-chip " + it.kind); b.title = it.why;
      b.append(el("span", "pc-ch", it.ch), el("span", "pc-why", it.why));
      b.onclick = () => Learn.start(plan.map(x => x.ch), plan.indexOf(it));
      box.append(b);
    });
    $("planGo").disabled = !plan.length;
    $("coachAsk").hidden = !(AI.endpoint || (Bridge.hub && !Bridge.quiet));
    $("coachAi").textContent = "";
  }
  async function ask(question) {
    const p = me(); if (!p) return null;
    if (Bridge.hub && !Bridge.quiet) { const ctx = Coach.context(p); delete ctx.learner; return String((await Bridge.askHub(question, ctx)).reply || "").slice(0, 600); }
    if (!AI.endpoint) return null;
    const res = await fetch(AI.endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ context: Coach.context(p), question }) });
    if (!res.ok) throw new Error("AI " + res.status);
    const j = await res.json(); return String(j.reply || "").slice(0, 600);
  }
  $("quizGo").onclick = () => QuizScreen.start(Coach.focus(me()));
  $("planGo").onclick = () => { if (plan.length) Learn.start(plan.map(x => x.ch), 0); };
  $("coachAsk").onclick = async () => {
    $("coachAi").textContent = "Cú Sensei đang nghĩ…";
    try { $("coachAi").textContent = await ask("Hôm nay con nên luyện gì và luyện thế nào?") || ""; }
    catch (e) { $("coachAi").textContent = Coach.tips(me()).join(" ") || "Cú Sensei chưa trả lời được, con cứ học theo gợi ý nhé."; }
  };
  return { render, ask, get plan() { return plan; } };
})();
