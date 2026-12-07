"use strict";
/* A learner's profile and what it remembers: every practice of every letter, the mistakes stroke by stroke,
   minutes per day, and when each letter is due for review (Leitner boxes: 0, 1, 2, 4, 8, 16 days).
   Pure functions over plain objects, so the same code runs in the app, in tests and later on a server. */
(function (root) {
  const DAY = 864e5, GAPS = [0, 1, 2, 4, 8, 16];
  const REASONS = ["start", "direction", "shape", "short", "order"];
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  function newProfile(name, av, now = Date.now()) {
    return { id: "p" + now.toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: String(name || "").trim().slice(0, 20) || "Bé", av: av || "🐰", created: now, chars: {}, days: {}, log: [] };
  }
  function charRec(p, ch) {
    return p.chars[ch] || (p.chars[ch] = { seen: 0, tries: 0, best: 0, freeBest: 0, freeWins: 0, stars: [], err: {}, strokeErr: {}, box: 0, due: 0, last: 0 });
  }
  function markSeen(p, ch, now = Date.now()) { const c = charRec(p, ch); c.seen++; c.last = Math.max(c.last, now); return c; }

  /* mode: "trace" (over the model) or "free" (empty grid). mistakes: [{ stroke, reason }] */
  function record(p, { ch, mode, stars, mistakes = [], sec = 0, now = Date.now() }) {
    const c = charRec(p, ch);
    c.tries++; c.last = now; c.best = Math.max(c.best, stars);
    c.stars.push(mode === "free" ? stars : -stars); if (c.stars.length > 8) c.stars.shift();
    for (const m of mistakes) {
      c.err[m.reason] = (c.err[m.reason] || 0) + 1;
      const k = m.stroke + 1; c.strokeErr[k] = c.strokeErr[k] || {}; c.strokeErr[k][m.reason] = (c.strokeErr[k][m.reason] || 0) + 1;
    }
    if (mode === "free") {
      c.freeBest = Math.max(c.freeBest, stars);
      if (stars === 3) { c.freeWins++; c.box = Math.min(GAPS.length - 1, c.box + 1); }
      else if (stars === 1) c.box = 0;
      else c.box = Math.max(1, c.box);
      c.due = now + GAPS[c.box] * DAY;
    } else if (!c.due) c.due = now;
    addTime(p, sec, now);
    p.log.push({ t: now, ch, mode, stars, m: mistakes.length, sec: Math.round(sec) }); if (p.log.length > 300) p.log.shift();
    return c;
  }
  /* a quiz answer: right or wrong, and which letter was picked instead, to find the pairs a child mixes up */
  function recordQuiz(p, { ch, ok, picked, kind, sec = 0, now = Date.now() }) {
    const c = charRec(p, ch); c.seen++; c.last = Math.max(c.last, now);
    c.quiz = c.quiz || { ok: 0, bad: 0 }; c.quiz[ok ? "ok" : "bad"]++;
    if (!ok && picked && picked !== ch) { c.mix = c.mix || {}; c.mix[picked] = (c.mix[picked] || 0) + 1; }
    addTime(p, sec, now);
    p.log.push({ t: now, ch, mode: "quiz", kind, ok: !!ok, sec: Math.round(sec) }); if (p.log.length > 300) p.log.shift();
    return c;
  }
  function addTime(p, sec, now = Date.now()) { const k = dayKey(now); p.days[k] = Math.round((p.days[k] || 0) + Math.max(0, Math.min(sec, 1800))); }

  /* new -> learning (practised) -> known (written alone with 2+ stars) -> mastered (3 stars alone, reviewed at least twice) */
  function level(p, ch) {
    const c = p.chars[ch]; if (!c || !c.tries) return c && c.seen ? "heard" : "new";
    if (c.freeWins >= 2 && c.box >= 2) return "mastered";
    if (c.freeBest >= 2) return "known";
    return "learning";
  }
  function due(p, now = Date.now()) {
    return Object.keys(p.chars).filter(ch => { const c = p.chars[ch]; return c.tries && c.box > 0 && c.due <= now; }).sort((a, b) => p.chars[a].due - p.chars[b].due);
  }
  function streak(p, now = Date.now()) {
    let n = 0, t = now; if (!p.days[dayKey(t)]) t -= DAY;
    while (p.days[dayKey(t)]) { n++; t -= DAY; }
    return n;
  }
  function counts(p, chars) {
    const out = { new: 0, heard: 0, learning: 0, known: 0, mastered: 0 };
    for (const ch of chars) out[level(p, ch)]++;
    return out;
  }
  function minutes(p, now = Date.now(), days = 1) {
    let s = 0; for (let i = 0; i < days; i++) s += p.days[dayKey(now - i * DAY)] || 0;
    return Math.round(s / 60);
  }
  const api = { newProfile, charRec, markSeen, record, recordQuiz, addTime, level, due, streak, counts, minutes, dayKey, REASONS, GAPS, DAY };
  root.Progress = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
