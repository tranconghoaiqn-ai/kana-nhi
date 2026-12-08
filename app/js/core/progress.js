"use strict";
/* A learner's profile and what it remembers: every practice of every letter, the mistakes stroke by stroke,
   minutes per day, and when each letter is due for review. Reviews are scheduled with FSRS-5 (stability, difficulty,
   90% recall wanted), with the default weights; a letter written alone for the first time comes back the next day,
   and no interval is longer than 30 days, since these are small children. Profiles from 0.3 (Leitner boxes) carry over.
   Pure functions over plain objects, so the same code runs in the app, in tests and later on a server. */
(function (root) {
  const DAY = 864e5, GAPS = [0, 1, 2, 4, 8, 16];
  /* FSRS-5 default weights, and the forgetting curve R(t, S) = (1 + F t / S)^-0.5 */
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5, F = 19 / 81, MAX_DAYS = 30;
  const clampD = d => Math.min(10, Math.max(1, d));
  const d0 = g => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
  const recall = (days, s) => Math.pow(1 + F * days / s, DECAY);
  /* one review: g is 1 again, 2 hard, 3 good (4 easy is not used: stars give 1–3) */
  function fsrsNext(fs, g, now) {
    if (!fs || !fs.s) return { s: W[g - 1], d: d0(g), n: 1, t: now };
    const days = Math.max(0, (now - fs.t) / DAY), r = recall(days, fs.s);
    let d = fs.d + (-W[6] * (g - 3)) * (10 - fs.d) / 9; d = clampD(W[7] * d0(4) + (1 - W[7]) * d);
    let s;
    if (g === 1) s = Math.min(fs.s, W[11] * Math.pow(fs.d, -W[12]) * (Math.pow(fs.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
    else if (days < 1) s = fs.s * Math.exp(W[17] * (g - 3 + W[18])); /* the same day: FSRS-5 short-term update */
    else s = fs.s * (Math.exp(W[8]) * (11 - fs.d) * Math.pow(fs.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) + 1);
    return { s: Math.max(0.1, s), d, n: fs.n + 1, t: now };
  }
  /* days until the next review, at 90% recall wanted (where the interval equals the stability) */
  const interval = fs => fs.n <= 1 ? 1 : Math.max(1, Math.min(MAX_DAYS, Math.round(fs.s)));
  /* the schedule of a letter; 0.3 profiles had Leitner boxes, which become a stability of that many days */
  function fsOf(c) { if (!c.fs && c.box > 0) c.fs = { s: GAPS[c.box] || 1, d: 5, n: c.box, t: c.last || 0 }; return c.fs || null; }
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
      if (stars === 3) c.freeWins++;
      c.fs = fsrsNext(fsOf(c), stars, now);
      c.due = now + interval(c.fs) * DAY;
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
    const fs = fsOf(c);
    if (c.freeWins >= 2 && fs && fs.s >= 3) return "mastered";
    if (c.freeBest >= 2) return "known";
    return "learning";
  }
  function due(p, now = Date.now()) {
    return Object.keys(p.chars).filter(ch => { const c = p.chars[ch]; return c.tries && fsOf(c) && c.due <= now; }).sort((a, b) => p.chars[a].due - p.chars[b].due);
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
  /* how sure Cú is that the child still remembers a letter today, 0–1 (null if never written alone) */
  function memory(p, ch, now = Date.now()) { const c = p.chars[ch], fs = c && fsOf(c); return fs ? recall(Math.max(0, (now - fs.t) / DAY), fs.s) : null; }
  const api = { fsrsNext, interval, memory, newProfile, charRec, markSeen, record, recordQuiz, addTime, level, due, streak, counts, minutes, dayKey, REASONS, GAPS, DAY };
  root.Progress = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
