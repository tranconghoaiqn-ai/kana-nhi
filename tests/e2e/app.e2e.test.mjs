// Uses the real app in headless Chrome or Edge: adds a learner, watches, traces and writes あ with pen strokes sent as
// real pointer events, makes mistakes on purpose, then checks the profile, the assistant, the report, the host bridge,
// the offline cache, and the phone and tablet layouts. Screenshots go to tests/e2e/out/.
// Skipped when no browser is found (set CHROME_PATH to point at one).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const skip = !findBrowser() && "no Chrome/Edge found";
let srv, br, page, url;
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 8000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await page.eval(expr)) return true; await sleep(80); }
  throw new Error("timed out waiting for: " + expr);
}
async function snap(name) { await sleep(450); /* let enter animations settle */ mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
/* screen positions of a model stroke (optionally reversed or moved), from the pad's own transform */
async function screenPts(i, { reverse = false, dx = 0 } = {}) {
  return page.eval(`(() => { const s = Learn.pad.svg, m = s.getScreenCTM(); let p = STROKES[Learn.ch].pts[${i}].slice(); if (${reverse}) p.reverse();
    return p.map(([x, y]) => { const q = s.createSVGPoint(); q.x = x + ${dx}; q.y = y; const r = q.matrixTransform(m); return [r.x, r.y]; }); })()`);
}
/* one stroke with the pen, as Chrome would receive it from an S Pen */
async function draw(pts, pointerType = "pen") {
  const ev = (type, [x, y]) => page.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType, force: 0.5 });
  await ev("mousePressed", pts[0]);
  for (const p of pts.slice(1)) await ev("mouseMoved", p);
  await ev("mouseReleased", pts[pts.length - 1]);
  await sleep(60);
}
async function writeAll(n) { for (let i = 0; i < n; i++) await draw(await screenPts(i)); }

before(async () => {
  if (skip) return;
  srv = await serve(0); url = "http://localhost:" + srv.address().port + "/";
  br = await launch(); page = br.page;
  page.on(m => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map(a => a.value || a.description).join(" "));
  });
  await page.size(1280, 800);
  await page.goto(url);
  await until("typeof Learn !== 'undefined' && document.readyState === 'complete'");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("first visit asks who is learning; a new child meets Cú Sensei, picks age, goal and pace, and the first session opens on あ", { skip }, async () => {
  assert.equal(await page.eval("on('who')"), true);
  await snap("1-who");
  await page.eval(`$("nameInput").value = "Bin"; $("addForm").requestSubmit(); 1`);
  await until("on('onboard') && Onboard.step === 'hello'");
  assert.match(await page.eval("$('obSay').textContent"), /Chào Bin.*Cú Sensei/);
  await snap("1b-onboard-hello");
  const tap = sel => page.eval(`(document.querySelector(${JSON.stringify(sel)}) || null).click(), 1`);
  await tap("#obBody .ob-choice"); await until("Onboard.step === 'age'");
  await page.eval(`[...document.querySelectorAll('#obBody .ob-choice')][1].click(); 1`);
  await until("Onboard.step === 'goal'");
  assert.equal(await page.eval("document.querySelector('#obBody .ob-choice.rec').dataset.goal"), "hira", "6–7 years: Cú suggests hiragana");
  await snap("1c-onboard-goal");
  await tap('#obBody [data-goal="hira"]'); await until("Onboard.step === 'known'");
  await page.eval(`document.querySelector('#obBody .ob-choice').click(); 1`);
  await until("Onboard.step === 'pace'");
  await page.eval(`[...document.querySelectorAll('#obBody .ob-choice')].at(-1).click(); 1`);
  await until("Onboard.step === 'promise'");
  assert.match(await page.eval("$('obSay').textContent"), /10 phút mỗi ngày, 5 ngày một tuần, khoảng \d+ tuần/);
  await snap("1d-onboard-promise");
  await tap("#obStart");
  await until("on('learn') && Learn.ch === 'あ' && Learn.step === 'watch'");
  assert.deepEqual(await page.eval("({ goal: me().goal, age: me().age, pace: me().pace, on: me().onboarded })"), { goal: "hira", age: 6, pace: { min: 10, days: 5 }, on: true });
  assert.match(await page.eval("$('cuText').textContent"), /Chữ mới! Chữ あ đọc là a/);
  assert.match(await page.eval("$('planStep').textContent"), /Buổi học · chữ 1\/2/);
  assert.deepEqual(errors, []);
});

test("Cú's lines mix the Vietnamese and Japanese voices", { skip }, async () => {
  assert.deepEqual(await page.eval("Cu.parts('Chữ あ đọc là a, như trong あめ.').map(x => x.lang)"), ["vi", "ja", "vi", "ja", "vi"]);
});

test("the session opens あ on 'watch': the strokes animate, then tracing starts", { skip }, async () => {
  await sleep(700); await snap("3-watch");
  await page.eval(`$("stepGo").click(); 1`);
  await until("Learn.step === 'trace'");
  assert.equal(await page.eval("document.querySelectorAll('#pad .hint .dot').length"), 1, "numbered start dot");
});

test("tracing with the pen: a backwards stroke and a wrong-order stroke are refused, the right ones pass", { skip }, async () => {
  await draw(await screenPts(0, { reverse: true }));
  assert.match(await page.eval("$('feedback').textContent"), /Ngược chiều/);
  await draw(await screenPts(1));
  assert.match(await page.eval("$('feedback').textContent"), /Viết nét số 1 trước/);
  await snap("4-trace-mistake");
  await writeAll(3);
  await until("!$('done').hidden");
  assert.equal(await page.eval("$('doneStars').textContent"), "★★☆", "two mistakes on three strokes = 2 stars");
  await snap("5-trace-done");
  const c = await page.eval("me().chars['あ']");
  assert.equal(c.err.direction, 1); assert.equal(c.err.order, 1); assert.equal(c.tries, 1);
});

test("writing alone with no mistake gives 3 stars and makes あ 'known' and due for review tomorrow", { skip }, async () => {
  await page.eval(`$("doneNext").click(); 1`);
  await until("Learn.step === 'free'");
  assert.equal(await page.eval("getComputedStyle(document.querySelector('#pad .model')).opacity"), "0", "no model when writing alone");
  await writeAll(3);
  await until("!$('done').hidden");
  assert.equal(await page.eval("$('doneStars').textContent"), "★★★");
  await snap("6-free-done");
  assert.equal(await page.eval("Progress.level(me(), 'あ')"), "known");
  assert.equal(await page.eval("Math.round((me().chars['あ'].due - Date.now()) / 864e5)"), 1);
  await page.eval(`$("doneNext").click(); 1`);
  await until("Learn.ch === 'い'");
});

test("writing alone: two misses on a stroke bring the hint back", { skip }, async () => {
  await page.eval(`Learn.open("free"); 1`);
  assert.equal(await page.eval("document.querySelectorAll('#pad .hint .dot').length"), 0);
  await draw(await screenPts(0, { dx: 35 })); await draw(await screenPts(0, { dx: 35 }));
  assert.equal(await page.eval("document.querySelectorAll('#pad .hint .dot').length"), 1);
  assert.equal(await page.eval("document.querySelectorAll('#pad .hint .ghost').length"), 1);
  await snap("7-free-hint");
});

test("hint level 3: Cú writes the stroke; a 4th wrong stroke in a row brings a breathing break", { skip }, async () => {
  await draw(await screenPts(0, { dx: 35 }));
  assert.equal(await page.eval("Learn.pad.state.fails"), 3);
  assert.match(await page.eval("$('cuText').textContent"), /Cú viết mẫu nét số 1/);
  await until("document.querySelectorAll('#pad .anim .solo').length === 1", 2000);
  await snap("24-hint-solo");
  await draw(await screenPts(0, { dx: 35 }));
  await until("!$('calm').hidden");
  assert.equal(await page.eval("$('calmGo').disabled"), true, "the break lasts a few seconds");
  await snap("25-calm");
  await until("!$('calmGo').disabled", 6000);
  await page.eval(`$("calmGo").click(); 1`);
  assert.equal(await page.eval("$('calm').hidden"), true);
  assert.ok(await page.eval("Path.notes(me()).some(n => n.k.startsWith('calm:'))"), "Cú writes it in the notebook");
});

test("in a session, 1★ twice sends a letter back to tracing and to the next session; 2★ writes once more", { skip }, async () => {
  await page.eval(`(() => { window.__was = DATA.cur; const t = Progress.newProfile("Tạm", "🐸"); Object.assign(t, { onboarded: true, goal: "hira", age: 8 });
    DATA.profiles.push(t); DATA.cur = t.id; window.__fin = 0; Learn.start(["き", "く"], 0, false, { session: true, onFinish: () => { window.__fin = 1; } }); Learn.open("free"); return 1; })()`);
  const sim = (i, dx = 0) => page.eval(`(() => { Learn.pad.simulate(STROKES[Learn.ch].pts[${i}].map(([x, y]) => [x + ${dx}, y])); return 1; })()`);
  const writeWith = async misses => {
    for (let m = 0; m < misses; m++) { await sim(await page.eval("Learn.pad.state.idx"), 35); if (m === 1) await sim(await page.eval("Learn.pad.state.idx")); }
    while (await page.eval("Learn.pad.state.idx < STROKES[Learn.ch].d.length")) await sim(await page.eval("Learn.pad.state.idx"));
    await until("!$('done').hidden");
  };
  await writeWith(3);
  assert.equal(await page.eval("$('doneStars').textContent"), "★☆☆");
  assert.match(await page.eval("$('doneNext').textContent"), /Viết lại/);
  await page.eval(`$("doneNext").click(); 1`); await until("Learn.step === 'free' && $('done').hidden");
  await writeWith(3);
  assert.match(await page.eval("$('doneNext').textContent"), /Tô lại/);
  assert.equal(await page.eval("me().chars['き'].again"), true);
  await page.eval(`$("doneNext").click(); 1`); await until("Learn.step === 'trace' && $('done').hidden");
  await writeWith(0);
  assert.match(await page.eval("$('doneMsg').textContent"), /Buổi sau/);
  await page.eval(`$("doneNext").click(); 1`); await until("Learn.ch === 'く'");
  await page.eval(`Learn.open("free"); 1`);
  await writeWith(1);
  assert.equal(await page.eval("$('doneStars').textContent"), "★★☆");
  assert.match(await page.eval("$('doneNext').textContent"), /Viết thêm lần nữa/);
  await page.eval(`$("doneNext").click(); 1`); await until("Learn.step === 'free' && $('done').hidden");
  await writeWith(0);
  await page.eval(`$("doneNext").click(); 1`);
  await until("window.__fin === 1");
  assert.ok(await page.eval("Path.session(me()).practice.includes('き')"), "き comes first next time");
  await page.eval(`(() => { DATA.profiles = DATA.profiles.filter(x => x.id !== DATA.cur); DATA.cur = window.__was; save(); Learn.start(["あ"], 0); return 1; })()`);
});

test("a child under 6: no romaji, kinder stroke check, no 'how is it read' questions, and a mnemonic for a new letter", { skip }, async () => {
  await page.eval(`(() => { me().age = 4; Learn.start(["ぬ"], 0, false, { session: true, fresh: ["ぬ"] }); return 1; })()`);
  assert.equal(await page.eval("$('romaji').hidden"), true);
  assert.equal(await page.eval("Learn.pad.state.ease"), 1.2);
  assert.match(await page.eval("$('cuText').textContent"), /Mẹo nhớ: Sợi mì cuộn tròn/);
  assert.equal(await page.eval("$('mnemo').hidden"), false);
  await snap("26-mnemo");
  await page.eval(`QuizScreen.start("hira"); 1`);
  assert.equal(await page.eval("Quiz.make(me(), 'hira', 8, Math.random, null, { noRead: true }).some(q => q.kind === 'read')"), false);
  await page.eval(`(() => { me().age = 8; save(); Learn.start(["あ"], 0); return 1; })()`);
});

test("a finger touch is ignored right after the pen (palm on the screen)", { skip }, async () => {
  await page.eval(`Learn.open("trace"); 1`);
  const before = await page.eval("Learn.pad.state.idx");
  await draw((await screenPts(0)).slice(0, 3), "pen");
  await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 300, y: 300 }] });
  await page.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 340, y: 320 }] });
  await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(80);
  assert.equal(await page.eval("Learn.pad.state.mistakes.length"), 1, "only the short pen dash counts, not the palm");
  assert.equal(await page.eval("Learn.pad.state.idx"), before);
});

test("the report shows progress and the assistant's notes; the host bridge returns the same context", { skip }, async () => {
  await page.eval(`$("backBtn").click(); $("reportBtn").click(); 1`);
  await until("on('report')");
  assert.match(await page.eval("$('repCards').textContent"), /1\/142/);
  assert.match(await page.eval("$('repMap').textContent"), /Hiragana · 1\/46/);
  assert.match(await page.eval("$('repWeak').textContent"), /あ/);
  const ctx = JSON.parse(await page.eval("$('ctxView').textContent"));
  assert.equal(ctx.levels["あ"], "known"); assert.equal(ctx.learner.name, "Bin");
  assert.deepEqual(await page.eval("Bridge.answer('context')"), ctx);
  await snap("8-report");
  await page.eval(`$("reportBack").click(); 1`);
  await until("on('home')");
  assert.match(await page.eval("document.querySelector('#pathBox [data-st=\"hira:a\"]').textContent"), /1\/5/);
  assert.equal(await page.eval("document.querySelector('#pathBox [data-st=\"hira:a\"]').classList.contains('current')"), true);
  assert.equal(await page.eval("document.querySelector('#pathBox [data-st=\"hira:ka\"]').classList.contains('locked')"), true);
  await snap("2-home");
});

test("offline: the service worker caches every file and the app reloads without a network", { skip }, async () => {
  await until("navigator.serviceWorker.controller !== null || (location.reload(), false)", 15000).catch(() => {});
  await page.goto(url); await until("typeof Learn !== 'undefined'");
  await until("!!navigator.serviceWorker.controller", 15000);
  await page.send("Network.enable");
  await page.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await page.goto(url); await until("typeof Learn !== 'undefined' && on('home')");
  assert.equal(await page.eval("me().name"), "Bin");
  await page.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
});

test("the letter board: 46 hiragana, then the katakana tab shows 46 katakana, and ツ is written stroke by stroke with the pen", { skip }, async () => {
  await page.eval(`openHome(); $("charsBtn").click(); 1`);
  await until("on('chars')");
  assert.equal(await page.eval("document.querySelectorAll('#grid .card').length"), 46);
  assert.equal(await page.eval("document.querySelector('#grid .card[data-ch=\"あ\"]').classList.contains('lv-known')"), true);
  await page.eval(`document.querySelector('#setTabs [data-set="kata"]').click(); 1`);
  assert.equal(await page.eval("document.querySelectorAll('#grid .card').length"), 46);
  assert.equal(await page.eval("document.querySelector('#grid .card').dataset.ch"), "ア");
  assert.equal(await page.eval("me().focus"), "kata");
  await snap("11-katakana-board");
  await page.eval(`document.querySelector('#grid .card[data-ch="ツ"]').click(); 1`);
  await until("on('learn') && Learn.ch === 'ツ'");
  await page.eval(`Learn.open("free"); 1`);
  /* the long stroke first is a wrong-order mistake */
  await draw(await screenPts(2));
  assert.match(await page.eval("$('feedback').textContent"), /Viết nét số 1 trước/);
  await writeAll(3);
  await until("!$('done').hidden");
  assert.equal(await page.eval("$('doneStars').textContent"), "★★☆");
});

test("が with dakuten: the two small ticks can be tapped, in order", { skip }, async () => {
  await page.eval(`Learn.start(["が"], 0, true); Learn.open("trace"); 1`);
  await until("Learn.ch === 'が'");
  for (let i = 0; i < 3; i++) await draw(await screenPts(i));
  const tap = async i => { const p = await screenPts(i); await draw([p[12]]); };
  await tap(4);
  assert.match(await page.eval("$('feedback').textContent"), /Viết nét số 4 trước/);
  await tap(3); await tap(4);
  await until("!$('done').hidden");
  assert.equal(await page.eval("Learn.last.mistakes.length"), 1);
  await snap("12-dakuten");
});

test("quiz: 8 questions, every answer goes into the profile; a host app can start a quiz", { skip }, async () => {
  await page.eval(`openHome(); $("quizGo").click(); 1`);
  await until("on('quiz') && QuizScreen.q");
  assert.equal(await page.eval("document.querySelectorAll('#quizOpts .qopt').length >= 2"), true);
  await snap("13-quiz");
  for (let n = 0; n < 8; n++) {
    await until("on('quiz') && QuizScreen.index === " + n);
    /* answer wrong on the first two questions, right on the rest */
    await page.eval(`(() => { const q = QuizScreen.q, opts = [...document.querySelectorAll('#quizOpts .qopt')];
      const b = ${n} < 2 ? opts.find(o => o.dataset.v !== q.answer) : opts.find(o => o.dataset.v === q.answer); b.click(); return 1; })()`);
    await sleep(n < 2 ? 1900 : 1000);
  }
  await until("!$('quizDone').hidden");
  assert.match(await page.eval("$('quizMsg').textContent"), /6\/8/);
  assert.equal(await page.eval("$('quizStars').textContent"), "★★☆");
  await snap("14-quiz-done");
  const r = await page.eval("Coach.report(me()).quiz");
  assert.equal(r.answered, 8); assert.equal(r.correct, 6);
  assert.deepEqual(await page.eval("Bridge.answer('quiz', { set: 'hira' })"), { quiz: "hira" });
  await until("on('quiz') && KANA.get(QuizScreen.q.ch).set === 'hira'");
  await page.eval(`openHome(); 1`);
});

test("a whole session: two letters, the summary, Cú picks up next time, and the next session ends with a quiz", { skip }, async () => {
  await page.size(1280, 800, false);
  await page.eval(`(() => { const p = Progress.newProfile("Na", "🐼"); Object.assign(p, { onboarded: true, goal: "hira", age: 8, pace: { min: 10, days: 5 } });
    DATA.profiles.push(p); DATA.cur = p.id; save(); openHome(); return 1; })()`);
  await until("on('home')");
  assert.match(await page.eval("$('coachMsg').textContent"), /Na.*bắt đầu あ行.*あ và い/);
  assert.match(await page.eval("$('goSub').textContent"), /Trạm あ行 · buổi 1/);
  const writeLetter = async () => { await page.eval(`Learn.open("free"); 1`); await writeAll(await page.eval("STROKES[Learn.ch].d.length")); await until("!$('done').hidden"); await page.eval(`$("doneNext").click(); 1`); };
  await page.eval(`$("goBtn").click(); 1`);
  await until("on('learn') && Learn.ch === 'あ'");
  await writeLetter(); await until("Learn.ch === 'い'"); await writeLetter();
  await until("on('summary')");
  assert.equal(await page.eval("document.querySelectorAll('#sumLetters .sum-ch').length"), 2);
  assert.match(await page.eval("$('sumSay').textContent"), /Lần sau mình học chữ mới う và え/);
  await snap("17-summary");
  await page.eval(`$("sumHome").click(); 1`);
  await until("on('home')");
  assert.match(await page.eval("$('coachMsg').textContent"), /Lúc nãy con đã học あ và い/);
  assert.match(await page.eval("$('goSub').textContent"), /buổi 2/);
  await page.eval(`$("goBtn").click(); 1`);
  await until("on('learn') && Learn.ch === 'う'");
  await writeLetter(); await until("Learn.ch === 'え'"); await writeLetter();
  await until("on('quiz') && QuizScreen.q");
  assert.match(await page.eval("$('quizStep').textContent"), /câu 1\/6/);
  for (let n = 0; n < 6; n++) {
    await until("on('quiz') && QuizScreen.index === " + n);
    assert.ok(await page.eval("['あ','い','う','え'].includes(QuizScreen.q.ch)"));
    await page.eval(`(() => { const q = QuizScreen.q; [...document.querySelectorAll('#quizOpts .qopt')].find(o => o.dataset.v === q.answer).click(); return 1; })()`);
    await sleep(950);
  }
  await until("on('summary')");
  assert.match(await page.eval("$('sumLetters').textContent"), /đúng 6\/6/);
  assert.equal(await page.eval("me().path.log.length"), 2);
  await snap("18-summary-quiz");
});

test("a review station is a quiz of 8: 7 right passes it, the badge shows and the path moves on", { skip }, async () => {
  await page.eval(`(() => { const p = me(); for (const ch of ["お","か","き","く","け","こ"]) { Progress.record(p, { ch, mode: "trace", stars: 3 }); Progress.record(p, { ch, mode: "free", stars: 3 }); } save(); openHome(); return 1; })()`);
  await until("on('home')");
  assert.match(await page.eval("$('goSub').textContent"), /Trạm ôn/);
  await snap("19-home-review");
  await page.eval(`$("goBtn").click(); 1`);
  await until("on('quiz') && QuizScreen.q");
  for (let n = 0; n < 8; n++) {
    await until("on('quiz') && QuizScreen.index === " + n);
    await page.eval(`(() => { const q = QuizScreen.q, opts = [...document.querySelectorAll('#quizOpts .qopt')];
      (${n} === 0 ? opts.find(o => o.dataset.v !== q.answer) : opts.find(o => o.dataset.v === q.answer)).click(); return 1; })()`);
    await sleep(n === 0 ? 1900 : 950);
  }
  await until("on('summary')");
  assert.match(await page.eval("$('sumBadge').textContent"), /Con đã qua Trạm ôn/);
  assert.equal(await page.eval("Path.current(me()).id"), "hira:sa");
  await page.eval(`$("sumHome").click(); 1`);
  await until("on('home')");
  assert.equal(await page.eval("document.querySelector('#pathBox [data-st=\"rv:hira:ka\"]').classList.contains('done')"), true);
  assert.equal(await page.eval("document.querySelector('#pathBox [data-st=\"hira:sa\"]').classList.contains('current')"), true);
});

test("weekly check: after 3 sessions in a week the next one is an 8-question check; a very good one adds a new letter per session", { skip }, async () => {
  await page.eval(`openHome(); 1`);
  await until("on('home')");
  assert.match(await page.eval("$('goSub').textContent"), /Kiểm tra tuần/);
  assert.match(await page.eval("$('coachMsg').textContent"), /kiểm tra tuần/);
  await page.eval(`$("goBtn").click(); 1`);
  await until("on('quiz') && QuizScreen.q");
  assert.match(await page.eval("$('quizStep').textContent"), /Kiểm tra tuần · câu 1\/8/);
  for (let n = 0; n < 8; n++) {
    await until("on('quiz') && QuizScreen.index === " + n);
    await page.eval(`(() => { const q = QuizScreen.q; [...document.querySelectorAll('#quizOpts .qopt')].find(o => o.dataset.v === q.answer).click(); return 1; })()`);
    await sleep(950);
  }
  await until("on('summary')");
  assert.match(await page.eval("$('sumLetters').textContent"), /Kiểm tra tuần: đúng 8\/8/);
  assert.match(await page.eval("$('sumSay').textContent"), /thêm một chữ mới/);
  assert.equal(await page.eval("Path.newPer(me())"), 3);
  assert.equal(await page.eval("$('sumBadge').hidden"), true);
  await snap("27-check-summary");
  await page.eval(`$("sumHome").click(); 1`);
  await until("on('home')");
  assert.match(await page.eval("$('weekGoal').textContent"), /kiểm tra tuần ✓ 8\/8/);
  assert.equal(await page.eval("Path.session(me()).fresh.length"), 3);
  await page.eval(`Report.open(); 1`);
  assert.match(await page.eval("$('repWeekNote').textContent"), /Tuần này bé học \d\/5 ngày.*Kiểm tra tuần: đúng 8\/8/);
  assert.ok(await page.eval("$('repNotes').querySelectorAll('li').length >= 2"));
  await snap("28-report-notes");
  await page.eval(`openHome(); 1`);
});

test("Cú never makes the child wait for the AI: the built-in answer shows at once, the AI's follows", { skip }, async () => {
  await page.eval(`(() => { AI.endpoint = "/fake-ai"; window.__realFetch = window.fetch;
    window.fetch = (u, o) => u === "/fake-ai" ? new Promise(r => setTimeout(() => { const q = JSON.parse(o.body); window.__aiCtx = q.context;
      r(new Response(JSON.stringify({ reply: q.question.startsWith("Chào") ? "AI chào Na!" : "AI: con luyện chữ さ nhé." }), { headers: { "content-type": "application/json" } })); }, 1500)) : window.__realFetch(u, o);
    openHome(); return 1; })()`);
  await until("on('home')");
  assert.doesNotMatch(await page.eval("$('coachMsg').textContent"), /AI chào/, "built-in greeting first");
  await until("$('coachMsg').textContent === 'AI chào Na!' && !$('coachAiTag').hidden", 5000);
  const ctx = await page.eval("window.__aiCtx");
  assert.equal(ctx.station, "さ行"); assert.ok(!JSON.stringify(ctx).includes("Na"), "no name to the AI");
  const t0 = Date.now();
  await page.eval(`$("coachAsk").click(); 1`);
  assert.equal(await page.eval("$('askChips').querySelectorAll('.chip').length"), 4, "four questions to tap");
  await page.eval(`$("askChips").querySelector('[data-q="today"]').click(); 1`);
  const first = await page.eval("$('coachAi').textContent");
  assert.ok(Date.now() - t0 < 500);
  assert.match(first, /Hôm nay con luyện さ/); assert.match(first, /đang nghĩ thêm/);
  await until("$('coachAi').textContent.includes('Cú nói thêm: AI: con luyện chữ さ nhé.')", 5000);
  assert.doesNotMatch(await page.eval("$('coachAi').textContent"), /đang nghĩ thêm/);
  await snap("20-home-ai");
  /* the end of a session: the summary shows at once, Cú's AI line follows */
  await page.eval(`(() => { window.__sc = Path.session(me()); return 1; })()`);
  await page.eval(`(() => { const f = window.fetch; window.fetch = (u, o) => u === "/fake-ai" && JSON.parse(o.body).context.asked === "session-end"
      ? new Promise(r => setTimeout(() => r(new Response(JSON.stringify({ reply: "Con viết さ đẹp lắm!" }), { headers: { "content-type": "application/json" } })), 800)) : f(u, o); return 1; })()`);
  await page.eval(`(() => { Path.recordSession(me(), { st: "hira:sa", letters: ["さ"], stars: [3] }); $("sumSay").textContent = "x"; show("summary"); return 1; })()`);
  await page.eval(`(() => { Session.closeAi(); return 1; })()`);
  assert.equal(await page.eval("$('sumAi').hidden"), true);
  await until("$('sumAi').textContent === 'Cú nói thêm: Con viết さ đẹp lắm!' && !$('sumAi').hidden", 4000);
  await page.eval(`openHome(); 1`);
  await page.eval(`(() => { AI.endpoint = ""; window.fetch = window.__realFetch; return 1; })()`);
});

test("layouts: phone portrait stacks letter and pad, Tab S9 Ultra landscape puts them side by side with a big pad", { skip }, async () => {
  await page.eval(`Learn.start(["ね"], 0); Learn.open("trace"); 1`);
  await page.size(390, 844, true); await sleep(300);
  const phone = await page.eval("(() => { const p = $('pad').getBoundingClientRect(); return { w: p.width, x: p.x }; })()");
  assert.ok(phone.w >= 330 && phone.x >= 0, "phone pad " + JSON.stringify(phone));
  await snap("9-phone");
  await page.size(1848, 1155, false); await sleep(300);
  const tab = await page.eval("(() => { const p = $('pad').getBoundingClientRect(), i = document.querySelector('.info').getBoundingClientRect(); return { w: p.width, side: p.x > i.right - 5, bottom: p.bottom }; })()");
  assert.ok(tab.w >= 900 && tab.side && tab.bottom <= 1155, "tablet pad " + JSON.stringify(tab));
  await snap("10-tablet");
  await page.eval(`QuizScreen.start("kata"); 1`); await sleep(300);
  await snap("15-quiz-tablet");
  await page.size(390, 844, true); await sleep(300);
  const qb = await page.eval("(() => { const r = [...document.querySelectorAll('#quizOpts .qopt')].map(b => b.getBoundingClientRect()); return Math.max(...r.map(x => x.bottom)); })()");
  assert.ok(qb <= 844, "quiz answers fit on a phone screen: " + qb);
  await snap("16-quiz-phone");
  assert.deepEqual(errors, []);
});
