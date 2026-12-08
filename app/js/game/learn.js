"use strict";
/* One letter in three steps: watch the strokes, trace over the model, write alone on the grid.
   Tracing and writing are checked stroke by stroke; the result goes into the profile, which the assistant reads.
   In a session (Session.start) Cú Sensei introduces each new letter and says what to do at each step; opts:
   session, fresh (the new letters), traceOnly (goal "Làm quen": watch and trace, no writing alone),
   onLetter(ch, stars) when a letter is finished, onFinish() after the last letter.
   Hints come in three levels, stroke by stroke: 1 Cú says what went wrong; 2 the dot, arrow and the stroke itself light up;
   3 Cú writes that stroke slowly and the child writes it after. After 4 wrong strokes in a row Cú asks for a short breathing break.
   In a session a letter moves on by its stars: 3★ goes on; 2★ the first time writes once more; 1★ writes again, and a second 1★
   sends it back to tracing (the letter is marked "again" and comes first next session).
   Children under 6 see no romaji, and their strokes are judged a little more kindly. */
const Learn = (() => {
  const FB = {
    ok: ["Đúng rồi!", "Giỏi quá!", "Đẹp lắm!", "Chuẩn luôn!"],
    start: "Đặt bút ở chấm số {n} nhé.",
    direction: "Ngược chiều rồi. Viết từ chấm số {n} theo mũi tên nhé.",
    shape: "Nét {n} chưa đúng dáng. Viết chậm theo đường mờ nhé.",
    short: "Kéo nét {n} dài hơn một chút nhé.",
    order: "Chưa đến nét đó. Viết nét số {n} trước nhé."
  };
  let list = [], i = 0, browse = false, step = "watch", lastDone = null, opts = {};
  let att = {}, pending = null, retrace = false, badRun = 0, calmTimer = 0;
  const young = () => { const a = me() && me().age; return !!a && a < 6; };
  const pad = createPad($("pad"), { onStroke, onDone });
  const cur = () => KANA.get(list[i]);

  function start(chars, at = 0, fromGrid = false, o = {}) {
    browse = fromGrid; opts = o || {}; att = {}; pending = null; retrace = false; badRun = 0;
    pad.setEase(young() ? 1.2 : 1); $("romaji").hidden = young();
    $("backBtn").textContent = browse ? "← Bảng chữ" : "← Lộ trình";
    $("prevBtn").hidden = $("nextBtn").hidden = !!opts.session;
    document.querySelector('#steps li[data-step="free"]').hidden = !!opts.traceOnly; list = fromGrid ? KANA.LIST.filter(k => k.set === KANA.get(chars[0]).set).map(k => k.ch) : chars.slice(); i = fromGrid ? list.indexOf(chars[0]) : at;
    show("learn"); open(firstStep(list[i]));
  }
  /* a letter already traced well starts at "write alone"; one the child knew at the placement check starts at tracing */
  function firstStep(ch) {
    const c = me().chars[ch];
    if (opts.traceOnly) return c && (c.placed || c.best >= 2) ? "trace" : "watch";
    return c && c.best >= 2 ? "free" : c && c.placed ? "trace" : "watch";
  }
  /* what Cú Sensei says when a step opens */
  function cuSays(k, s, n) {
    const isNew = opts.fresh && opts.fresh.includes(k.ch);
    if (s === "watch") return (isNew ? "Chữ mới! " : "") + "Chữ " + k.ch + " đọc là " + k.ro + ", như trong " + k.word + ": " + k.vi + ". " +
      (isNew && mnemo(k) ? "Mẹo nhớ: " + mnemo(k) + " " : "") + "Con xem kỹ " + n + " nét nhé.";
    if (s === "trace") return "Giờ con tô theo chữ " + k.ch + ", bắt đầu từ chấm số 1.";
    return "Giờ con tự viết chữ " + k.ch + ", không có mẫu. " + n + " nét nhé.";
  }
  const mnemo = k => Mnemo.of(k.ch);
  function open(s) {
    const k = cur(); step = s; $("done").hidden = true; $("calm").hidden = true; badRun = 0;
    const m = mnemo(k); $("mnemo").textContent = m; $("mnemo").hidden = !m || s !== "watch";
    $("bigCh").textContent = k.ch; $("romaji").textContent = k.ro;
    $("wordIcon").textContent = k.icon; $("wordKana").textContent = k.word; $("wordVi").textContent = k.vi;
    $("planStep").textContent = browse ? k.setName + " · " + k.rowName + " · " + (i + 1) + "/" + list.length : (opts.session ? "Buổi học · chữ " : "Bài hôm nay ") + (i + 1) + "/" + list.length;
    document.querySelectorAll("#steps li").forEach(li => li.classList.toggle("on", li.dataset.step === s));
    Progress.markSeen(me(), k.ch); save();
    pad.load(k.ch, s);
    $("stepGo").hidden = s !== "watch"; $("hintBtn").hidden = s !== "free"; $("clearBtn").hidden = s === "watch";
    const n = STROKES[k.ch].d.length;
    const spoke = Cu.line(cuSays(k, s, n), !!opts.session);
    if (s === "watch") { if (!spoke) say(k.ch); setFb("Chữ " + k.ch + " có " + n + " nét. Xem kỹ thứ tự nét nhé."); pad.animate(); }
    else if (s === "trace") setFb("Tô theo nét số 1, bắt đầu từ chấm tròn.");
    else setFb("Tự viết chữ " + k.ch + " nhé, " + n + " nét.");
    Bridge.emit("letter-open", { ch: k.ch, step: s });
  }
  function setFb(t, cls) { const f = $("feedback"); f.textContent = t; f.className = "feedback" + (cls ? " fb-" + cls : ""); }
  function say(t) { Voice.say(t, "ja"); }
  function onStroke(r) {
    if (r.ok) { badRun = 0; return setFb(FB.ok[Math.floor(Math.random() * FB.ok.length)] + (r.left ? " Tiếp nét số " + (r.idx + 2) + "." : ""), "good"); }
    badRun++;
    const n = r.idx + 1, lvl = pad.state.fails, base = FB[r.reason].replace("{n}", n);
    if (badRun >= 4) return calm();
    if (lvl <= 1) { setFb(base, "bad"); if (opts.session) Cu.line(base); return; }
    if (lvl === 2) {
      if (step === "trace") pad.focus(r.idx);
      const t = base + " Nhìn chấm đỏ và mũi tên nhé.";
      setFb(t, "bad"); Cu.line(t, !!opts.session); return;
    }
    const t = "Cú viết mẫu nét số " + n + " nhé. Con xem rồi viết theo.";
    setFb(t, "bad"); Cu.line(t, !!opts.session);
    pad.playStroke(r.idx).then(ok => { if (ok) { if (step === "free") pad.showHint(); else pad.focus(r.idx); } });
  }
  /* 4 wrong strokes in a row: a short breathing break, then the same stroke with the hint on */
  function calm() {
    badRun = 0; clearTimeout(calmTimer);
    const p = me(), ch = cur().ch;
    Path.note(p, "calm:" + ch, "Có lúc con hơi nản ở chữ " + ch + ", Cú cho nghỉ thở một chút rồi viết tiếp."); save();
    $("calmGo").disabled = true; $("calm").hidden = false;
    Cu.line("Mình nghỉ một chút nhé. Hít vào thật sâu, thở ra thật chậm. Viết sai là bình thường, con đang giỏi lên đấy!", true);
    calmTimer = setTimeout(() => { $("calmGo").disabled = false; }, 4000);
    Bridge.emit("calm", { ch });
  }
  $("calmGo").onclick = () => {
    $("calm").hidden = true;
    if (step === "free") pad.showHint(); else pad.focus();
    setFb("Mình viết tiếp nét số " + (pad.state.idx + 1) + " nhé. Từ từ thôi.", "");
  };
  function onDone(res) {
    const stars = Stroke.stars(res.mistakes.length, res.strokes), p = me();
    Progress.record(p, { ch: res.ch, mode: res.mode, stars, mistakes: res.mistakes, sec: res.sec }); save();
    lastDone = { ...res, stars };
    Bridge.emit("practice-done", { ch: res.ch, mode: res.mode, stars, mistakes: res.mistakes.length });
    if (opts.onLetter && (res.mode === "free" || opts.traceOnly)) opts.onLetter(res.ch, stars);
    say(res.ch);
    $("doneStars").textContent = starStr(stars);
    const k = cur(), c = p.chars[res.ch];
    if (c.again && stars >= 2 && (res.mode === "free" || opts.traceOnly)) { delete c.again; save(); }
    pending = opts.session ? advance(res.mode, stars, c) : null;
    if (pending) {
      $("doneMsg").textContent = pending.msg; $("doneNext").textContent = pending.btn; $("done").hidden = false;
      setTimeout(() => { if (!$("done").hidden) Cu.say(pending ? pending.msg : $("doneMsg").textContent, { queue: true }); }, 700);
      return;
    }
    const back = res.mode === "trace" && retrace;
    $("doneMsg").textContent = back ? "Con tô xong chữ " + k.ch + " rồi. Buổi sau mình viết lại chữ này nhé." : res.mode === "trace"
      ? (opts.traceOnly ? (stars === 3 ? "Tô đẹp quá! Con nhớ chữ " + k.ch + " rồi đấy." : "Con tô xong chữ " + k.ch + " rồi. Muốn đẹp hơn thì bấm Viết lại nhé.")
        : stars === 3 ? "Tô đẹp quá! Giờ thử tự viết không cần mẫu nhé." : "Con tô xong rồi. Tô thêm lần nữa hoặc thử tự viết nhé.")
      : (stars === 3 ? "Tuyệt vời! Con đã tự viết đúng chữ " + k.ch + "." : "Con viết xong chữ " + k.ch + ". Cú Sensei sẽ nhắc con ôn lại chữ này.");
    const last = i + 1 >= list.length;
    $("doneNext").textContent = res.mode === "trace" && !opts.traceOnly && !back ? "Tự viết →" : (!last ? "Chữ tiếp theo →" : opts.onFinish ? "Tiếp →" : "Xong bài →");
    $("done").hidden = false;
    if (opts.session) setTimeout(() => { if (!$("done").hidden) Cu.say($("doneMsg").textContent, { queue: true }); }, 700);
  }
  /* the session rule for what comes after a letter; null means go on as usual */
  function advance(mode, stars, c) {
    const ch = cur().ch, a = att[ch] || (att[ch] = []);
    if (mode === "trace" && retrace) return null;
    if (mode === "trace" && opts.traceOnly) {
      a.push(stars);
      return stars === 1 && a.length === 1 ? { to: "trace", btn: "Tô lại →", msg: "Con tô lại chữ " + ch + " một lần nữa nhé, theo chấm số và mũi tên." } : null;
    }
    if (mode !== "free") return null;
    a.push(stars);
    if (stars === 1 && a.length >= 3) { c.again = true; save(); }
    if (stars === 3 || a.length >= 3) return null;
    if (stars === 2) return a.length === 1 ? { to: "free", btn: "Viết thêm lần nữa →", msg: "Gần đúng rồi! Con viết thêm một lần nữa cho thật đẹp nhé." } : null;
    if (a.filter(x => x === 1).length >= 2) {
      c.again = true; save();
      return { to: "trace", btn: "Tô lại →", msg: "Chữ " + ch + " hơi khó. Mình tô lại một lần, buổi sau Cú cho con viết lại nhé." };
    }
    return { to: "free", btn: "Viết lại →", msg: "Con thử viết lại nhé. Nhìn kỹ chấm số và đi theo mũi tên." };
  }
  function next() {
    if (pending) { const to = pending.to; pending = null; if (to === "trace") retrace = !opts.traceOnly; return open(to); }
    if (retrace && step === "trace") retrace = false;
    else if (step === "trace" && !opts.traceOnly) return open("free");
    if (i + 1 < list.length) { i++; return open(firstStep(list[i])); }
    if (opts.onFinish) { const f = opts.onFinish; opts = {}; return f(); }
    if (!browse) toast("Xong bài hôm nay! Cú Sensei rất vui. 🦉");
    browse ? openChars() : openHome();
  }
  $("doneNext").onclick = next;
  $("againBtn").onclick = () => open(step);
  $("stepGo").onclick = () => open("trace");
  $("replayBtn").onclick = () => { if (step === "watch") pad.animate(); else { const s = step; pad.animate().then(ok => { if (ok) pad.load(cur().ch, s); }); } };
  $("hintBtn").onclick = () => { pad.showHint(); setFb("Gợi ý: nét số " + (pad.state.idx + 1) + " bắt đầu ở chấm tròn."); };
  $("clearBtn").onclick = () => open(step);
  $("sayBtn").onclick = () => say(cur().ch);
  $("sayWordBtn").onclick = $("wordBtn").onclick = () => say(cur().word);
  $("prevBtn").onclick = () => { if (i > 0) { i--; open(firstStep(list[i])); } };
  $("nextBtn").onclick = () => { if (i + 1 < list.length) { i++; open(firstStep(list[i])); } };
  $("backBtn").onclick = () => { Voice.stop(); browse ? openChars() : openHome(); };
  document.querySelectorAll("#steps li").forEach(li => { li.onclick = () => open(li.dataset.step); });
  return { start, open, pad, get step() { return step; }, get last() { return lastDone; }, get ch() { return list[i]; } };
})();
