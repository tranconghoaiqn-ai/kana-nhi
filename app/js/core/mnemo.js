"use strict";
/* Mẹo nhớ: one short picture story per letter, in Vietnamese, that ties the shape to the sound.
   Cú Sensei says it when a letter is new. A letter with ゛ or ゜ gets the rule instead of its own story
   ("か thêm hai chấm thành が"). This is a first draft for the family to review: edit the text freely. */
(function (root) {
  const M = {
    "あ": "Nét ngang, nét dọc rồi một vòng tròn to: miệng mở to kêu “A!”.",
    "い": "Hai cây kẹo que đứng cạnh nhau: i, i.",
    "う": "Một bạn đội chiếc mũ nhỏ, ôm bụng kêu “U…”.",
    "え": "Chú chim có cái mào đang nhảy múa: “E he!”.",
    "お": "Bạn nhỏ cầm quả bóng, ngạc nhiên kêu “Ô!”.",
    "か": "Một cái móc và một nét nhỏ bay ra như tiếng ca hát: ka.",
    "き": "Chiếc chìa khóa có hai răng: ki.",
    "く": "Cái mỏ chim cu mở ra: cu cu, ku.",
    "け": "Một cái cột đứng cạnh cây kẹo que: kẹo, ke.",
    "こ": "Hai con sâu nằm co lại: co, ko.",
    "さ": "Bạn nhỏ chơi cầu trượt, sa xuống: sa.",
    "し": "Một lưỡi câu cong, kéo lên: shi.",
    "す": "Sợi dây có nút thắt tròn ở giữa, kéo xì xụp: su.",
    "せ": "Chiếc xe nâng có hai cột và thanh ngang: xe, se.",
    "そ": "Con sóng uốn khúc zíc-zắc: so.",
    "た": "Một chữ t và hai nét こ đứng cạnh: ta.",
    "ち": "Giống số 5 lộn ngược, chị cười tươi: chi.",
    "つ": "Một con sóng lớn cuộn tới: tsu, như tsunami.",
    "て": "Bàn tay giơ ra (te là “tay” tiếng Nhật): te.",
    "と": "Cái gai nhỏ đâm vào ngón chân, kêu “Tô ơi!”: to.",
    "な": "Như chữ た nhưng có nút thắt bên dưới: na.",
    "に": "Một cây cột đứng cạnh chữ こ: ni.",
    "ぬ": "Sợi mì cuộn tròn có cái đuôi xoắn: nu.",
    "ね": "Con mèo nằm cuộn đuôi tròn: ne.",
    "の": "Một vòng xoáy tròn như biển cấm: No!",
    "は": "Cái cột và chữ ほ nhỏ đang cười: ha ha.",
    "ひ": "Cái miệng cười toe toét: hi hi!",
    "ふ": "Khuôn mặt đang thổi phù phù: fu.",
    "へ": "Ngọn núi nhỏ, leo lên dốc: hê!",
    "ほ": "Như は có thêm mái nhà ở trên: ho.",
    "ま": "Hai nét ngang và một vòng tròn, mẹ đội khăn: ma.",
    "み": "Sợi mì cuộn có cái đuôi: mì, mi.",
    "む": "Con bò kêu “mu…” với cái sừng bên phải.",
    "め": "Con mắt có con ngươi tròn (me là “mắt” tiếng Nhật).",
    "も": "Lưỡi câu có hai nét ngang, câu thêm cá: mo.",
    "や": "Con bò Tây Tạng có cái sừng dài: ya.",
    "ゆ": "Con cá có cái đuôi vẫy vẫy: yu.",
    "よ": "Bạn nhỏ đang tập yo-ga: yo.",
    "ら": "Bạn nhỏ đang chạy đua: ra.",
    "り": "Hai bông lúa đứng cạnh nhau: ri.",
    "る": "Con đường có vòng xoay ở cuối: ru.",
    "れ": "Cầu thủ đang rê bóng, chân duỗi ra: re.",
    "ろ": "Như số 3, con đường không có vòng: ro.",
    "わ": "Như ね nhưng đuôi không cuộn, kêu “Oa!”: wa.",
    "を": "Bạn nhỏ chạy và té, kêu “Ô!”: wo.",
    "ん": "Như chữ n viết tay: n.",
    "ア": "Cái rìu bổ xuống: a.",
    "イ": "Một người đứng nghiêng: i.",
    "ウ": "Như う nhưng đội mũ vuông: u.",
    "エ": "Cái thang có hai bậc: e.",
    "オ": "Người dang tay ôm: ô, o.",
    "カ": "Giống か nhưng bỏ nét nhỏ: ka.",
    "キ": "Chìa khóa hai răng, như き bỏ vòng dưới: ki.",
    "ク": "Mỏ chim cu có cái mũ: ku.",
    "ケ": "Chữ K đứng nghiêng: ke.",
    "コ": "Một góc của cái hộp: co, ko.",
    "サ": "Cái sạp có hai chân trên thanh ngang: sa.",
    "シ": "Hai chấm nằm bên trái, nét dài hất từ dưới lên: shi. Khác ツ đấy!",
    "ス": "Đôi chân đang bước đi: su.",
    "セ": "Giống せ nhưng thiếu một nét: xe, se.",
    "ソ": "Một chấm và một nét rơi từ trên xuống: so. Khác ン đấy!",
    "タ": "Như ク có thêm một nét ở giữa: ta.",
    "チ": "Ngọn cây có nét ngang ở trên: chi.",
    "ツ": "Hai chấm đứng trên đầu, nét dài rơi từ trên xuống: tsu. Khác シ đấy!",
    "テ": "Cột ăng-ten ti vi: te.",
    "ト": "Cây cột có cái đinh nhỏ: to.",
    "ナ": "Chữ thập hơi nghiêng: na.",
    "ニ": "Hai nét ngang như số 2 (ni là số 2 tiếng Nhật).",
    "ヌ": "Đôi đũa bắt chéo trong bát mì: nu.",
    "ネ": "Như ね nhưng góc cạnh: ne.",
    "ノ": "Chỉ một nét xiên: No!",
    "ハ": "Hai nét như cái miệng cười: ha ha.",
    "ヒ": "Người ngồi cười hí hí: hi.",
    "フ": "Cái móc treo áo, gió thổi phù phù: fu.",
    "ヘ": "Giống hệt へ: ngọn núi nhỏ, hê!",
    "ホ": "Cây thánh giá có hai chấm: ho.",
    "マ": "Khuôn mặt mẹ có cái cằm: ma.",
    "ミ": "Ba nét như ba ngón tay: mi.",
    "ム": "Cái mũi hình tam giác: mu.",
    "メ": "Dấu X đánh dấu: me.",
    "モ": "Như も nhưng thẳng hơn: mo.",
    "ヤ": "Như や bỏ chấm: ya.",
    "ユ": "Chữ U nằm nghiêng: yu.",
    "ヨ": "Như chữ E quay ngược: yo.",
    "ラ": "Như ら đội mũ: ra.",
    "リ": "Giống り, hai bông lúa: ri.",
    "ル": "Hai cái rễ cây: ru.",
    "レ": "Như chữ L nghiêng: re.",
    "ロ": "Cái hộp vuông: ro.",
    "ワ": "Cái vòi nước, kêu “Oa!”: wa.",
    "ヲ": "Như フ có thêm nét ngang: wo.",
    "ン": "Một chấm và nét hất từ dưới lên: n. Khác ソ đấy!"
  };
  /* が = か + ゛, ぱ = は + ゜ (Unicode can split a letter into its base and the mark) */
  function base(ch) { const d = ch.normalize("NFD"); return d.length === 2 ? { ch: d[0], mark: d[1] === "゚" ? "゜" : "゛" } : null; }
  function get(ch, ro, baseRo) {
    if (M[ch]) return M[ch];
    const b = base(ch); if (!b) return "";
    return b.mark === "゛" ? "Là chữ " + b.ch + " thêm hai chấm nhỏ: đọc nặng hơn" + (baseRo && ro ? ", " + baseRo + " thành " + ro : "") + "."
      : "Là chữ " + b.ch + " thêm một vòng tròn nhỏ" + (baseRo && ro ? ": " + baseRo + " thành " + ro : "") + ".";
  }
  /* the mnemonic of a letter, from the letter alone */
  function of(ch) {
    const K = root.KANA || (typeof require !== "undefined" && require("./kana.js")), k = K.get(ch); if (!k) return "";
    const b = base(ch), bk = b && K.get(b.ch); return get(ch, k.ro, bk && bk.ro);
  }
  const api = { M, get, base, of };
  root.Mnemo = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
