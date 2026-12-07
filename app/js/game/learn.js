"use strict";
/* One letter in three steps: watch the strokes, trace over the model, write alone on the grid.
   Tracing and writing are checked stroke by stroke; the result goes into the profile, which the assistant reads. */
const Learn = (() => {
  const FB = {
    ok: ["Đúng rồi!", "Giỏi quá!", "Đẹp lắm!", "Chuẩn luôn!"],
    start: "Đặt bút ở chấm số {n} nhé.",
    direction: "Ngược chiều rồi. Viết từ chấm số {n} theo mũi tên nhé.",
    shape: "Nét {n} chưa đúng dáng. Viết chậm theo đường mờ nhé.",
    short: "Kéo nét {n} dài hơn một chút nhé.",
    order: "Chưa đến nét đó. Viết nét số {n} trước nhé."
  };
  let list = [], i = 0, browse = false, step = "watch", lastDone = null;
  const pad = createPad($("pad"), { onStroke, onDone });
  const cur = () => KANA.get(list[i]);

  function start(chars, at = 0, fromGrid = false) {
    browse = fromGrid; list = fromGrid ? KANA.LIST.filter(k => k.set === KANA.get(chars[0]).set).map(k => k.ch) : chars.slice(); i = fromGrid ? list.indexOf(chars[0]) : at;
    show("learn"); open(firstStep(list[i]));
  }
  /* a letter already traced well starts at "write alone" */
  function firstStep(ch) { const c = me().chars[ch]; return c && c.best >= 2 ? "free" : "watch"; }
  function open(s) {
    const k = cur(); step = s; $("done").hidden = true;
    $("bigCh").textContent = k.ch; $("romaji").textContent = k.ro;
    $("wordIcon").textContent = k.icon; $("wordKana").textContent = k.word; $("wordVi").textContent = k.vi;
    $("planStep").textContent = browse ? k.setName + " · " + k.rowName + " · " + (i + 1) + "/" + list.length : "Bài hôm nay " + (i + 1) + "/" + list.length;
    document.querySelectorAll("#steps li").forEach(li => li.classList.toggle("on", li.dataset.step === s));
    Progress.markSeen(me(), k.ch); save();
    pad.load(k.ch, s);
    $("stepGo").hidden = s !== "watch"; $("hintBtn").hidden = s !== "free"; $("clearBtn").hidden = s === "watch";
    const n = STROKES[k.ch].d.length;
    if (s === "watch") { say(k.ch); setFb("Chữ " + k.ch + " có " + n + " nét. Xem kỹ thứ tự nét nhé."); pad.animate(); }
    else if (s === "trace") setFb("Tô theo nét số 1, bắt đầu từ chấm tròn.");
    else setFb("Tự viết chữ " + k.ch + " nhé, " + n + " nét.");
    Bridge.emit("letter-open", { ch: k.ch, step: s });
  }
  function setFb(t, cls) { const f = $("feedback"); f.textContent = t; f.className = "feedback" + (cls ? " fb-" + cls : ""); }
  function say(t) { Voice.say(t, "ja"); }
  function onStroke(r) {
    if (r.ok) setFb(FB.ok[Math.floor(Math.random() * FB.ok.length)] + (r.left ? " Tiếp nét số " + (r.idx + 2) + "." : ""), "good");
    else setFb(FB[r.reason].replace("{n}", r.idx + 1), "bad");
  }
  function onDone(res) {
    const stars = Stroke.stars(res.mistakes.length, res.strokes), p = me();
    Progress.record(p, { ch: res.ch, mode: res.mode, stars, mistakes: res.mistakes, sec: res.sec }); save();
    lastDone = { ...res, stars };
    Bridge.emit("practice-done", { ch: res.ch, mode: res.mode, stars, mistakes: res.mistakes.length });
    say(res.ch);
    $("doneStars").textContent = starStr(stars);
    const k = cur();
    $("doneMsg").textContent = res.mode === "trace"
      ? (stars === 3 ? "Tô đẹp quá! Giờ thử tự viết không cần mẫu nhé." : "Con tô xong rồi. Tô thêm lần nữa hoặc thử tự viết nhé.")
      : (stars === 3 ? "Tuyệt vời! Con đã tự viết đúng chữ " + k.ch + "." : "Con viết xong chữ " + k.ch + ". Cú Sensei sẽ nhắc con ôn lại chữ này.");
    $("doneNext").textContent = res.mode === "trace" ? "Tự viết →" : (i + 1 < list.length ? "Chữ tiếp theo →" : "Xong bài →");
    $("done").hidden = false;
  }
  function next() {
    if (step === "trace") return open("free");
    if (i + 1 < list.length) { i++; return open(firstStep(list[i])); }
    if (!browse) toast("Xong bài hôm nay! Cú Sensei rất vui. 🦉");
    openHome();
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
  $("backBtn").onclick = () => openHome();
  document.querySelectorAll("#steps li").forEach(li => { li.onclick = () => open(li.dataset.step); });
  return { start, open, pad, get step() { return step; }, get last() { return lastDone; }, get ch() { return list[i]; } };
})();
