"use strict";
/* Quiz rounds ("Đố chữ"): three kinds of question over letters the child has already met.
   listen: hear a letter, pick it among 4;  read: see a letter, pick how it is read;  twin: hear a letter, pick it among its look-alikes.
   Letters the child gets wrong or mixes up come back more often. rnd is injectable so tests are repeatable. */
(function (root) {
  const K = root.KANA || (typeof require !== "undefined" && require("./kana.js"));
  const P = root.Progress || (typeof require !== "undefined" && require("./progress.js"));
  const C = root.Coach || (typeof require !== "undefined" && require("./coach.js"));
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* letters met in this set (heard, practised or quizzed); at least 6, topped up with the first letters of the set */
  function pool(p, setId) {
    const chars = K.set(setId).chars.map(k => k.ch);
    const met = chars.filter(ch => P.level(p, ch) !== "new");
    return met.length >= 6 ? met : met.concat(chars.filter(ch => !met.includes(ch)).slice(0, 6 - met.length));
  }
  function options(target, kind, setId, rnd) {
    const k = K.get(target), same = K.set(setId).chars.filter(x => x.ch !== target);
    if (kind === "read") {
      const ros = [...new Set(shuffle(same.slice(), rnd).map(x => x.ro))].filter(r => r !== k.ro).slice(0, 3);
      return shuffle([k.ro].concat(ros), rnd);
    }
    const look = K.lookalikes(target).filter(ch => K.get(ch).ro !== k.ro);
    const row = same.filter(x => x.row === k.row && x.ro !== k.ro).map(x => x.ch);
    const picks = [...new Set(look.concat(shuffle(row, rnd), shuffle(same.map(x => x.ch), rnd)))].filter(ch => K.get(ch).ro !== k.ro);
    const n = kind === "twin" ? Math.min(3, Math.max(1, look.length)) : 3;
    return shuffle([target].concat(picks.slice(0, n)), rnd);
  }
  /* only: a list of letters to ask about (a session's letters); else every letter met in the set */
  /* noRead: no "how is it read" questions (children under 6 do not see romaji) */
  function make(p, setId, n = 8, rnd = Math.random, only = null, { noRead = false } = {}) {
    const chars = only && only.length >= 3 ? only.filter(ch => K.get(ch) && K.get(ch).set === setId) : pool(p, setId);
    const weight = ch => 1 + C.weakness(p.chars[ch]) * 2 + (P.level(p, ch) === "mastered" ? 0 : 1);
    const order = chars.map(ch => ({ ch, w: weight(ch) * (0.5 + rnd()) })).sort((a, b) => b.w - a.w).map(x => x.ch);
    const targets = []; while (targets.length < n) targets.push(order[targets.length % order.length]);
    shuffle(targets, rnd);
    return targets.map((ch, i) => {
      const hasTwin = K.lookalikes(ch).some(o => K.get(o).ro !== K.get(ch).ro);
      const kind = i % 3 === 2 && hasTwin ? "twin" : i % 2 && !noRead ? "read" : "listen";
      return { ch, kind, options: options(ch, kind, setId, rnd), answer: kind === "read" ? K.get(ch).ro : ch };
    });
  }
  const check = (q, a) => a === q.answer;
  const stars = (right, total) => right === total ? 3 : right >= Math.ceil(total * 0.7) ? 2 : 1;
  const api = { make, check, pool, stars };
  root.Quiz = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
