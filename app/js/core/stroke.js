"use strict";
/* Checks one hand-drawn stroke against the model stroke. Coordinates are in KanjiVG's 109 x 109 box.
   judge() answers { ok, reason } with reason one of: ok, short, start, direction, shape.
   Tolerances are kind on purpose: a 5-year-old's line wobbles, but must start at the right end and go the right way. */
(function (root) {
  const N = 24;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function length(p) { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i], p[i - 1]); return s; }
  function resample(pts, n = N) {
    if (pts.length < 2) return Array.from({ length: n }, () => pts[0] ? pts[0].slice() : [0, 0]);
    const seg = [0]; for (let k = 1; k < pts.length; k++) seg.push(seg[k - 1] + dist(pts[k], pts[k - 1]));
    const L = seg[seg.length - 1], out = [];
    for (let j = 0; j < n; j++) {
      const s = L * j / (n - 1); let k = 1; while (k < seg.length - 1 && seg[k] < s) k++;
      const t = seg[k] === seg[k - 1] ? 0 : (s - seg[k - 1]) / (seg[k] - seg[k - 1]);
      out.push([pts[k - 1][0] + t * (pts[k][0] - pts[k - 1][0]), pts[k - 1][1] + t * (pts[k][1] - pts[k - 1][1])]);
    }
    return out;
  }
  const mean = (a, b) => a.reduce((s, p, i) => s + dist(p, b[i]), 0) / a.length;

  /* level: 0 = tracing over the model (kinder), 1 = writing on an empty grid; ease > 1 widens every tolerance (young children) */
  const centre = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  function judge(user, model, level = 0, ease = 1) {
    const tl = length(model), ul = length(user);
    const k = (level ? 1.25 : 1) * ease;
    /* tiny strokes (the two ticks of ゛, the ring of ゜, short dots): where it is matters, not its exact shape; a tap is fine */
    if (tl < 14) {
      if (!user.length) return { ok: false, reason: "short" };
      const cd = dist(centre(user), centre(model));
      if (cd > 8 * k) return { ok: false, reason: dist(user[0], model[0]) > 10 * k ? "start" : "shape", d: cd };
      if (ul > 3 * tl + 40) return { ok: false, reason: "shape", d: cd };
      const uv = [user[user.length - 1][0] - user[0][0], user[user.length - 1][1] - user[0][1]], mv = [model[model.length - 1][0] - model[0][0], model[model.length - 1][1] - model[0][1]];
      if (ul > 4 && uv[0] * mv[0] + uv[1] * mv[1] < -0.5 * Math.hypot(...uv) * Math.hypot(...mv)) return { ok: false, reason: "direction", d: cd };
      return { ok: true, reason: "ok", d: cd, score: 1 - cd / (8 * k) };
    }
    const endTol = Math.min(26, Math.max(13, 0.3 * tl + 8)) * k, shapeTol = Math.min(16, Math.max(9, 0.12 * tl + 6)) * k;
    if (user.length < 2 || ul < Math.max(4, 0.35 * tl)) return { ok: false, reason: "short" };
    const u = resample(user), m = resample(model), r = u.slice().reverse();
    const fwd = mean(u, m), back = mean(r, m);
    const sD = dist(u[0], m[0]), eD = dist(u[N - 1], m[N - 1]);
    if (back + 2 < fwd && dist(r[0], m[0]) < endTol && dist(r[N - 1], m[N - 1]) < endTol * 1.3) return { ok: false, reason: "direction", d: back };
    if (sD > endTol) return { ok: false, reason: "start" };
    if (fwd > shapeTol || eD > endTol * 1.4 || ul > 3 * tl + 30) return { ok: false, reason: "shape" };
    return { ok: true, reason: "ok", d: fwd, score: Math.max(0, 1 - fwd / shapeTol) };
  }
  /* which later stroke, if any, the child drew instead of the expected one */
  function whichStroke(user, models, from, level) {
    for (let j = from + 1; j < models.length; j++) if (judge(user, models[j], level).ok) return j;
    return -1;
  }
  /* the verdict for stroke idx of a letter: right, or wrong with a reason. A stroke that is really a later one
     (it matches that one, or matches it clearly better, as with the two ticks of ゛) is "order". */
  function match(user, models, idx, level = 0, ease = 1) {
    const res = judge(user, models[idx], level, ease);
    for (let j = idx + 1; j < models.length; j++) {
      const o = judge(user, models[j], level, ease);
      if (o.ok && (!res.ok || o.d < 0.6 * res.d - 0.5)) return { ok: false, reason: "order", d: o.d };
    }
    return res;
  }
  function stars(mistakes, strokes) { return mistakes === 0 ? 3 : mistakes <= Math.max(1, Math.ceil(strokes / 2)) ? 2 : 1; }
  const api = { judge, match, whichStroke, stars, resample, length };
  root.Stroke = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
