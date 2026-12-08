"use strict";
/* Cú Sensei, the learning assistant. It reads a learner's profile and decides:
   - today's plan: letters due for review first, then letters still written wrong or mixed up in quizzes, then new letters of the set the child is on;
   - tips drawn from the mistakes it has seen (which stroke, which kind of mistake, which letters get mixed up);
   - when a set is done, which set comes next (hiragana → hiragana có dấu → katakana → katakana có dấu);
   - a short message for the child and a report for the parent.
   context() is a compact summary that the AI Assistant (or an AI endpoint) receives to answer in its own words. */
(function (root) {
  const K = root.KANA || (typeof require !== "undefined" && require("./kana.js"));
  const P = root.Progress || (typeof require !== "undefined" && require("./progress.js"));
  const ALL = K.LIST.map(k => k.ch);
  const ORDER = ["hira", "hiraD", "kata", "kataD"];
  const TIP = {
    start: "đặt bút đúng ở chấm có số rồi mới kéo",
    direction: "viết đúng chiều: ngang từ trái sang phải, dọc từ trên xuống",
    shape: "viết chậm lại, nhìn theo đường mờ cho đúng dáng nét",
    short: "kéo nét dài hơn, đừng nhấc bút sớm",
    order: "viết theo đúng thứ tự số 1, 2, 3"
  };
  const REASON_VI = { start: "đặt bút sai chỗ", direction: "viết ngược chiều", shape: "lệch dáng nét", short: "nét quá ngắn", order: "sai thứ tự nét" };
  const learnt = (p, ch) => ["learning", "known", "mastered"].includes(P.level(p, ch));
  const setChars = id => K.set(id).chars.map(k => k.ch);

  function weakness(c) {
    if (!c) return 0;
    let w = 0;
    if (c.tries) {
      const errs = Object.values(c.err).reduce((a, b) => a + b, 0);
      w += errs / c.tries + c.stars.slice(-3).map(Math.abs).filter(s => s <= 1).length;
    }
    if (c.quiz && c.quiz.bad >= 2) w += c.quiz.bad / (c.quiz.ok + c.quiz.bad) * 2;
    return w;
  }
  function topStrokeError(c) {
    let best = null;
    for (const [s, rs] of Object.entries(c.strokeErr || {})) for (const [r, n] of Object.entries(rs)) if (!best || n > best.n) best = { stroke: +s, reason: r, n };
    return best;
  }
  function topMix(c) { let best = null; for (const [o, n] of Object.entries(c.mix || {})) if (!best || n > best.n) best = { other: o, n }; return best; }
  function why(c) {
    const t = topStrokeError(c), m = topMix(c);
    if (m && m.n >= 2 && (!t || m.n >= t.n)) return "hay nhầm với " + m.other;
    return t ? "nét " + t.stroke + " hay " + REASON_VI[t.reason] : "còn hay sai";
  }
  /* the set to learn now: the one the child chose, else the first not yet fully practised */
  function focus(p) {
    if (p.focus && K.SETS.some(s => s.id === p.focus)) return p.focus;
    return ORDER.find(id => setChars(id).some(ch => !learnt(p, ch))) || "hira";
  }
  function nextSet(p, id) {
    const i = ORDER.indexOf(id);
    return setChars(id).every(ch => learnt(p, ch)) && i < ORDER.length - 1 ? ORDER[i + 1] : null;
  }
  function plan(p, now = Date.now(), size = 5, setId = focus(p)) {
    const items = [], used = new Set();
    const add = (ch, why, kind) => { if (!used.has(ch) && items.length < size) { used.add(ch); items.push({ ch, why, kind }); } };
    for (const ch of P.due(p, now).slice(0, 3)) { const w = weakness(p.chars[ch]) >= 1; add(ch, w ? why(p.chars[ch]) : "đến lúc ôn lại", w ? "weak" : "review"); }
    const weak = ALL.filter(ch => weakness(p.chars[ch]) >= 1 && P.level(p, ch) !== "mastered").sort((a, b) => weakness(p.chars[b]) - weakness(p.chars[a]));
    for (const ch of weak.slice(0, 2)) add(ch, why(p.chars[ch]), "weak");
    const recent = p.log.filter(l => l.mode !== "quiz").slice(-6), avg = recent.length ? recent.reduce((s, l) => s + l.stars, 0) / recent.length : 3;
    let fresh = avg >= 2 ? size : 1;
    const pool = setChars(setId).concat(setChars(nextSet(p, setId) || setId));
    for (const ch of pool) { if (fresh <= 0) break; const lv = P.level(p, ch); if (lv === "new" || lv === "heard") { if (!used.has(ch)) fresh--; add(ch, "chữ mới", "new"); } }
    for (const ch of setChars(setId).filter(ch => P.level(p, ch) === "learning")) add(ch, "tự viết không cần mẫu", "practice");
    return items;
  }
  function tips(p) {
    const tot = {};
    for (const c of Object.values(p.chars)) for (const [r, n] of Object.entries(c.err || {})) tot[r] = (tot[r] || 0) + n;
    const out = Object.entries(tot).sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 2).slice(0, 2).map(([r]) => "Mẹo: " + TIP[r] + ".");
    const worst = Object.keys(p.chars).filter(ch => weakness(p.chars[ch]) >= 1).sort((a, b) => weakness(p.chars[b]) - weakness(p.chars[a]))[0];
    if (worst) { const t = topStrokeError(p.chars[worst]); if (t && t.n >= 2) out.unshift("Chữ " + worst + ": nét " + t.stroke + " hay " + REASON_VI[t.reason] + ". Thử xem lại hoạt hình nét rồi tô chậm nhé."); }
    let mix = null;
    for (const [ch, c] of Object.entries(p.chars)) { const m = topMix(c); if (m && m.n >= 2 && (!mix || m.n > mix.n)) mix = { ch, ...m }; }
    if (mix) out.unshift("Khi đố chữ, bé hay nhầm " + mix.ch + " với " + mix.other + ". Viết hai chữ cạnh nhau và nói to cách đọc để nhớ chỗ khác.");
    else for (const pair of K.LOOKALIKE) {
      if (pair.filter(ch => learnt(p, ch)).length >= 2) { out.push("So sánh " + pair.join(" và ") + ": hai chữ này trông giống nhau, viết cạnh nhau để nhớ chỗ khác."); break; }
    }
    return out.slice(0, 3);
  }
  function message(p, now = Date.now()) {
    const h = new Date(now).getHours(), hi = h < 11 ? "Chào buổi sáng" : h < 18 ? "Chào" : "Chào buổi tối";
    const s = P.streak(p, now), f = focus(p), c = P.counts(p, setChars(f)), dueN = P.due(p, now).length, nx = nextSet(p, f);
    if (!p.log.length) return hi + " " + p.name + "! Mình là Cú Sensei. Hôm nay mình cùng tập viết chữ " + K.set(f).chars[0].ch + " đầu tiên nhé.";
    const parts = [hi + " " + p.name + "!"];
    if (s >= 2) parts.push("Con đã học " + s + " ngày liền, giỏi quá!");
    if (dueN) parts.push("Có " + dueN + " chữ đến lúc ôn lại.");
    parts.push("Con đã thuộc " + (c.known + c.mastered) + "/" + setChars(f).length + " chữ " + K.set(f).name + ".");
    if (nx) parts.push("Con đã học đủ bảng này rồi, thử sang " + K.set(nx).name + " nhé!");
    return parts.join(" ");
  }
  function report(p, now = Date.now()) {
    const c = P.counts(p, ALL);
    const sets = K.SETS.map(s => { const n = P.counts(p, s.chars.map(k => k.ch)); return { id: s.id, name: s.name, total: s.chars.length, known: n.known + n.mastered, learning: n.learning }; });
    const weak = ALL.filter(ch => weakness(p.chars[ch]) >= 1).sort((a, b) => weakness(p.chars[b]) - weakness(p.chars[a])).slice(0, 6)
      .map(ch => { const cc = p.chars[ch], t = topStrokeError(cc), m = topMix(cc); return { ch, note: [t ? "nét " + t.stroke + ": " + REASON_VI[t.reason] + " (" + t.n + " lần)" : "", m ? "nhầm với " + m.other + " (" + m.n + " lần)" : ""].filter(Boolean).join("; ") }; });
    const quiz = p.log.filter(l => l.mode === "quiz"), qOk = quiz.filter(l => l.ok).length;
    return { counts: c, total: ALL.length, sets, focus: focus(p), streak: P.streak(p, now), today: P.minutes(p, now, 1), week: P.minutes(p, now, 7), due: P.due(p, now), weak, tips: tips(p), plan: plan(p, now),
      quiz: { answered: quiz.length, correct: qOk } };
  }
  /* what an AI model needs to coach this child: no other children, no raw stroke points; letters never touched are left out */
  function context(p, now = Date.now()) {
    const r = report(p, now), levels = {};
    for (const ch of ALL) { const lv = P.level(p, ch); if (lv !== "new") levels[ch] = lv; }
    return { app: "kana-nhi", learner: { name: p.name }, lesson: "kana: " + K.SETS.map(s => s.name).join(", "), focus: K.set(r.focus).name, sets: r.sets, levels,
      counts: r.counts, streakDays: r.streak, minutesToday: r.today, minutesWeek: r.week, dueForReview: r.due, weak: r.weak, quiz: r.quiz, plan: r.plan, tips: r.tips,
      recent: p.log.slice(-10).map(l => ({ ch: l.ch, mode: l.mode, stars: l.stars, ok: l.ok, mistakes: l.m, at: new Date(l.t).toISOString() })) };
  }
  const api = { plan, tips, message, report, context, weakness, focus, nextSet, REASON_VI, ORDER };
  root.Coach = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
