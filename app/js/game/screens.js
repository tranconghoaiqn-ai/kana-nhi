"use strict";
/* Who is learning; the home screen (Cú Sensei, the goal, the path of stations); the letter board for free practice
   (the four sets: hiragana, katakana, each with dakuten, by row). */
const AVATARS = ["🐰", "🐱", "🐻", "🐼", "🦊", "🐸", "🐧", "🐨", "🦁", "🐯"];
const LEVEL_VI = { new: "Mới", heard: "Đã nghe", learning: "Đang học", known: "Đã thuộc", mastered: "Rất giỏi" };
let rowFilter = "all", pickedAv = AVATARS[0];

function openWho() {
  const list = $("whoList"); list.textContent = "";
  for (const p of DATA.profiles) {
    const b = el("button", "who-card"); b.append(el("span", "av", p.av), el("span", "nm", p.name));
    const c = Progress.counts(p, KANA.LIST.map(k => k.ch)); b.append(el("span", "small muted", (c.known + c.mastered) + "/" + KANA.LIST.length + " chữ"));
    b.onclick = () => { DATA.cur = p.id; save(); openHome(); };
    list.append(b);
  }
  if (DATA.profiles.length < 6) { const add = el("button", "who-card add"); add.append(el("span", "av", "＋"), el("span", "nm", "Thêm bé")); add.onclick = () => { $("addForm").hidden = false; $("nameInput").focus(); }; list.append(add); }
  $("addForm").hidden = DATA.profiles.length > 0;
  show("who");
}
function renderAvPick() {
  const box = $("avPick"); box.textContent = "";
  for (const a of AVATARS) { const b = el("button", "av-btn" + (a === pickedAv ? " on" : ""), a); b.type = "button"; b.onclick = () => { pickedAv = a; renderAvPick(); }; box.append(b); }
}
$("addForm").onsubmit = e => {
  e.preventDefault();
  const p = Progress.newProfile($("nameInput").value, pickedAv);
  DATA.profiles.push(p); DATA.cur = p.id; save(); $("nameInput").value = ""; openHome();
  Bridge.emit("profile-added", { id: p.id, name: p.name });
};
$("addCancel").onclick = () => { $("addForm").hidden = true; if (!DATA.profiles.length) $("addForm").hidden = false; };

/* home: Cú Sensei and today's session, the goal and the week, the path of stations. A child who has not met Cú yet meets Cú first. */
function openHome() {
  const p = me(); if (!p) return openWho();
  if (!p.onboarded) return Onboard.open(p);
  $("meAv").textContent = p.av; $("meName").textContent = p.name;
  const stars = Object.values(p.chars).reduce((s, c) => s + (c.freeBest || 0), 0);
  $("meStars").textContent = "⭐ " + stars; $("meStreak").textContent = "🔥 " + Progress.streak(p);
  $("cuMute").textContent = DATA.cuMute ? "🔇" : "🔊";
  Assistant.render(); renderGoal(); renderPath();
  show("home");
}
function renderGoal() {
  const p = me(), g = Path.GOALS[Path.goalOf(p)], pace = Path.paceOf(p), pr = Path.progress(p), w = Path.week(p);
  $("goalText").textContent = "🎯 " + g.name + " · " + pace.min + " phút/ngày";
  $("goalProg").textContent = pr.charsDone + "/" + pr.chars + " chữ · " + pr.done + "/" + pr.stations + " trạm";
  const box = $("weekDots"); box.textContent = "";
  const names = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  w.days.forEach((d, i) => box.append(el("span", "wd" + (d.done ? " ok" : d.future ? " fut" : ""), names[i])));
  box.append(el("span", "small muted wk-n", w.done + "/" + w.target + " ngày"));
  const wg = Path.weekGoal(p);
  $("weekGoal").textContent = "Tuần này: " + wg.fresh + "/" + wg.freshTarget + " chữ mới" + (wg.check ? " · kiểm tra tuần ✓ " + wg.check.right + "/" + wg.check.total : "");
}
function renderPath() {
  const p = me(), box = $("pathBox"), all = Path.stations(Path.goalOf(p)); box.textContent = "";
  let n = 0;
  for (const setId of Path.GOALS[Path.goalOf(p)].sets) {
    n++;
    const sts = all.filter(st => st.set === setId), set = KANA.set(setId), done = set.chars.filter(k => Path.charDone(p, k.ch)).length;
    const leg = el("div", "leg"); leg.append(el("h3", "leg-h", "Chặng " + n + " · " + set.name + " (" + done + "/" + set.chars.length + ")"));
    const row = el("div", "stations");
    for (const st of sts) {
      const state = Path.state(p, st), b = el("button", "stn " + st.kind + " " + state); b.dataset.st = st.id;
      b.append(el("span", "stn-m", state === "locked" ? "🔒" : state === "done" ? "✓" : st.mark), el("span", "stn-n", st.kind === "review" ? st.name : st.name));
      if (st.kind === "learn" && state !== "locked") b.append(el("span", "stn-c", st.chars.filter(ch => Path.charDone(p, ch)).length + "/" + st.chars.length));
      if (state === "current") b.append(el("span", "stn-now", "Đang học"));
      b.onclick = () => {
        if (state === "current") return Session.start();
        if (state === "locked") return toast("Con học xong trạm trước rồi mới mở trạm này nhé! 🔒");
        if (st.kind === "review") return QuizScreen.start(st.set, { chars: st.chars, n: 8 });
        Learn.start(st.chars, 0, false, { traceOnly: !Path.GOALS[Path.goalOf(p)].write });
      };
      row.append(b);
    }
    leg.append(row); box.append(leg);
  }
}
/* every letter by set and row, for free practice */
function openChars() { rowFilter = "all"; renderTabs(); renderGrid(); show("chars"); }
const curSet = () => KANA.set(Coach.focus(me()));
function renderTabs() {
  const sb = $("setTabs"); sb.textContent = "";
  for (const st of KANA.SETS) {
    const c = Progress.counts(me(), st.chars.map(k => k.ch));
    const b = el("button", "set-tab" + (st.id === curSet().id ? " on" : "")); b.dataset.set = st.id;
    b.append(el("span", "st-mark", st.mark), el("span", "st-name", st.name), el("span", "st-n", (c.known + c.mastered) + "/" + st.chars.length));
    b.onclick = () => { me().focus = st.id; rowFilter = "all"; save(); renderTabs(); renderGrid(); };
    sb.append(b);
  }
  const box = $("rowTabs"); box.textContent = "";
  const tabs = [{ id: "all", name: "Tất cả (" + curSet().chars.length + ")" }].concat(curSet().rows.map(r => ({ id: r.id, name: r.name })));
  for (const t of tabs) { const b = el("button", "tab" + (t.id === rowFilter ? " on" : ""), t.name); b.onclick = () => { rowFilter = t.id; renderTabs(); renderGrid(); }; box.append(b); }
}
function renderGrid() {
  const p = me(), box = $("grid"); box.textContent = "";
  for (const k of curSet().chars.filter(k => rowFilter === "all" || k.row === rowFilter)) {
    const lv = Progress.level(p, k.ch), c = p.chars[k.ch];
    const b = el("button", "card lv-" + lv); b.dataset.ch = k.ch;
    b.append(el("span", "c-lv", LEVEL_VI[lv]), el("span", "c-ch", k.ch), el("span", "c-ro", k.ro), el("span", "c-w", k.icon + " " + k.word));
    if (c && c.freeBest) b.append(el("span", "c-st", starStr(c.freeBest)));
    b.onclick = () => Learn.start([k.ch], 0, true);
    box.append(b);
  }
}
$("meBtn").onclick = () => openWho();
$("reportBtn").onclick = () => Report.open();
$("charsBtn").onclick = () => openChars();
$("charsBack").onclick = () => openHome();
$("goBtn").onclick = () => Session.start();
$("goalEdit").onclick = () => Onboard.open(me(), { only: "goal" });
$("cuMute").onclick = () => { $("cuMute").textContent = Cu.toggleMute() ? "🔇" : "🔊"; };
