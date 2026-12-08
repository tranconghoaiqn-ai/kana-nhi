"use strict";
/* Speech with the device's own voices (Web Speech API): Japanese for letters and words, Vietnamese for Cú Sensei and meanings.
   Samsung tablets, Android phones, Windows and iPad ship a Japanese voice; most also have Vietnamese. Without a voice the app stays silent.
   say() cuts off what is playing; seq() plays parts one after another (Cú's Vietnamese sentence with the Japanese letter in it). */
const Voice = (() => {
  const ok = typeof speechSynthesis !== "undefined";
  let voices = [];
  const pick = lang => voices.find(v => v.lang && v.lang.replace("_", "-").toLowerCase().startsWith(lang));
  function refresh() { if (ok) voices = speechSynthesis.getVoices(); }
  if (ok) { refresh(); speechSynthesis.addEventListener && speechSynthesis.addEventListener("voiceschanged", refresh); }
  function utter(text, lang, rate) {
    const u = new SpeechSynthesisUtterance(text); u.lang = lang === "ja" ? "ja-JP" : "vi-VN"; u.rate = rate || (lang === "ja" ? 0.8 : 1);
    const v = pick(lang); if (v) u.voice = v;
    return u;
  }
  function say(text, lang = "ja", rate) {
    if (!ok || !text) return;
    try { speechSynthesis.cancel(); speechSynthesis.speak(utter(text, lang, rate)); } catch (e) {}
  }
  /* parts: [{ text, lang }]; cut: stop what is playing first (default) */
  function seq(parts, cut = true) {
    if (!ok || !parts.length) return;
    try { if (cut) speechSynthesis.cancel(); for (const p of parts) if (p.text.trim()) speechSynthesis.speak(utter(p.text, p.lang)); } catch (e) {}
  }
  function stop() { if (ok) try { speechSynthesis.cancel(); } catch (e) {} }
  return { say, seq, stop, has: lang => !!pick(lang) };
})();
