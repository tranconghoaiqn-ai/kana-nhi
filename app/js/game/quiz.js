"use strict";
/* The quiz screen: 8 questions, hear or see a letter and tap the answer. Every answer goes into the profile,
   so Cú Sensei knows which letters a child mixes up (for example シ and ツ).
   In a session, start(set, { chars, n, onFinish }) asks only about those letters and hands the result back instead of showing its own end screen. */
const QuizScreen = (() => {
  const ASK = { listen: "Nghe và chọn đúng chữ", read: "Chữ này đọc là gì?", twin: "Cẩn thận chữ giống nhau! Nghe và chọn đúng chữ" };
  let qs = [], i = 0, right = 0, setId = "hira", t0 = 0, busy = false, opts = {};
  function start(id, o = {}) {
    setId = id; opts = o || {}; qs = Quiz.make(me(), id, opts.n || 8, Math.random, opts.chars, { noRead: !!(me().age && me().age < 6) }); i = 0; right = 0; $("quizDone").hidden = true; show("quiz"); ask();
  }
  function dots() {
    const box = $("quizDots"); box.textContent = "";
    qs.forEach((q, k) => box.append(el("span", "qd" + (k < i ? (q.res ? " ok" : " bad") : k === i ? " cur" : ""))));
  }
  function ask() {
    const q = qs[i], k = KANA.get(q.ch); busy = false; t0 = Date.now();
    $("quizStep").textContent = (opts.check ? "Kiểm tra tuần" : opts.review ? "Trạm ôn" : KANA.set(setId).name) + " · câu " + (i + 1) + "/" + qs.length;
    $("quizAsk").textContent = ASK[q.kind]; $("quizFb").textContent = ""; $("quizFb").className = "feedback";
    const pr = $("quizPrompt"); pr.className = "quiz-prompt " + q.kind;
    pr.textContent = q.kind === "read" ? q.ch : "🔊";
    pr.onclick = () => Voice.say(q.ch, "ja");
    if (q.kind !== "read") setTimeout(() => Voice.say(q.ch, "ja"), 250);
    const box = $("quizOpts"); box.textContent = "";
    for (const o of q.options) {
      const b = el("button", "qopt" + (q.kind === "read" ? " ro" : ""), o); b.dataset.v = o;
      b.onclick = () => answer(o, b);
      box.append(b);
    }
    dots();
  }
  function answer(o, b) {
    if (busy) return; busy = true;
    const q = qs[i], ok = Quiz.check(q, o), k = KANA.get(q.ch);
    q.res = ok; if (ok) right++;
    const picked = q.kind === "read" ? null : o;
    Progress.recordQuiz(me(), { ch: q.ch, ok, picked, kind: q.kind, sec: (Date.now() - t0) / 1000 }); save();
    b.classList.add(ok ? "ok" : "bad");
    if (!ok) document.querySelectorAll("#quizOpts .qopt").forEach(x => { if (x.dataset.v === q.answer) x.classList.add("ok"); });
    $("quizFb").textContent = ok ? "Đúng rồi! " + q.ch + " đọc là " + k.ro + "." : "Chưa đúng. Đáp án là " + q.ch + " (" + k.ro + ").";
    $("quizFb").className = "feedback " + (ok ? "fb-good" : "fb-bad");
    Voice.say(q.ch, "ja");
    setTimeout(next, ok ? 900 : 1800);
  }
  function next() {
    i++;
    if (i < qs.length) return ask();
    dots();
    Bridge.emit("quiz-done", { set: setId, right, total: qs.length, missed: qs.filter(q => !q.res).map(q => q.ch) });
    if (opts.onFinish) { const f = opts.onFinish; opts = {}; return setTimeout(() => f({ right, total: qs.length, missed: qs.filter(q => !q.res).map(q => q.ch) }), 500); }
    const st = Quiz.stars(right, qs.length);
    $("quizStars").textContent = starStr(st);
    $("quizMsg").textContent = "Con đúng " + right + "/" + qs.length + " câu. " + (st === 3 ? "Xuất sắc!" : st === 2 ? "Giỏi lắm, đố thêm một lượt nhé!" : "Cú Sensei sẽ cho con ôn lại những chữ còn nhầm.");
    $("quizDone").hidden = false;
  }
  $("quizAgain").onclick = () => start(setId);
  $("quizHome").onclick = $("quizBack").onclick = () => { opts = {}; openHome(); };
  return { start, answer, get q() { return qs[i]; }, get index() { return i; }, get right() { return right; } };
})();
