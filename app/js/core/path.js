"use strict";
/* The learning path ("Lộ trình"): what a child is aiming for, the stations on the way, and today's session.
   A goal picks the sets of letters; each row of letters is one station, with a review station (a short quiz) after every
   two rows of hiragana or katakana and at the end of each set. A station is done when every letter in it is written alone
   with 2 stars or more (for the "Làm quen" goal, traced with 2 stars). A session is what Cú Sensei leads in one sitting:
   a warm-up with letters due for review, letters of the station still being practised, a few new ones, then a short quiz.
   Once a week, after 3 sessions, the session is a weekly check instead (8 questions on the week's letters); a very good
   check adds one new letter per session, a poor one takes one away. "Sổ tay của Cú" keeps up to 20 short notes that
   Cú writes from what happens (a letter written well at once, a stroke often wrong, two letters mixed up, the weekly check),
   which the parents read and the AI receives.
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
  const pathRec = p => { const r = p.path || (p.path = { rv: {}, log: [] }); r.wk = r.wk || {}; r.notes = r.notes || []; r.boost = r.boost || 0; return r; };
  const CHECK_N = 8, CHECK_AFTER = 3, NOTES_MAX = 20;
  const newPer = p => Math.max(1, Math.min(4, (NEW_PER[paceOf(p).min] || 2) + pathRec(p).boost));
  /* Monday of the week, as a day key */
  function weekKey(now) { const d = new Date(now), back = (d.getDay() + 6) % 7; return P.dayKey(now - back * DAY); }
  const weekStart = now => { const d = new Date(now - ((new Date(now).getDay() + 6) % 7) * DAY); d.setHours(0, 0, 0, 0); return d.getTime(); };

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
    const chk = checkDue(p, now, st);
    if (chk) return { station: st, warm: [], practice: [], fresh: [], letters: [], check: true, quiz: { set: st.set, chars: chk, n: CHECK_N, check: true } };
    const todo = st.chars.filter(ch => !charDone(p, ch, g));
    /* letters sent back to tracing last time come first, then letters of this station already practised */
    const again = [...inGoal].filter(ch => p.chars[ch] && p.chars[ch].again && !warm.includes(ch));
    const practice = [...new Set(again.concat(todo.filter(ch => p.chars[ch] && p.chars[ch].tries)))].slice(0, 2);
    const nNew = Math.max(0, (struggling(p) ? 1 : newPer(p)) - (practice.length >= 2 ? 1 : 0)) || (practice.length ? 0 : 1);
    const fresh = todo.filter(ch => !practice.includes(ch) && !(p.chars[ch] && p.chars[ch].tries)).slice(0, nNew);
    const letters = warm.concat(practice, fresh);
    /* the quiz: today's letters and the rest of this station that the child has met, topped up with done letters of the set */
    const setDone = K.set(st.set).chars.map(k => k.ch).filter(ch => charDone(p, ch, g) || ch in p.chars);
    const qchars = [...new Set(letters.filter(ch => K.get(ch).set === st.set).concat(st.chars.filter(ch => ch in p.chars), setDone))].slice(0, 12);
    return { station: st, warm, practice, fresh, letters, quiz: qchars.length >= 3 ? { set: st.set, chars: qchars, n: 6, review: false } : null };
  }
  /* the weekly check is due when this week has 3 sessions, no check yet, and 4+ letters of the station's set were written:
     it asks about those letters (and this week's weak ones) */
  function checkDue(p, now, st) {
    const r = pathRec(p), from = weekStart(now);
    if (r.wk[weekKey(now)]) return null;
    if (r.log.filter(x => x.t >= from && !x.check).length < CHECK_AFTER) return null;
    const met = [...new Set(p.log.filter(l => l.t >= from && l.mode !== "quiz").map(l => l.ch))].filter(ch => K.get(ch) && K.get(ch).set === st.set);
    return met.length >= 4 ? met.slice(-12) : null;
  }
  function recordCheck(p, right, total, now = Date.now()) {
    const r = pathRec(p), ratio = total ? right / total : 0, before = r.boost;
    if (ratio >= 0.85 && !struggling(p)) r.boost = Math.min(1, r.boost + 1);
    else if (ratio < 0.6) r.boost = Math.max(-1, r.boost - 1);
    r.wk[weekKey(now)] = { right, total, t: now, boost: r.boost };
    const ks = Object.keys(r.wk).sort(); while (ks.length > 12) delete r.wk[ks.shift()];
    note(p, "wk:" + weekKey(now), "Kiểm tra tuần: đúng " + right + "/" + total + " câu" + (r.boost > before ? ", Cú cho thêm một chữ mới mỗi buổi." : r.boost < before ? ", Cú bớt một chữ mới mỗi buổi để con ôn chắc hơn." : "."), now);
    return { boost: r.boost, change: r.boost - before };
  }
  /* this week's aim: the days the family chose, and new letters at the current pace */
  function weekGoal(p, now = Date.now()) {
    const w = week(p, now), from = weekStart(now);
    const firsts = new Set(), seen = new Set();
    for (const l of p.log) { if (l.mode === "quiz" || seen.has(l.ch)) continue; seen.add(l.ch); if (l.t >= from) firsts.add(l.ch); }
    return { days: w.done, daysTarget: w.target, fresh: firsts.size, freshTarget: newPer(p) * w.target, check: pathRec(p).wk[weekKey(now)] || null };
  }

  /* Sổ tay của Cú: short notes, newest last, one per key (a later note with the same key replaces it) */
  function note(p, key, text, now = Date.now()) {
    const r = pathRec(p), i = r.notes.findIndex(n => n.k === key);
    if (i >= 0) r.notes.splice(i, 1);
    r.notes.push({ k: key, t: now, text });
    while (r.notes.length > NOTES_MAX) r.notes.shift();
  }
  const has = (p, key) => pathRec(p).notes.some(n => n.k === key);
  const REASON = { start: "đặt bút sai chỗ", direction: "viết ngược chiều", shape: "lệch dáng", short: "nét quá ngắn", order: "sai thứ tự nét" };
  /* what Cú notices after a session; rules only, no AI */
  function scan(p, now = Date.now(), letters = []) {
    for (const ch of letters) {
      const c = p.chars[ch]; if (!c) continue;
      const frees = c.stars.filter(x => x > 0);
      if (frees.length === 1 && frees[0] === 3 && !has(p, "ace:" + ch)) note(p, "ace:" + ch, "Viết chữ " + ch + " đúng 3 sao ngay lần đầu tự viết.", now);
      for (const [k, rs] of Object.entries(c.strokeErr || {})) for (const [why, n] of Object.entries(rs))
        if (n >= 3 && !has(p, "err:" + ch + ":" + k + ":" + why)) note(p, "err:" + ch + ":" + k + ":" + why, "Chữ " + ch + ": nét " + k + " hay " + REASON[why] + " (" + n + " lần).", now);
      if (c.again) note(p, "again:" + ch, "Chữ " + ch + " còn khó, Cú cho con tô lại và viết lại buổi sau.", now);
    }
    for (const [ch, c] of Object.entries(p.chars)) for (const [o, n] of Object.entries(c.mix || {}))
      if (n >= 2 && !has(p, "mix:" + ch + ":" + o) && !has(p, "mix:" + o + ":" + ch)) note(p, "mix:" + ch + ":" + o, "Hay nhầm " + ch + " với " + o + " khi nghe.", now);
    const sk = P.streak(p, now);
    if (sk >= 5 && sk % 5 === 0) note(p, "streak:" + sk, "Học " + sk + " ngày liền, rất chăm!", now);
  }
  function notes(p) { return pathRec(p).notes.slice(); }

  /* the questions a child can tap on "Hỏi Cú", each with a built-in answer at once; the AI may add to it */
  const ASK = [
    { id: "today", label: "Hôm nay con học gì?", ai: "Hôm nay con học gì? Trả lời đúng theo dữ liệu, 2 câu." },
    { id: "weak", label: "Chữ nào con hay sai?", ai: "Chữ nào con hay viết sai hay nhầm, và sửa thế nào? 2–3 câu, đúng theo dữ liệu." },
    { id: "trick", label: "Mẹo nhớ chữ khó", ai: "Cho con một mẹo nhớ vui cho một chữ con còn hay sai (hoặc chữ mới hôm nay), 2 câu." },
    { id: "good", label: "Con giỏi chữ nào rồi?", ai: "Khen con thật cụ thể: con đã giỏi những chữ nào, tuần này con chăm thế nào. 2 câu." }
  ];
  function weakList(p) {
    return Object.keys(p.chars).filter(ch => { const c = p.chars[ch]; return c.tries && (c.again || c.stars.slice(-3).some(x => Math.abs(x) <= 1)); })
      .sort((a, b) => (p.chars[b].again ? 1 : 0) - (p.chars[a].again ? 1 : 0)).slice(0, 3);
  }
  function answer(p, id, now = Date.now(), mnemo = null) {
    const s = session(p, now), weak = weakList(p);
    if (id === "weak") {
      const mix = []; for (const [ch, c] of Object.entries(p.chars)) for (const [o, n] of Object.entries(c.mix || {})) if (n >= 2) mix.push(ch + " với " + o);
      if (!weak.length && !mix.length) return "Con chưa có chữ nào hay sai cả. Giỏi lắm!";
      return (weak.length ? "Con còn hay sai " + listVi(weak) + ". Mình viết chậm, theo chấm số và mũi tên nhé." : "") + (mix.length ? " Con hay nhầm " + mix[0] + " khi nghe, nhìn kỹ chữ nhé." : "");
    }
    if (id === "trick") {
      const ch = weak[0] || s.fresh[0] || s.practice[0] || (s.station && s.station.chars[0]);
      const m = ch && mnemo ? mnemo(ch) : "";
      return ch ? "Mẹo nhớ chữ " + ch + ": " + (m || "nhìn kỹ hình dáng và đọc to tên chữ nhé.") : "Con bấm Học tiếp, Cú sẽ kể mẹo nhớ cho từng chữ mới nhé!";
    }
    if (id === "good") {
      const good = Object.keys(p.chars).filter(ch => p.chars[ch].freeBest === 3 || (!GOALS[goalOf(p)].write && p.chars[ch].best === 3));
      const wg = weekGoal(p, now);
      return (good.length ? "Con đã viết đẹp " + good.length + " chữ, như " + listVi(good.slice(-3)) + ". " : "Con mới bắt đầu thôi, Cú tin con sẽ giỏi! ") +
        (wg.days ? "Tuần này con đã học " + wg.days + " ngày rồi." : "");
    }
    if (s.check) return "Hôm nay là ngày kiểm tra tuần: đố " + CHECK_N + " câu về các chữ con học tuần này.";
    if (s.station && s.station.kind === "review") return "Hôm nay con qua " + s.station.name + ": đúng " + REVIEW_PASS + "/" + REVIEW_N + " câu là qua trạm.";
    return s.letters.length ? "Hôm nay con luyện " + listVi(s.letters) + (s.fresh.length ? ", trong đó chữ mới là " + listVi(s.fresh) : "") + "." : "Con đã xong mục tiêu rồi, bố mẹ chọn mục tiêu mới nhé!";
  }

  /* the weekly note for parents, written from the data by rules: days, new letters, the check, what is going well, what to help with */
  function parentNote(p, now = Date.now()) {
    const wg = weekGoal(p, now), from = weekStart(now), out = [];
    const wl = p.log.filter(l => l.t >= from && l.mode !== "quiz");
    const met = [...new Set(wl.map(l => l.ch))], good = met.filter(ch => wl.some(l => l.ch === ch && l.mode === "free" && l.stars === 3));
    out.push("Tuần này bé học " + wg.days + "/" + wg.daysTarget + " ngày, " + P.minutes(p, now, 7) + " phút trong 7 ngày qua, " + (wg.fresh ? "làm quen " + wg.fresh + " chữ mới (mục tiêu " + wg.freshTarget + ")" : "chưa học chữ mới") + ".");
    if (wg.check) out.push("Kiểm tra tuần: đúng " + wg.check.right + "/" + wg.check.total + " câu" + (wg.check.boost > 0 ? "; Cú tăng nhịp thêm một chữ mới mỗi buổi." : wg.check.boost < 0 ? "; Cú giảm nhịp để bé ôn chắc hơn." : "."));
    if (good.length) out.push("Bé tự viết đẹp (3 sao): " + listVi(good.slice(0, 6)) + ".");
    const weak = weakList(p);
    if (weak.length) out.push("Bố mẹ có thể giúp bé ở " + listVi(weak) + ": cùng viết lên giấy, đọc to tên chữ, và nhắc bé viết theo thứ tự nét.");
    if (wg.days < wg.daysTarget && new Date(now).getDay() !== 1) out.push("Mỗi ngày " + paceOf(p).min + " phút đều đặn giúp bé nhớ lâu hơn học dồn một buổi dài.");
    return out.join(" ");
  }

  /* how many sessions the child has had on a station (shown as "buổi 2") */
  const sessionsOn = (p, id) => pathRec(p).log.filter(s => s.st === id).length;
  function recordSession(p, { st, letters = [], stars = [], quiz = null, check = false, now = Date.now() }) {
    const r = pathRec(p);
    r.log.push(check ? { t: now, st: st || null, letters, stars, quiz, check: true } : { t: now, st: st || null, letters, stars, quiz });
    if (r.log.length > 40) r.log.shift();
    scan(p, now, letters);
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
    else if (s.check) parts.push("Hôm nay là ngày kiểm tra tuần: đố " + CHECK_N + " câu về các chữ con học tuần này. Con làm được mà!");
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
      today: s.check ? { weeklyCheck: true } : { review: s.warm, practice: s.practice, newLetters: s.fresh, quiz: !!s.quiz },
      lastSession: last ? { daysAgo: Math.floor((now - last.t) / DAY), letters: last.letters, stars: last.stars, quiz: last.quiz } : null,
      weak, mixUps: mix.slice(0, 4), streakDays: P.streak(p, now), minutesWeek: P.minutes(p, now, 7),
      week: (({ days, daysTarget, fresh, freshTarget, check }) => ({ days, daysTarget, fresh, freshTarget, check: check && check.right + "/" + check.total }))(weekGoal(p, now)),
      notes: notes(p).slice(-5).map(n => n.text) };
  }
  const api = { GOALS, AGES, PACES, NEW_PER, REVIEW_PASS, REVIEW_N, goalOf, paceOf, stations, charDone, stationDone, current, state, progress, weeks, session,
    sessionsOn, recordSession, recordReview, week, weekGoal, weekKey, checkDue, ASK, answer, parentNote, weakList, recordCheck, note, notes, scan, newPer, CHECK_N, placementQuestions, applyPlacement, greet, brief, listVi };
  root.Path = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
