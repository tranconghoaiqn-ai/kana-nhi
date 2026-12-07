"use strict";
/* Everything is kept in this browser (localStorage). One record per family device: profiles + who is current. */
const KEY = "kana-nhi-v1";
let DATA = { v: 1, profiles: [], cur: null };
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.profiles)) DATA = d; } catch (e) {}
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(DATA)); } catch (e) { toast("Không lưu được tiến độ trên máy này."); } }
const me = () => DATA.profiles.find(p => p.id === DATA.cur) || null;
function exportBackup() {
  const blob = new Blob([JSON.stringify(DATA, null, 1)], { type: "application/json" });
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "kana-nhi-" + Progress.dayKey(Date.now()) + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importBackup(file) {
  const d = JSON.parse(await file.text());
  if (!d || !Array.isArray(d.profiles)) throw new Error("not a Kana Nhí backup");
  for (const p of d.profiles) { if (!p.id || !p.chars) continue; const i = DATA.profiles.findIndex(x => x.id === p.id); if (i >= 0) DATA.profiles[i] = p; else DATA.profiles.push(p); }
  if (!me()) DATA.cur = DATA.profiles[0] && DATA.profiles[0].id; save();
}
