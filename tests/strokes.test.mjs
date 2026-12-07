// Stroke data and the stroke checker, over all 46 hiragana.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KANA, STROKES, Stroke } from "./helpers.mjs";

/* standard stroke counts taught in Japanese schools */
const COUNT = { あ: 3, い: 2, う: 2, え: 2, お: 3, か: 3, き: 4, く: 1, け: 3, こ: 2, さ: 3, し: 1, す: 2, せ: 3, そ: 1, た: 4, ち: 2, つ: 1, て: 1, と: 2,
  な: 4, に: 3, ぬ: 2, ね: 2, の: 1, は: 3, ひ: 1, ふ: 4, へ: 1, ほ: 4, ま: 3, み: 2, む: 3, め: 2, も: 3, や: 3, ゆ: 2, よ: 2, ら: 2, り: 2, る: 1, れ: 2, ろ: 1, わ: 2, を: 3, ん: 1,
  ア: 2, イ: 2, ウ: 3, エ: 3, オ: 3, カ: 2, キ: 3, ク: 2, ケ: 3, コ: 2, サ: 3, シ: 3, ス: 2, セ: 2, ソ: 2, タ: 3, チ: 3, ツ: 3, テ: 3, ト: 2,
  ナ: 2, ニ: 2, ヌ: 2, ネ: 4, ノ: 1, ハ: 2, ヒ: 2, フ: 1, ヘ: 1, ホ: 4, マ: 2, ミ: 3, ム: 2, メ: 2, モ: 3, ヤ: 2, ユ: 2, ヨ: 3, ラ: 2, リ: 2, ル: 2, レ: 1, ロ: 3, ワ: 2, ヲ: 3, ン: 2 };
/* a letter with ゛ has its base letter's strokes plus 2, with ゜ plus 1 */
const DAKU = "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボ", HANDAKU = "ぱぴぷぺぽパピプペポ";
const base = ch => String.fromCharCode(ch.charCodeAt(0) - (HANDAKU.includes(ch) ? 2 : 1));
const count = ch => COUNT[ch] || COUNT[base(ch)] + (HANDAKU.includes(ch) ? 1 : 2);
let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 - 0.5; };

test("four sets: 46 hiragana, 25 with dakuten, 46 katakana, 25 with dakuten; each letter has romaji, a word, its meaning and a picture", () => {
  assert.deepEqual(KANA.SETS.map(s => [s.id, s.chars.length, s.rows.length]), [["hira", 46, 10], ["hiraD", 25, 5], ["kata", 46, 10], ["kataD", 25, 5]]);
  for (const k of KANA.LIST) assert.ok(k.ro && k.word && k.vi && k.icon, k.ch);
  assert.equal(new Set(KANA.LIST.map(k => k.ch)).size, 142);
  for (const g of KANA.LOOKALIKE) for (const ch of g) assert.ok(KANA.get(ch), "look-alike " + ch + " is not a letter");
});
test("every letter of every set has stroke data with the standard number of strokes, 24 points each, inside the 109 box", () => {
  for (const k of KANA.LIST) {
    const s = STROKES[k.ch]; assert.ok(s, "no data for " + k.ch);
    assert.equal(s.d.length, count(k.ch), k.ch + " stroke count");
    for (const p of s.pts) { assert.equal(p.length, 24); for (const [x, y] of p) assert.ok(x >= 0 && x <= 109 && y >= 0 && y <= 109); }
  }
});
test("a careful stroke passes, a wobbly one passes, the same stroke backwards is caught as wrong direction", () => {
  for (const k of KANA.LIST) STROKES[k.ch].pts.forEach((m, i) => {
    assert.ok(Stroke.judge(m, m).ok, k.ch + i);
    const ph = rnd() * 6, wob = m.map(([x, y], j) => [x + 2.5 * Math.sin(j / 3 + ph) + 2, y + 2.5 * Math.cos(j / 4 + ph) + 1.5]); // a hand drifts and sways, smoothly
    assert.ok(Stroke.judge(wob, m).ok, k.ch + i + " wobbly: " + Stroke.judge(wob, m).reason);
    if (Stroke.length(m) >= 14) assert.equal(Stroke.judge(m.slice().reverse(), m).reason, "direction", k.ch + i + " backwards");
  });
});
test("writing a later stroke first is always caught as wrong order, also the two small ticks of ゛", () => {
  for (const k of KANA.LIST) {
    const p = STROKES[k.ch].pts;
    p.forEach((m, i) => { for (let j = i + 1; j < p.length; j++) assert.equal(Stroke.match(p[j], p, i).reason, "order", k.ch + ": stroke " + (j + 1) + " written as " + (i + 1)); });
  }
});
test("long strokes of a letter never pass for one another", () => {
  for (const k of KANA.LIST) {
    const p = STROKES[k.ch].pts;
    p.forEach((m, i) => p.forEach((o, j) => { if (i !== j && Stroke.length(m) >= 14 && Stroke.length(o) >= 14) assert.equal(Stroke.judge(o, m).ok, false, k.ch + " stroke " + (j + 1) + " accepted as " + (i + 1)); }));
  }
});
test("a small tick or dot passes with a tap or a short dash in the right place, and fails far away", () => {
  const m = STROKES["が"].pts[3], c = m[12];
  assert.ok(Stroke.judge([c], m).ok);
  assert.ok(Stroke.judge([[c[0] - 2, c[1] - 2], [c[0] + 2, c[1] + 2]], m).ok);
  assert.equal(Stroke.judge([[c[0] - 30, c[1] + 20]], m).ok, false);
});
test("starting far away, a tiny dash and a scribble are refused with the right reason", () => {
  const m = STROKES["く"].pts[0];
  assert.equal(Stroke.judge(m.map(([x, y]) => [x + 30, y]), m).reason, "start");
  assert.equal(Stroke.judge([m[0], [m[0][0] + 2, m[0][1] + 1]], m).reason, "short");
  const zig = []; for (let i = 0; i < 40; i++) zig.push([m[0][0] + (i % 2) * 30, m[0][1] + i * 1.5]);
  assert.equal(Stroke.judge(zig, m).ok, false);
});
test("stars: no mistake 3, a few 2, many 1", () => {
  assert.equal(Stroke.stars(0, 3), 3); assert.equal(Stroke.stars(2, 3), 2); assert.equal(Stroke.stars(5, 3), 1); assert.equal(Stroke.stars(1, 1), 2);
});
