"use strict";
/* Who is learning, and the home screen: the four sets of letters (hiragana, katakana, each with dakuten), by row. */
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

function openHome() {
  const p = me(); if (!p) return openWho();
  $("meAv").textContent = p.av; $("meName").textContent = p.name;
  const stars = Object.values(p.chars).reduce((s, c) => s + (c.freeBest || 0), 0);
  $("meStars").textContent = "⭐ " + stars; $("meStreak").textContent = "🔥 " + Progress.streak(p);
  Assistant.render(); renderTabs(); renderGrid();
  show("home");
}
const curSet = () => KANA.set(Coach.focus(me()));
function renderTabs() {
  const sb = $("setTabs"); sb.textContent = "";
  for (const st of KANA.SETS) {
    const c = Progress.counts(me(), st.chars.map(k => k.ch));
    const b = el("button", "set-tab" + (st.id === curSet().id ? " on" : "")); b.dataset.set = st.id;
    b.append(el("span", "st-mark", st.mark), el("span", "st-name", st.name), el("span", "st-n", (c.known + c.mastered) + "/" + st.chars.length));
    b.onclick = () => { me().focus = st.id; rowFilter = "all"; save(); Assistant.render(); renderTabs(); renderGrid(); };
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
