"use strict";
/* Cú Sensei's voice. A line is Vietnamese with Japanese letters or words inside ("Chữ あ đọc là a"): the Vietnamese parts are read
   with the Vietnamese voice and the kana with the Japanese voice. Parents can mute Cú (DATA.cuMute); letter sounds still play.
   A device with no Vietnamese voice shows Cú's words without reading them. Cu.last keeps the last line (for tests and "Nghe lại"). */
const Cu = (() => {
  let last = "";
  const KANA_RUN = /([぀-ヿー゛゜]+)/;
  function parts(text) {
    return String(text).split(KANA_RUN).filter(Boolean).map(t => ({ text: t, lang: KANA_RUN.test(t) ? "ja" : "vi" }));
  }
  const canSpeak = () => !DATA.cuMute && Voice.has("vi");
  /* speaks a line; returns true when it was spoken (so a screen knows the letter was already read aloud) */
  function say(text, { queue = false } = {}) {
    last = String(text || "");
    if (!last || !canSpeak()) return false;
    Voice.seq(parts(last), !queue);
    return true;
  }
  /* shows a line in the bubble on the writing screen and speaks it */
  function line(text, speak = true) { $("cuText").textContent = text; return speak ? say(text) : false; }
  function toggleMute() { DATA.cuMute = !DATA.cuMute; save(); if (DATA.cuMute) Voice.stop(); return DATA.cuMute; }
  return { say, line, parts, canSpeak, toggleMute, get last() { return last; } };
})();
