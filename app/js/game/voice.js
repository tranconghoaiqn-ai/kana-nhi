"use strict";
/* Speech with the device's own voices (Web Speech API): Japanese for letters and words, Vietnamese for meanings.
   Samsung tablets, Android phones, Windows and iPad ship a Japanese voice; without one the app stays silent. */
const Voice = (() => {
  const ok = typeof speechSynthesis !== "undefined";
  let voices = [];
  const pick = lang => voices.find(v => v.lang && v.lang.replace("_", "-").toLowerCase().startsWith(lang));
  function refresh() { if (ok) voices = speechSynthesis.getVoices(); }
  if (ok) { refresh(); speechSynthesis.addEventListener && speechSynthesis.addEventListener("voiceschanged", refresh); }
  function say(text, lang = "ja", rate = 0.8) {
    if (!ok || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = lang === "ja" ? "ja-JP" : "vi-VN"; u.rate = rate;
      const v = pick(lang); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  return { say, has: lang => !!pick(lang) };
})();
