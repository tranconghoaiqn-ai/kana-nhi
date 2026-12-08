"use strict";
/* One session, led by Cú Sensei from start to end (Path.session decides what it holds):
   warm-up letters due for review, letters of the station still being practised, new letters, then a short quiz,
   then the summary screen: stars, a sticker when a station is passed, and what comes next time.
   A review station is the quiz alone: 6 right out of 8 passes it. Once a week the session is the weekly check (Path.checkDue),
   whose result can change how many new letters a session brings. */
const Session = (() => {
  let cur = null;
  function start() {
    const p = me(); if (!p) return;
    const plan = Path.session(p), write = Path.GOALS[Path.goalOf(p)].write;
    cur = { plan, st: plan.station, stars: {}, quiz: null, passed: null, t0: Date.now() };
    Bridge.emit("session-start", { station: plan.station && plan.station.id, letters: plan.letters });
    if (plan.letters.length) {
      Learn.start(plan.letters, 0, false, { session: true, fresh: plan.fresh, traceOnly: !write,
        onLetter: (ch, stars) => { cur.stars[ch] = Math.max(cur.stars[ch] || 0, stars); }, onFinish: afterLetters });
    } else if (plan.quiz) runQuiz(true);
    else { toast("Hôm nay chưa có chữ nào cần học. Con vào Bảng chữ để tập tự do nhé!"); openHome(); }
  }
  function afterLetters() {
    if (!cur.plan.quiz) return finish();
    Cu.say("Giỏi lắm! Giờ mình chơi đố chữ một chút nhé.");
    runQuiz(false);
  }
  function runQuiz(first) {
    const q = cur.plan.quiz;
    if (first && q.check) Cu.say("Hôm nay là ngày kiểm tra tuần! Đố " + q.n + " câu về các chữ con học tuần này. Không sao nếu sai, Cú chỉ muốn biết con nhớ chữ nào rồi.");
    else if (first && q.review) Cu.say(cur.st.name + "! Đố " + q.n + " câu, đúng " + Path.REVIEW_PASS + " câu là qua trạm. Cố lên nhé!");
    QuizScreen.start(q.set, { chars: q.chars, n: q.n, review: q.review, check: q.check, onFinish: r => {
      cur.quiz = { right: r.right, total: r.total };
      if (q.check) cur.checkRes = Path.recordCheck(me(), r.right, r.total);
      if (q.review) cur.passed = Path.recordReview(me(), cur.st.id, r.right);
      save(); finish();
    } });
  }
  function finish() {
    const p = me(), letters = cur.plan.letters.filter(ch => ch in cur.stars), stars = letters.map(ch => cur.stars[ch]);
    Path.recordSession(p, { st: cur.st && cur.st.id, letters, stars, quiz: cur.quiz, check: !!cur.plan.check }); save();
    const avg = stars.length ? Math.round(stars.reduce((a, b) => a + b, 0) / stars.length) : cur.quiz ? Quiz.stars(cur.quiz.right, cur.quiz.total) : 0;
    $("sumStars").textContent = avg ? starStr(avg) : "";
    const box = $("sumLetters"); box.textContent = "";
    for (const ch of letters) { const b = el("div", "sum-ch"); b.append(el("span", "pc-ch", ch), el("span", "small", starStr(cur.stars[ch]))); box.append(b); }
    if (cur.quiz) box.append(el("div", "sum-quiz", (cur.plan.check ? "📝 Kiểm tra tuần: đúng " : "🎧 Đố chữ: đúng ") + cur.quiz.right + "/" + cur.quiz.total));
    const passed = cur.st && !cur.plan.check && Path.stationDone(p, cur.st), badge = $("sumBadge");
    badge.hidden = !cur.st || cur.plan.check || (!passed && cur.passed !== false);
    badge.textContent = passed ? "🏅 Con đã qua " + (cur.st.kind === "review" ? cur.st.name : "trạm " + cur.st.name) + "!" : "Lần sau mình đố lại trạm này nhé: cần đúng " + Path.REVIEW_PASS + " câu.";
    badge.className = "sum-badge" + (passed ? " won" : "");
    const next = Path.session(p), bits = [];
    if (next.fresh.length) bits.push("học chữ mới " + Path.listVi(next.fresh));
    else if (next.practice.length) bits.push("viết lại " + Path.listVi(next.practice));
    else if (next.station && next.station.kind === "review") bits.push("qua " + next.station.name);
    const ck = cur.checkRes, ckSay = !ck ? "" : ck.change > 0 ? "Con nhớ chữ rất tốt, từ buổi sau Cú cho con thêm một chữ mới! " : ck.change < 0 ? "Tuần sau mình học chậm lại một chút để nhớ thật chắc nhé. " : "";
    const say = ckSay + (avg >= 3 ? "Hôm nay con giỏi lắm! " : avg === 2 ? "Con học chăm lắm! " : "Con đã cố gắng rồi, giỏi lắm! ") +
      (passed ? "Con được một huy hiệu mới. " : "") + (bits.length ? "Lần sau mình " + bits[0] + " nhé." : next.station ? "" : "Con đã xong mục tiêu rồi!");
    $("sumSay").textContent = say;
    const pace = Path.paceOf(p);
    $("sumMore").hidden = Progress.minutes(p) >= pace.min || !(next.letters.length || next.quiz);
    show("summary"); Cu.say(say);
    Bridge.emit("session-done", { station: cur.st && cur.st.id, letters, stars, quiz: cur.quiz, passed: !!passed });
    cur = null;
  }
  $("sumHome").onclick = () => { Voice.stop(); openHome(); };
  $("sumMore").onclick = () => start();
  return { start, finish, get cur() { return cur; } };
})();
