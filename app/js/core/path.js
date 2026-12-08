"use strict";
/* The learning path ("Lộ trình"): what a child is aiming for, the stations on the way, and today's session.
   A goal picks the sets of letters; each row of letters is one station, with a review station (a short quiz) after every
   two rows of hiragana or katakana and at the end of each set. A station is done when every letter in it is written alone
   with 2 stars or more (for the "Làm quen" goal, traced with 2 stars). A session is what Cú Sensei leads in one sitting:
   a warm-up with letters due for review, letters of the station still being practised, a few new ones, then a short quiz.
   Pure functions over the profile, like progress.js, so tests run them without a browser. */
(function (root) {
  const K = root.KANA || (typeof require !== "undefined" && require("./kana.js"));
  const P = root.Progress || (typeof require !== "undefined" && require("./progress.js"));
  const DAY = 864e5;
  const GOALS = {
    intro: { name: "Làm quen hiragana", short: "nghe và nhận ra 46 chữ hiragana", sets: ["hira"], write: false },
    hira: { name: "Đọc và viết hiragana", short: "đọc và viết được hiragana", sets: ["hira", "hiraD"], write: true },
    both: { name: "Đọc và viết hiragana và katakana", short: "đọc và viết được cả hiragana và katakana", sets: ["hira", "hiraD", "kata", "kataD"], write: true }
  };
  const AGES = [{ id: 4, name: "4–5 tuổi" }, { id: 6, name: "6–7 tuổi" }, { id: 8, name: "8–10 tuổi" }, { id: 11, name: "Trên 10 tuổi" }];
  const PACES = [5, 10, 15];
  const NEW_PER = { 5: 1, 10: 2, 15: 3 };
  const REVIEW_PASS = 6, REVIEW_N = 8;

  const goalOf = p => GOALS[p.goal] ? p.goal : "hira";
  const paceOf = p => ({ min: PACES.includes(p.pace && p.pace.min) ? p.pace.min : 10, days: Math.max(1, Math.min(7, (p.pace && p.pace.days) || 5)) });
  const pathRec = p => p.path || (p.path = { rv: {}, log: [] });

  /* the stations of a goal, in order */
  function stations(goal) {
    const out = [];
    for (const setId of GOALS[goal].sets) {
      const st = K.set(setId), rows = st.rows, big = rows.length > 5;
      let since = [];
      rows.forEach((r, i) => {
        const chars = r.chars.map(k => k.ch);
        out.push({ id: setId + ":" + r.id, kind: "learn", set: setId, row: r.id, name: r.name, mark: chars[0], chars });
        since = since.concat(chars);
        if (big && i % 2 === 1 && i < rows.length - 1) { out.push({ id: "rv:" + setId + ":" + r.id, kind: "review", set: setId, name: "Trạm ôn", mark: "★", chars: since }); since = []; }
      });
      out.push({ id: "rv:" + setId + ":end", kind: "review", set: setId, name: "Ôn cả bảng " + st.name, mark: "🏁", chars: st.chars.map(k => k.ch), final: true });
    }
    return out;
  }
  function charDone(p, ch, goal = goalOf(p)) {
    const c = p.chars[ch]; if (!c) return false;
    return GOALS[goal].write ? c.freeBest >= 2 : c.best >= 2;
  }
  function stationDone(p, st, goal = goalOf(p)) {
    if (st.kind === "review") return (pathRec(p).rv[st.id] || 0) >= REVIEW_PASS;
    return st.chars.every(ch => charDone(p, ch, goal));
  }
  /* the first station not done yet; null when the goal is reached */
  function current(p) { const g = goalOf(p); return stations(g).find(st => !stationDone(p, st, g)) || null; }
  function state(p, st) {
    if (stationDone(p, st)) return "done";
    const cur = current(p); return cur && cur.id === st.id ? "current" : "locked";
  }
  const goalChars = goal => GOALS[goal].sets.flatMap(id => K.set(id).chars.map(k => k.ch));
  function progress(p) {
    const g = goalOf(p), all = stations(g), done = all.filter(st => stationDone(p, st, g)).length, chars = goalChars(g);
    return { stations: all.length, done, chars: chars.length, charsDone: chars.filter(ch => charDone(p, ch, g)).length };
  }
  /* rough number of weeks to reach a goal at a pace: new letters per session × days, plus a third for practice and reviews */
  function weeks(goal, pace) {
    const n = goalChars(goal).length, per = NEW_PER[pace.min] || 2;
    return Math.max(1, Math.round(n / (per * pace.days) * 1.3));
  }
  /* letters written in the last few practices: are they mostly 2–3 stars? (a struggling child gets fewer new letters) */
  function struggling(p) {
    const recent = p.log.filter(l => l.mode !== "quiz").slice(-6);
    return recent.length >= 4 && recent.reduce((s, l) => s + l.stars, 0) / recent.length < 2;
  }
  /* today's session, led by Cú Sensei */
  function session(p, now = Date.now()) {
    const g = goalOf(p), pace = paceOf(p), st = current(p), inGoal = new Set(goalChars(g));
    if (!st) {
      const due = P.due(p, now).filter(ch => inGoal.has(ch)).slice(0, 5);
      return { station: null, warm: due, practice: [], fresh: [], quiz: null, letters: due };
    }
    if (st.kind === "review") return { station: st, warm: [], practice: [], fresh: [], letters: [], quiz: { set: st.set, chars: st.chars, n: REVIEW_N, review: true } };
    const warm = P.due(p, now).filter(ch => inGoal.has(ch)).slice(0, pace.min >= 10 ? 3 : 2);
    const todo = st.chars.filter(ch => !charDone(p, ch, g));
    const practice = todo.filter(ch => p.chars[ch] && p.chars[ch].tries).slice(0, 2);
    const nNew = Math.max(0, (struggling(p) ? 1 : NEW_PER[pace.min]) - (practice.length >= 2 ? 1 : 0)) || (practice.length ? 0 : 1);
    const fresh = todo.filter(ch => !practice.includes(ch) && !(p.chars[ch] && p.chars[ch].tries)).slice(0, nNew);
    const letters = warm.concat(practice, fresh);
    /* the quiz: today's letters and the rest of this station that the child has met, topped up with done letters of the set */
    const setDone = K.set(st.set).chars.map(k => k.ch).filter(ch => charDone(p, ch, g) || ch in p.chars);
    const qchars = [...new Set(letters.filter(ch => K.get(ch).set === st.set).concat(st.chars.filter(ch => ch in p.chars), setDone))].slice(0, 12);
    return { station: st, warm, practice, fresh, letters, quiz: qchars.length >= 3 ? { set: st.set, chars: qchars, n: 6, review: false } : null };
  }
  /* how many sessions the child has had on a station (shown as "buổi 2") */
  const sessionsOn = (p, id) => pathRec(p).log.filter(s => s.st === id).length;
  function recordSession(p, { st, letters = [], stars = [], quiz = null, now = Date.now() }) {
    const r = pathRec(p);
    r.log.push({ t: now, st: st || null, letters, stars, quiz });
    if (r.log.length > 40) r.log.shift();
    return r.log[r.log.length - 1];
  }
  function recordReview(p, id, right) { const r = pathRec(p); r.rv[id] = Math.max(r.rv[id] || 0, right); return r.rv[id] >= REVIEW_PASS; }

  /* days studied this week (Monday first) against the days the family chose */
  function week(p, now = Date.now()) {
    const d = new Date(now), back = (d.getDay() + 6) % 7, out = [];
    for (let i = 0; i < 7; i++) { const t = now - (back - i) * DAY; out.push({ key: P.dayKey(t), done: !!p.days[P.dayKey(t)], future: i > back }); }
    return { days: out, done: out.filter(x => x.done).length, target: paceOf(p).days };
  }
  /* the placement check: one letter per row of hiragana, listen and pick; stops after 3 wrong in a row */
  function placementQuestions(rnd = Math.random) {
    return K.set("hira").rows.map(r => r.chars[Math.floor(rnd() * r.chars.length)].ch);
  }
  function applyPlacement(p, known, now = Date.now()) {
    for (const ch of known) { const c = P.charRec(p, ch); c.placed = true; c.seen++; c.last = Math.max(c.last, now); }
  }

  const listVi = chs => chs.length <= 1 ? chs.join("") : chs.slice(0, -1).join(", ") + " và " + chs[chs.length - 1];
  /* what Cú Sensei says on the home screen: picks up from the last session and says what today holds */
  function greet(p, now = Date.now()) {
    const h = new Date(now).getHours(), hi = (h < 11 ? "Chào buổi sáng " : h < 18 ? "Chào " : "Chào buổi tối ") + p.name + "!";
    const s = session(p, now), last = pathRec(p).log.slice(-1)[0], parts = [hi];
    if (last) {
      const gap = Math.floor((now - last.t) / DAY);
      if (gap >= 3) parts.push("Lâu rồi mới gặp con, mình ôn lại một chút nhé.");
      else if (last.letters && last.letters.length) parts.push((gap === 0 ? "Lúc nãy" : gap === 1 ? "Hôm qua" : "Lần trước") + " con đã học " + listVi(last.letters.slice(-3)) + ".");
    }
    const streak = P.streak(p, now); if (streak >= 2) parts.push("Con đã học " + streak + " ngày liền, giỏi quá!");
    if (!s.station) parts.push(s.warm.length ? "Con đã xong mục tiêu rồi! Hôm nay mình ôn " + listVi(s.warm) + " nhé." : "Con đã xong mục tiêu " + GOALS[goalOf(p)].name + "! Bố mẹ có thể chọn mục tiêu mới.");
    else if (s.station.kind === "review") parts.push("Hôm nay là " + s.station.name + ": đố " + REVIEW_N + " câu, đúng " + REVIEW_PASS + " câu là qua trạm!");
    else {
      const bits = [];
      if (s.warm.length) bits.push("ôn " + listVi(s.warm));
      if (s.practice.length) bits.push("viết lại " + listVi(s.practice));
      if (s.fresh.length) bits.push("học chữ mới " + listVi(s.fresh));
      parts.push((last || p.log.length ? "Hôm nay mình " : "Hôm nay mình bắt đầu " + s.station.name + ": ") + bits.join(", rồi ") + " nhé.");
    }
    return parts.join(" ");
  }
  /* a compact summary for an AI model: the goal, where the child is, today's session, the last one, and the weak spots */
  function brief(p, now = Date.now()) {
    const g = goalOf(p), s = session(p, now), last = pathRec(p).log.slice(-1)[0], pr = progress(p);
    const weak = Object.keys(p.chars).filter(ch => { const c = p.chars[ch]; return c.tries && c.stars.slice(-3).some(x => Math.abs(x) <= 1); }).slice(0, 6);
    const mix = []; for (const [ch, c] of Object.entries(p.chars)) for (const [o, n] of Object.entries(c.mix || {})) if (n >= 2) mix.push(ch + "/" + o);
    return { app: "kana-nhi", age: p.age || null, goal: GOALS[g].name, pace: paceOf(p), station: s.station ? s.station.name + (s.station.kind === "review" ? " (trạm ôn)" : "") : "đã xong mục tiêu",
      progress: pr.charsDone + "/" + pr.chars + " chữ, " + pr.done + "/" + pr.stations + " trạm",
      today: { review: s.warm, practice: s.practice, newLetters: s.fresh, quiz: !!s.quiz },
      lastSession: last ? { daysAgo: Math.floor((now - last.t) / DAY), letters: last.letters, stars: last.stars, quiz: last.quiz } : null,
      weak, mixUps: mix.slice(0, 4), streakDays: P.streak(p, now), minutesWeek: P.minutes(p, now, 7) };
  }
  const api = { GOALS, AGES, PACES, NEW_PER, REVIEW_PASS, REVIEW_N, goalOf, paceOf, stations, charDone, stationDone, current, state, progress, weeks, session,
    sessionsOn, recordSession, recordReview, week, placementQuestions, applyPlacement, greet, brief, listVi };
  root.Path = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
