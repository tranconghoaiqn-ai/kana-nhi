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
async function snap(name) { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }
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

test("first visit asks who is learning; adding a child opens the home screen with the assistant and 46 letters", { skip }, async () => {
  assert.equal(await page.eval("on('who')"), true);
  await snap("1-who");
  await page.eval(`$("nameInput").value = "Bin"; $("addForm").requestSubmit(); 1`);
  await until("on('home')");
  assert.equal(await page.eval("document.querySelectorAll('#grid .card').length"), 46);
  assert.match(await page.eval("$('coachMsg').textContent"), /Bin.*Cú Sensei/);
  assert.equal(await page.eval("document.querySelectorAll('#planList .plan-chip').length"), 5);
  assert.deepEqual(errors, []);
  await snap("2-home");
});

test("the plan opens あ on 'watch': the strokes animate, then tracing starts", { skip }, async () => {
  await page.eval(`$("planGo").click(); 1`);
  await until("on('learn') && Learn.ch === 'あ' && Learn.step === 'watch'");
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
  assert.equal(await page.eval("me().chars['あ'].box"), 1);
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
  assert.equal(await page.eval("document.querySelector('#grid .card[data-ch=\"あ\"]').classList.contains('lv-known')"), true);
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

test("katakana: the set tab shows 46 katakana, and ツ is written stroke by stroke with the pen", { skip }, async () => {
  await page.eval(`document.querySelector('#setTabs [data-set="kata"]').click(); 1`);
  assert.equal(await page.eval("document.querySelectorAll('#grid .card').length"), 46);
  assert.equal(await page.eval("document.querySelector('#grid .card').dataset.ch"), "ア");
  assert.equal(await page.eval("me().focus"), "kata");
  assert.match(await page.eval("$('planList').textContent"), /ア/);
  await snap("11-katakana-home");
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
