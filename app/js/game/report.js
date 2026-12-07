"use strict";
/* The learner's file ("Hồ sơ học"): progress for parents, the assistant's notes, and the summary an AI Assistant receives. */
const Report = (() => {
  const ALL = KANA.LIST.map(k => k.ch);
  function card(n, label) { const c = el("div", "rcard"); c.append(el("b", "", String(n)), el("span", "small", label)); return c; }
  function open() {
    const p = me(); if (!p) return openWho();
    const r = Coach.report(p);
    $("reportTitle").textContent = p.av + " Hồ sơ học của " + p.name;
    const cards = $("repCards"); cards.textContent = "";
    cards.append(card((r.counts.known + r.counts.mastered) + "/" + r.total, "chữ đã thuộc"), card(r.counts.learning, "chữ đang học"), card(r.streak, "ngày liền"),
      card(r.today + "′", "hôm nay"), card(r.week + "′", "7 ngày qua"), card(r.due.length, "chữ cần ôn"), card(r.quiz.answered ? Math.round(100 * r.quiz.correct / r.quiz.answered) + "%" : "–", "đố chữ đúng"));
    const map = $("repMap"); map.textContent = "";
    for (const st of r.sets) {
      map.append(el("h4", "", st.name + " · " + st.known + "/" + st.total + " chữ đã thuộc"));
      const g = el("div", "rep-map");
      for (const k of KANA.set(st.id).chars) { const lv = Progress.level(p, k.ch), s = el("span", "m lv-" + lv, k.ch); s.title = LEVEL_VI[lv]; g.append(s); }
      map.append(g);
    }
    const weak = $("repWeak"); weak.textContent = "";
    if (!r.weak.length) weak.append(el("li", "muted", "Chưa có chữ nào bé hay sai."));
    for (const w of r.weak) { const li = el("li"); li.append(el("b", "", w.ch + " "), document.createTextNode(w.note)); weak.append(li); }
    const tips = $("repTips"); tips.textContent = "";
    for (const t of (r.tips.length ? r.tips : ["Cú Sensei cần thêm vài buổi học để nhận xét."])) tips.append(el("li", "", t));
    $("ctxView").textContent = JSON.stringify(Coach.context(p), null, 1);
    show("report");
  }
  $("reportBack").onclick = () => openHome();
  $("switchBtn").onclick = () => openWho();
  $("copyCtx").onclick = async () => { try { await navigator.clipboard.writeText($("ctxView").textContent); toast("Đã sao chép."); } catch (e) { toast("Không sao chép được, hãy chọn chữ và sao chép tay."); } };
  $("exportBtn").onclick = () => exportBackup();
  $("importFile").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await importBackup(f); toast("Đã khôi phục hồ sơ."); open(); } catch (err) { toast("Tệp này không phải bản sao lưu Kana Nhí."); } e.target.value = ""; };
  return { open };
})();
