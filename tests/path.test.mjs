// The learning path: goals, stations, today's session and what Cú Sensei says about it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Progress, Path, Quiz, KANA, Mnemo } from "./helpers.mjs";

const T0 = Date.UTC(2026, 11, 8, 2), DAY = 864e5;
const kid = (goal = "hira", min = 10) => { const p = Progress.newProfile("Bin", "🐰", T0); p.goal = goal; p.pace = { min, days: 5 }; return p; };
const writeWell = (p, ch, now = T0) => { Progress.record(p, { ch, mode: "trace", stars: 3, now }); Progress.record(p, { ch, mode: "free", stars: 3, now }); };

test("stations: hiragana has 10 rows, a review after every two rows and one at the end; dakuten sets only at the end", () => {
  const st = Path.stations("hira");
  const hira = st.filter(s => s.set === "hira");
  assert.equal(hira.filter(s => s.kind === "learn").length, 10);
  assert.equal(hira.filter(s => s.kind === "review").length, 5);
  assert.deepEqual(hira.slice(0, 3).map(s => s.id), ["hira:a", "hira:ka", "rv:hira:ka"]);
  assert.deepEqual(hira[2].chars, ["あ", "い", "う", "え", "お", "か", "き", "く", "け", "こ"]);
  assert.deepEqual(st.filter(s => s.set === "hiraD" && s.kind === "review").map(s => s.id), ["rv:hiraD:end"]);
  assert.equal(Path.stations("intro").length, 15);
  assert.equal(Path.stations("both").length, 42);
});

test("a new child starts at あ行 with two new letters at 10 minutes a day, then a quiz once three letters are met", () => {
  const p = kid();
  const s = Path.session(p, T0);
  assert.equal(s.station.id, "hira:a");
  assert.deepEqual(s.fresh, ["あ", "い"]);
  assert.deepEqual(s.warm, []);
  assert.equal(s.quiz, null, "nothing to quiz yet");
  assert.deepEqual(Path.session(kid("hira", 15), T0).fresh, ["あ", "い", "う"]);
  assert.deepEqual(Path.session(kid("hira", 5), T0).fresh, ["あ"]);
  writeWell(p, "あ"); writeWell(p, "い");
  const s2 = Path.session(p, T0 + 1000);
  assert.deepEqual(s2.fresh, ["う", "え"]);
  assert.ok(s2.quiz && s2.quiz.chars.includes("あ") && s2.quiz.chars.includes("う"));
  assert.ok(Quiz.make(p, "hira", s2.quiz.n, Math.random, s2.quiz.chars).every(q => s2.quiz.chars.includes(q.ch)));
});

test("letters started but not written well come back before new ones; a struggling child gets none while two letters wait", () => {
  const p = kid();
  Progress.record(p, { ch: "あ", mode: "trace", stars: 1, now: T0 });
  Progress.record(p, { ch: "い", mode: "free", stars: 1, now: T0 });
  const s = Path.session(p, T0);
  assert.deepEqual(s.practice, ["あ", "い"]);
  assert.deepEqual(s.fresh, ["う"]);
  const q = kid();
  for (const ch of ["あ", "い", "う", "え"]) Progress.record(q, { ch, mode: "free", stars: 1, now: T0 });
  assert.deepEqual(Path.session(q, T0).practice, ["あ", "い"]);
  assert.equal(Path.session(q, T0).fresh.length, 0, "struggling with two letters to redo: no new letter today");
});

test("a station is done when every letter is written alone with 2 stars; then the review station quizzes 8 questions, 6 to pass", () => {
  const p = kid();
  for (const ch of ["あ", "い", "う", "え", "お", "か", "き", "く", "け", "こ"]) writeWell(p, ch);
  const cur = Path.current(p);
  assert.equal(cur.id, "rv:hira:ka");
  const s = Path.session(p, T0);
  assert.deepEqual(s.letters, []); assert.equal(s.quiz.n, 8); assert.equal(s.quiz.review, true);
  assert.equal(Path.recordReview(p, cur.id, 5), false);
  assert.equal(Path.current(p).id, "rv:hira:ka");
  assert.equal(Path.recordReview(p, cur.id, 7), true);
  assert.equal(Path.current(p).id, "hira:sa");
  assert.equal(Path.state(p, Path.stations("hira")[0]), "done");
  assert.equal(Path.state(p, Path.stations("hira")[4]), "locked");
});

test("the 'Làm quen' goal counts a traced letter as done, so no writing alone is needed", () => {
  const p = kid("intro");
  Progress.record(p, { ch: "あ", mode: "trace", stars: 2, now: T0 });
  assert.equal(Path.charDone(p, "あ"), true);
  assert.equal(Path.charDone(p, "あ", "hira"), false);
});

test("letters due for review are the warm-up, and weeks to the goal follow the pace", () => {
  const p = kid();
  writeWell(p, "あ"); writeWell(p, "い");
  const s = Path.session(p, T0 + 2 * DAY);
  assert.deepEqual(s.warm, ["あ", "い"]);
  assert.deepEqual(s.letters.slice(0, 2), ["あ", "い"]);
  assert.equal(Path.weeks("intro", { min: 10, days: 5 }), 6);
  assert.ok(Path.weeks("hira", { min: 15, days: 5 }) < Path.weeks("hira", { min: 5, days: 5 }));
});

test("Cú Sensei picks up from the last session and says what today holds; the AI brief is short and has no name", () => {
  const p = kid();
  assert.match(Path.greet(p, T0), /Bin.*bắt đầu あ行.*あ và い/);
  writeWell(p, "あ"); writeWell(p, "い");
  Path.recordSession(p, { st: "hira:a", letters: ["あ", "い"], stars: [3, 3], now: T0 });
  assert.match(Path.greet(p, T0 + DAY), /Hôm qua con đã học あ và い.*học chữ mới う và え/);
  assert.match(Path.greet(p, T0 + 5 * DAY), /Lâu rồi/);
  const b = Path.brief(p, T0 + DAY);
  assert.equal(b.station, "あ行"); assert.deepEqual(b.today.newLetters, ["う", "え"]); assert.deepEqual(b.lastSession.letters, ["あ", "い"]);
  assert.ok(!JSON.stringify(b).includes("Bin"));
  assert.ok(JSON.stringify(b).length < 1500, "fits what the hub forwards to the AI");
});

test("placement marks the letters a child already knows, and the week counts days studied against the target", () => {
  const p = kid();
  const qs = Path.placementQuestions(() => 0);
  assert.equal(qs.length, 10); assert.equal(qs[0], "あ"); assert.equal(qs[1], "か");
  Path.applyPlacement(p, ["あ", "か"], T0);
  assert.equal(p.chars["あ"].placed, true); assert.equal(Progress.level(p, "あ"), "heard");
  Progress.addTime(p, 300, T0);
  const w = Path.week(p, T0);
  assert.equal(w.days.length, 7); assert.equal(w.done, 1); assert.equal(w.target, 5);
});

test("every station letter exists in the stroke data's letter list", () => {
  for (const st of Path.stations("both")) for (const ch of st.chars) assert.ok(KANA.get(ch), ch);
});

/* 0.4.0 */
const MON = new Date(2026, 11, 7, 9).getTime(); /* a Monday, local time */
test("every one of the 142 letters has a mnemonic; letters with ゛ ゜ get the rule from their base letter", () => {
  for (const k of KANA.LIST) assert.ok(Mnemo.of(k.ch).length > 10, k.ch);
  assert.equal(Mnemo.of("が"), "Là chữ か thêm hai chấm nhỏ: đọc nặng hơn, ka thành ga.");
  assert.match(Mnemo.of("ぴ"), /ひ thêm một vòng tròn nhỏ: hi thành pi/);
  assert.match(Mnemo.of("シ"), /Khác ツ/);
});
test("weekly check: due after 3 sessions this week with 4+ letters written; a very good result adds a new letter per session", () => {
  const p = kid();
  ["あ", "い", "う", "え"].forEach((ch, i) => writeWell(p, ch, MON + i * 3600e3));
  for (let i = 0; i < 2; i++) Path.recordSession(p, { st: "hira:a", letters: ["あ"], stars: [3], now: MON + i * 3600e3 });
  assert.equal(Path.session(p, MON + 5 * 3600e3).check, undefined, "not before 3 sessions");
  Path.recordSession(p, { st: "hira:a", letters: ["い"], stars: [3], now: MON + 4 * 3600e3 });
  const s = Path.session(p, MON + 5 * 3600e3);
  assert.equal(s.check, true); assert.equal(s.quiz.n, 8); assert.deepEqual(s.quiz.chars.sort(), ["あ", "い", "う", "え"].sort());
  assert.match(Path.greet(p, MON + 5 * 3600e3), /kiểm tra tuần/);
  assert.equal(Path.newPer(p), 2);
  assert.deepEqual(Path.recordCheck(p, 8, 8, MON + 5 * 3600e3), { boost: 1, change: 1 });
  assert.equal(Path.newPer(p), 3);
  assert.equal(Path.session(p, MON + 6 * 3600e3).check, undefined, "once a week");
  assert.equal(Path.weekGoal(p, MON + 6 * 3600e3).check.right, 8);
  assert.match(Path.notes(p).slice(-1)[0].text, /Kiểm tra tuần: đúng 8\/8.*thêm một chữ mới/);
  /* next week, a poor check takes the extra letter away again */
  const NEXT = MON + 7 * DAY;
  ["お", "か", "き", "く"].forEach((ch, i) => writeWell(p, ch, NEXT + i * 60e3));
  for (let i = 0; i < 3; i++) Path.recordSession(p, { st: "hira:ka", letters: ["か"], stars: [3], now: NEXT + i * 60e3 });
  assert.equal(Path.session(p, NEXT + 3600e3).check, true);
  assert.equal(Path.recordCheck(p, 4, 8, NEXT + 3600e3).change, -1);
  assert.equal(Path.newPer(p), 2);
});
test("Sổ tay của Cú: notes from rules, one per key, at most 20, and the AI gets the last ones", () => {
  const p = kid();
  writeWell(p, "あ", MON);
  for (let i = 0; i < 3; i++) Progress.record(p, { ch: "ぬ", mode: "free", stars: 1, mistakes: [{ stroke: 1, reason: "direction" }], now: MON + i });
  for (let i = 0; i < 2; i++) Progress.recordQuiz(p, { ch: "ツ", ok: false, picked: "シ", now: MON });
  Path.recordSession(p, { st: "hira:a", letters: ["あ", "ぬ"], stars: [3, 1], now: MON });
  const t = Path.notes(p).map(n => n.text).join(" | ");
  assert.match(t, /Viết chữ あ đúng 3 sao ngay lần đầu/);
  assert.match(t, /Chữ ぬ: nét 2 hay viết ngược chiều \(3 lần\)/);
  assert.match(t, /Hay nhầm ツ với シ/);
  Path.recordSession(p, { st: "hira:a", letters: ["あ", "ぬ"], stars: [3, 1], now: MON + 1 });
  assert.equal(Path.notes(p).length, 3, "no duplicates");
  for (let i = 0; i < 30; i++) Path.note(p, "x" + i, "ghi " + i, MON);
  assert.equal(Path.notes(p).length, 20);
  const b = Path.brief(p, MON);
  assert.deepEqual(b.notes, ["ghi 25", "ghi 26", "ghi 27", "ghi 28", "ghi 29"]);
  assert.ok(JSON.stringify(b).length < 1500, "the brief fits what the hub forwards: " + JSON.stringify(b).length);
});
test("Hỏi Cú: four questions, each with an answer from the data at once", () => {
  const p = kid();
  writeWell(p, "あ", MON);
  for (let i = 0; i < 2; i++) Progress.record(p, { ch: "い", mode: "free", stars: 1, now: MON + i });
  assert.deepEqual(Path.ASK.map(q => q.id), ["today", "weak", "trick", "good"]);
  assert.match(Path.answer(p, "today", MON), /Hôm nay con luyện/);
  assert.match(Path.answer(p, "weak", MON), /hay sai い/);
  assert.match(Path.answer(p, "trick", MON, Mnemo.of), /Mẹo nhớ chữ い: Hai cây kẹo que/);
  assert.match(Path.answer(p, "good", MON), /viết đẹp 1 chữ, như あ/);
});
test("the weekly note for parents: days, new letters, letters written well, and where to help", () => {
  const p = kid();
  writeWell(p, "あ", MON); writeWell(p, "い", MON + DAY);
  for (let i = 0; i < 2; i++) Progress.record(p, { ch: "う", mode: "free", stars: 1, sec: 60, now: MON + i * DAY });
  const n = Path.parentNote(p, MON + 2 * DAY);
  assert.match(n, /Tuần này bé học 2\/5 ngày, 2 phút/);
  assert.match(n, /làm quen 3 chữ mới \(mục tiêu 10\)/);
  assert.match(n, /3 sao\): あ và い/);
  assert.match(n, /giúp bé ở う/);
});
test("letters marked 'again' come first in the next session", () => {
  const p = kid();
  writeWell(p, "あ"); Progress.record(p, { ch: "い", mode: "free", stars: 1, now: T0 }); Progress.charRec(p, "い").again = true;
  assert.equal(Path.session(p, T0 + 3600e3).practice[0], "い");
});
