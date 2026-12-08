// The learner's profile and Cú Sensei, the assistant that reads it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Progress, Coach, KANA, Quiz } from "./helpers.mjs";

const T0 = Date.UTC(2026, 11, 6, 2), DAY = 864e5;
const fresh = () => Progress.newProfile("Bin", "🐰", T0);

test("a new learner starts with あ, and the plan is the first five letters", () => {
  const p = fresh();
  assert.deepEqual(Coach.plan(p, T0).map(x => x.ch), ["あ", "い", "う", "え", "お"]);
  assert.match(Coach.message(p, T0), /Bin/);
});
test("levels move from new to learning, known and mastered as the child writes alone", () => {
  const p = fresh();
  assert.equal(Progress.level(p, "あ"), "new");
  Progress.record(p, { ch: "あ", mode: "trace", stars: 3, now: T0 });
  assert.equal(Progress.level(p, "あ"), "learning");
  Progress.record(p, { ch: "あ", mode: "free", stars: 2, now: T0 });
  assert.equal(Progress.level(p, "あ"), "known");
  Progress.record(p, { ch: "あ", mode: "free", stars: 3, now: T0 + DAY });
  Progress.record(p, { ch: "あ", mode: "free", stars: 3, now: T0 + 3 * DAY });
  assert.equal(Progress.level(p, "あ"), "mastered");
});
test("FSRS: a first write comes back the next day, good writes space out, a bad write shrinks the stability", () => {
  const p = fresh();
  Progress.record(p, { ch: "い", mode: "free", stars: 3, now: T0 });
  assert.deepEqual(Progress.due(p, T0 + DAY / 2), []);
  assert.deepEqual(Progress.due(p, T0 + DAY + 1), ["い"]);
  const s1 = p.chars["い"].fs.s;
  Progress.record(p, { ch: "い", mode: "free", stars: 3, now: T0 + DAY });
  const c = p.chars["い"], gap = (c.due - (T0 + DAY)) / DAY;
  assert.ok(c.fs.s > s1 && gap >= 3 && gap <= 30, "good write spaces out: " + gap);
  assert.ok(Progress.memory(p, "い", T0 + DAY) > 0.99);
  const before = c.fs.s;
  Progress.record(p, { ch: "い", mode: "free", stars: 1, now: T0 + 5 * DAY });
  assert.ok(c.fs.s < before, "a bad write lowers stability");
  assert.equal((c.due - (T0 + 5 * DAY)) / DAY, Math.max(1, Math.round(c.fs.s)));
});
test("a profile from 0.3 with Leitner boxes keeps its reviews", () => {
  const p = fresh(); const c = Progress.charRec(p, "う");
  Object.assign(c, { tries: 2, freeBest: 3, freeWins: 2, box: 3, due: T0, last: T0 - 4 * DAY });
  assert.deepEqual(Progress.due(p, T0 + 1), ["う"]);
  assert.equal(Progress.level(p, "う"), "mastered");
  Progress.record(p, { ch: "う", mode: "free", stars: 3, now: T0 });
  assert.ok(c.fs.s > 4);
});
test("the assistant puts due letters first, then the letter written wrong, and names the stroke and the mistake", () => {
  const p = fresh();
  Progress.record(p, { ch: "あ", mode: "free", stars: 3, now: T0 });
  for (let i = 0; i < 3; i++) Progress.record(p, { ch: "ぬ", mode: "free", stars: 1, mistakes: [{ stroke: 1, reason: "direction" }, { stroke: 1, reason: "direction" }], now: T0 + i });
  const plan = Coach.plan(p, T0 + 2 * DAY);
  assert.equal(plan[0].ch, "あ"); assert.equal(plan[0].kind, "review");
  const weak = plan.find(x => x.ch === "ぬ"); assert.ok(weak, "ぬ should be in the plan");
  assert.match(weak.why, /nét 2 hay viết ngược chiều/);
  assert.ok(Coach.tips(p).some(t => /ぬ: nét 2/.test(t)));
});
test("after a run of low scores the assistant adds only one new letter", () => {
  const p = fresh();
  for (const ch of ["あ", "い", "う", "え", "お", "か"]) Progress.record(p, { ch, mode: "free", stars: 1, now: T0 });
  const fresh2 = Coach.plan(p, T0).filter(x => x.kind === "new");
  assert.equal(fresh2.length, 1); assert.equal(fresh2[0].ch, "き");
});
test("look-alike letters both being learnt bring a comparison tip", () => {
  const p = fresh();
  Progress.record(p, { ch: "ぬ", mode: "trace", stars: 3, now: T0 }); Progress.record(p, { ch: "め", mode: "trace", stars: 3, now: T0 });
  assert.ok(Coach.tips(p).some(t => /ぬ và め/.test(t)));
});
test("streak counts consecutive days, today or ending yesterday", () => {
  const p = fresh();
  for (const d of [0, 1, 2]) Progress.addTime(p, 120, T0 + d * DAY);
  assert.equal(Progress.streak(p, T0 + 2 * DAY), 3);
  assert.equal(Progress.streak(p, T0 + 3 * DAY), 3);
  assert.equal(Progress.streak(p, T0 + 5 * DAY), 0);
});
test("the AI context holds this learner's levels, mistakes and plan, and nothing about other learners", () => {
  const p = fresh(); Progress.record(p, { ch: "あ", mode: "free", stars: 2, mistakes: [{ stroke: 2, reason: "shape" }], now: T0 });
  const c = Coach.context(p, T0);
  assert.equal(c.learner.name, "Bin"); assert.deepEqual(Object.keys(c.levels), ["あ"], "letters never touched are left out");
  assert.equal(c.sets.length, 4); assert.equal(c.focus, "Hiragana");
  assert.equal(c.levels["あ"], "known"); assert.equal(c.recent.length, 1); assert.ok(Array.isArray(c.plan) && c.plan.length);
  assert.ok(!JSON.stringify(c).includes(p.id), "no profile id");
});

test("the set to learn follows the child's choice; when a set is fully practised the assistant moves on to the next", () => {
  const p = fresh();
  p.focus = "kata";
  assert.deepEqual(Coach.plan(p, T0).map(x => x.ch), ["ア", "イ", "ウ", "エ", "オ"]);
  delete p.focus;
  for (const k of KANA.set("hira").chars) Progress.record(p, { ch: k.ch, mode: "free", stars: 3, now: T0 });
  assert.equal(Coach.focus(p), "hiraD");
  p.focus = "hira";
  assert.equal(Coach.nextSet(p, "hira"), "hiraD");
  assert.match(Coach.message(p, T0 + 1), /thử sang Hiragana có dấu/);
  assert.ok(Coach.plan(p, T0 + 1).some(x => x.ch === "が"), "new letters come from the next set");
});
test("a quiz round: 8 questions over letters already met, every answer among 4 options, look-alikes as traps", () => {
  const p = fresh(); let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const ch of ["シ", "ツ", "ソ", "ン", "ア", "イ"]) Progress.markSeen(p, ch, T0);
  const qs = Quiz.make(p, "kata", 8, rnd);
  assert.equal(qs.length, 8);
  for (const q of qs) {
    assert.ok(["シ", "ツ", "ソ", "ン", "ア", "イ"].includes(q.ch));
    assert.ok(q.options.includes(q.answer)); assert.equal(new Set(q.options).size, q.options.length);
    if (q.kind !== "twin") assert.equal(q.options.length, 4);
    if (q.kind === "listen" && q.ch === "シ") assert.ok(q.options.includes("ツ"), "シ should be asked next to ツ");
  }
  assert.ok(qs.some(q => q.kind === "read") && qs.some(q => q.kind === "listen"));
  assert.ok(qs.some(q => q.kind === "twin"));
});
test("a first quiz on an untouched set uses its first letters", () => {
  assert.deepEqual(Quiz.pool(fresh(), "hiraD"), ["が", "ぎ", "ぐ", "げ", "ご", "ざ"]);
});
test("quiz mix-ups reach the assistant: シ picked for ツ twice becomes a tip and puts ツ in the plan", () => {
  const p = fresh();
  for (let i = 0; i < 2; i++) Progress.recordQuiz(p, { ch: "ツ", ok: false, picked: "シ", kind: "listen", now: T0 + i });
  Progress.recordQuiz(p, { ch: "ツ", ok: true, kind: "read", now: T0 + 3 });
  assert.ok(Coach.tips(p).some(t => /nhầm ツ với シ/.test(t)));
  const it = Coach.plan(p, T0 + 10).find(x => x.ch === "ツ");
  assert.ok(it && it.kind === "weak" && /nhầm với シ/.test(it.why));
  assert.deepEqual(Coach.report(p, T0 + 10).quiz, { answered: 3, correct: 1 });
});
