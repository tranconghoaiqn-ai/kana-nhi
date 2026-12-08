"use strict";
/* First visit of each child: Cú Sensei says hello, asks the age, the goal, whether the child knows some hiragana already
   (then a quick listening check), and the pace; then says how long the goal takes and starts the first session.
   Children who learnt with an older version meet Cú once too, without the check: their progress stays and the path starts where they are.
   "Đổi mục tiêu" on the home screen opens the goal and pace steps only. Each choice is saved on the profile:
   p.age, p.goal, p.pace { min, days }, p.onboarded. */
const Onboard = (() => {
  let p = null, steps = [], at = 0, pick = {};
  function open(profile, { only = null } = {}) {
    p = profile; at = 0;
    pick = { age: p.age || null, goal: p.goal || (hasKata(p) ? "both" : null), pace: Object.assign({ min: 10, days: 5 }, p.pace || {}) };
    const old = p.log.length > 0;
    steps = only === "goal" ? ["goal", "pace", "promise"] : ["hello"].concat(p.age ? [] : ["age"], ["goal"], old ? [] : ["known"], ["pace", "promise"]);
    show("onboard"); render();
  }
  const hasKata = q => Object.keys(q.chars).some(ch => KANA.get(ch) && KANA.get(ch).set.startsWith("kata"));
  function say(text) { $("obSay").textContent = text; Cu.say(text); }
  function next() { at++; render(); }
  function dots() {
    const box = $("obDots"); box.textContent = "";
    steps.filter(s => s !== "check").forEach((s, k) => box.append(el("span", "qd" + (k < at ? " ok" : k === at ? " cur" : ""))));
  }
  function choice(label, sub, onPick, cls = "") {
    const b = el("button", "ob-choice " + cls); b.append(el("span", "obc-t", label)); if (sub) b.append(el("span", "obc-s", sub));
    b.onclick = onPick; return b;
  }
  function render() {
    const body = $("obBody"); body.textContent = ""; dots();
    const s = steps[at];
    if (s === "hello") {
      say("Chào " + p.name + "! Mình là Cú Sensei. Ở Nhật, các bạn nhỏ học hai bộ chữ: hiragana và katakana. Mình sẽ dạy con từng chữ, từng nét, và nhớ con đã học đến đâu.");
      body.append(choice("Chào Cú! →", "", next, "primary"));
    } else if (s === "age") {
      say("Con bao nhiêu tuổi? Bố mẹ chọn giúp con cũng được.");
      const g = el("div", "ob-grid");
      for (const a of Path.AGES) g.append(choice(a.name, "", () => { pick.age = a.id; next(); }, pick.age === a.id ? "on" : ""));
      body.append(g);
    } else if (s === "goal") {
      const rec = (pick.age || p.age) && (pick.age || p.age) < 6 ? "intro" : "hira";
      say("Con muốn học gì cùng Cú?");
      const g = el("div", "ob-grid goals");
      const info = { intro: ["👂", "Nghe và nhận ra chữ, tô theo mẫu, chưa cần tự viết. Hợp với bé 4–5 tuổi."], hira: ["✍️", "Đọc và tự viết 71 chữ hiragana, cả chữ có dấu."], both: ["🗾", "Hiragana rồi katakana: 142 chữ."] };
      for (const id of ["intro", "hira", "both"]) {
        const b = choice(info[id][0] + " " + Path.GOALS[id].name, info[id][1] + (id === rec ? " Cú gợi ý." : ""), () => { pick.goal = id; next(); }, (pick.goal === id ? "on " : "") + (id === rec ? "rec" : ""));
        b.dataset.goal = id; g.append(b);
      }
      body.append(g);
    } else if (s === "known") {
      say("Con đã biết chữ hiragana nào chưa?");
      body.append(choice("Chưa, con học từ đầu", "", () => next()), choice("Con biết một ít rồi", "Cú đố nhanh 10 câu để biết con bắt đầu từ đâu", () => { steps.splice(at + 1, 0, "check"); next(); }));
    } else if (s === "check") check(body);
    else if (s === "pace") {
      say("Mỗi ngày con học bao lâu?");
      const g = el("div", "ob-grid");
      for (const m of Path.PACES) {
        const b = choice(m + " phút", m === 10 ? "Cú gợi ý" : m === 5 ? "nhẹ nhàng" : "chăm chỉ", () => { pick.pace.min = m; render(); }, pick.pace.min === m ? "on" : "");
        b.dataset.min = m; g.append(b);
      }
      const d = el("div", "ob-days"); d.append(el("span", "small muted", "Mấy ngày một tuần?"));
      for (const n of [3, 5, 7]) { const b = el("button", "tab" + (pick.pace.days === n ? " on" : ""), n + " ngày"); b.onclick = () => { pick.pace.days = n; render(); }; d.append(b); }
      body.append(g, d, choice("Tiếp →", "", next, "primary"));
    } else if (s === "promise") {
      const w = Path.weeks(pick.goal || "hira", pick.pace);
      say("Với " + pick.pace.min + " phút mỗi ngày, " + pick.pace.days + " ngày một tuần, khoảng " + w + " tuần là con " + Path.GOALS[pick.goal || "hira"].short + ". Mình bắt đầu nhé!");
      const go = choice(p.onboarded ? "Lưu mục tiêu" : "Bắt đầu học ▶", "", done, "primary"); go.id = "obStart";
      body.append(go);
    }
  }
  /* the quick check: one letter per row of hiragana, hear it and pick it; three misses in a row end it */
  function check(body) {
    const qs = Path.placementQuestions(), known = [];
    let k = 0, miss = 0;
    const hira = KANA.set("hira").chars.map(x => x.ch);
    function ask() {
      body.textContent = "";
      if (k >= qs.length || miss >= 3) {
        Path.applyPlacement(p, known); save();
        say(known.length ? "Con đã biết " + known.length + " chữ rồi, giỏi quá! Mấy chữ này con sẽ tô và viết luôn, không cần xem lại từ đầu." : "Không sao cả, mình học từ đầu nhé!");
        return body.append(choice("Tiếp →", "", next, "primary"));
      }
      const ch = qs[k], opts = [ch];
      while (opts.length < 4) { const o = hira[Math.floor(Math.random() * hira.length)]; if (!opts.includes(o) && KANA.get(o).ro !== KANA.get(ch).ro) opts.push(o); }
      opts.sort(() => Math.random() - 0.5);
      $("obSay").textContent = "Câu " + (k + 1) + "/" + qs.length + ": nghe và chọn đúng chữ.";
      const pr = el("button", "quiz-prompt listen", "🔊"); pr.onclick = () => Voice.say(ch, "ja"); setTimeout(() => Voice.say(ch, "ja"), 250);
      const g = el("div", "quiz-opts");
      for (const o of opts) {
        const b = el("button", "qopt", o); b.dataset.v = o;
        b.onclick = () => { if (o === ch) { known.push(ch); miss = 0; } else miss++; k++; ask(); };
        g.append(b);
      }
      body.append(pr, g);
    }
    ask();
  }
  function done() {
    const first = !p.onboarded;
    p.age = pick.age || p.age || null; p.goal = pick.goal || "hira"; p.pace = { min: pick.pace.min, days: pick.pace.days }; p.onboarded = true;
    save(); Bridge.emit("goal-set", { goal: p.goal, pace: p.pace, age: p.age });
    if (first) Session.start(); else openHome();
  }
  $("obReplay").onclick = () => Cu.say($("obSay").textContent);
  return { open, get step() { return steps[at]; } };
})();
