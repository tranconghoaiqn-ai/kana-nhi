# Kana Nhí · Tập viết tiếng Nhật

Web app cài được (PWA) để bé tập viết hiragana và katakana từng nét trên máy tính bảng (S Pen hoặc ngón tay), điện thoại và máy tính.
Không cần build, không có thư viện npm. Chạy offline sau lần mở đầu.

## 0.5.0: Cú khép buổi học bằng AI

- Cuối mỗi buổi, màn tổng kết hiện lời Cú có sẵn ngay; nếu có AI (trong Nhà Học Nhí hoặc AI.endpoint), vài giây sau Cú nói thêm một câu khen cụ thể và hẹn lần sau. Không có mạng thì giữ nguyên lời có sẵn.
- Với 0.4.0 và hàm cu-sensei mới (chế độ Kana), kế hoạch nâng cấp "giáo viên AI" đã đủ: mở buổi (lời chào AI), trong buổi (Hỏi Cú), khép buổi (lời AI), nhận xét tuần cho bố mẹ.

## 0.4.1: cùng bộ giao diện với Nhà Học Nhí

- Nạp `app/css/ui-kit.css` (bản sao y hệt của Nhà Học Nhí: token màu, cỡ chữ, khoảng cách, bo góc, nút, thông báo, chuyển động) trước `app.css`. Sửa token thì sửa cả hai repo.
- Thẻ chữ, trạm lộ trình, lựa chọn, thẻ bé: viền đáy "đồ chơi", ấn lún xuống; hộp thoại hiện ra nhẹ nhàng; tôn trọng "giảm chuyển động". Không đổi chức năng.

## 0.4.0: Cú dạy kỹ hơn, theo dõi cả tuần

- Mẹo nhớ cho cả 142 chữ (`app/js/core/mnemo.js`, bản nháp để gia đình sửa); Cú đọc mẹo khi gặp chữ mới, chữ có ゛ ゜ dùng quy tắc từ chữ gốc.
- Gợi ý 3 mức cho từng nét: Cú nói lỗi, rồi sáng chấm, mũi tên và nét cần viết, rồi Cú viết mẫu chậm nét đó. Sai 4 nét liền thì Cú cho nghỉ thở một chút.
- Trong buổi học: 3★ đi tiếp; 2★ lần đầu viết thêm một lần; 1★ viết lại, 1★ lần hai thì quay về tô và chữ đó được ôn đầu buổi sau.
- Bé dưới 6 tuổi: ẩn romaji, chấm nét dễ hơn một chút, đố chữ không có câu "đọc là gì".
- Lịch ôn FSRS-5 thay hộp Leitner (hồ sơ cũ tự chuyển). Mục tiêu tuần, kiểm tra tuần 8 câu sau 3 buổi; làm rất tốt thì thêm một chữ mới mỗi buổi, làm kém thì bớt.
- Sổ tay của Cú (tối đa 20 ghi chú theo quy tắc), nhận xét tuần cho bố mẹ trong Hồ sơ học, nút nhờ AI viết lời nhắn (nếu có AI).
- "Hỏi Cú" có 4 câu hỏi bấm sẵn, trả lời ngay bằng dữ liệu, AI nói thêm sau. Hàm cu-sensei có thêm chế độ Kana (prompt.ts), cần deploy lại.

## 0.3.0: Cú Sensei dẫn bé học

- **Lần đầu vào, gặp Cú Sensei** (`js/game/onboard.js`): Cú chào và giải thích hiragana/katakana, hỏi tuổi, mục tiêu (Làm quen hiragana, Đọc và viết hiragana, Cả hiragana và katakana), bé đã biết chữ nào chưa (đố nhanh 10 câu, dừng khi sai 3 câu liền), nhịp học (5/10/15 phút, 3/5/7 ngày một tuần), rồi nói mất khoảng bao nhiêu tuần và mở buổi học đầu tiên. Bé đã học ở bản cũ cũng gặp Cú một lần, tiến độ giữ nguyên.
- **Lộ trình trạm** (`js/core/path.js`): mỗi hàng chữ là một trạm, có Trạm ôn sau mỗi 2 hàng hiragana/katakana và cuối mỗi bảng (đố 8 câu, đúng 6 là qua). Trạm sau mở khi mọi chữ của trạm trước tự viết được 2 sao (mục tiêu Làm quen: tô 2 sao).
- **Trang chính mới**: Cú nói hôm nay học gì và nhắc lại buổi trước, nút lớn "Học tiếp", mục tiêu và các ngày học trong tuần, con đường trạm. Bảng 142 chữ chuyển sang nút "Bảng chữ" để tập tự do.
- **Buổi học do Cú dẫn** (`js/game/session.js`): ôn chữ đến hạn → viết lại chữ chưa đạt → 1–3 chữ mới (theo nhịp học, ít hơn khi bé đang sai nhiều) → đố chữ 6 câu → màn tổng kết (sao, huy hiệu khi qua trạm, "lần sau mình học…").
- **Cú nói thành tiếng** (`js/game/cu.js`): câu tiếng Việt đọc bằng giọng Việt, chữ Nhật trong câu đọc bằng giọng Nhật; nút 🔊 tắt tiếng Cú. Máy không có giọng Việt thì Cú chỉ hiện chữ.
- **Không bắt bé chờ AI**: lời chào và câu trả lời "Hỏi Cú" hiện ngay bằng lời có sẵn; câu của AI (qua Nhà Học Nhí hoặc `AI.endpoint`) tới sau thì thay lời chào hoặc nối thêm "Cú nói thêm". AI nhận `Path.brief`: mục tiêu, trạm, chữ hôm nay, buổi trước, chữ yếu; không có tên bé.

## 0.2.1

- Chạy được bên trong Nhà Học Nhí: nhận bé từ hub (`?hub=1&child=`), gắn hồ sơ theo bé (hồ sơ cũ trùng tên được giữ), gửi bản tóm tắt tiến độ sau mỗi bài viết và bài đố, dừng khi hết giờ. Mở riêng thì vẫn như cũ.

## Mới trong bản 0.2.0
- **4 bảng chữ, 142 chữ**: Hiragana (46), Hiragana có dấu が…ぽ (25), Katakana (46, từ minh hoạ là từ mượn: アイス, カメラ…), Katakana có dấu (25). Chọn bảng ở hàng thẻ trên bảng chữ.
- **Nét nhỏ của ゛ và ゜** chấm theo vị trí: chạm hoặc gạch ngắn đúng chỗ là được, vẫn bắt đúng thứ tự (`Stroke.match`).
- **Đố chữ** (`core/quiz.js`, `game/quiz.js`): 8 câu mỗi lượt, gồm nghe chọn chữ, nhìn chữ chọn cách đọc, và câu "chữ giống nhau" (シ/ツ, ソ/ン, ぬ/め…). Chữ bé hay sai được hỏi lại nhiều hơn.
- **Cú Sensei** theo dõi cả kết quả đố chữ: biết bé hay nhầm chữ nào với chữ nào, đưa vào gợi ý và báo cáo; học xong một bảng thì gợi ý sang bảng tiếp theo (hiragana → có dấu → katakana → có dấu).
- **Hồ sơ học** chia theo từng bảng chữ, thêm tỉ lệ đố chữ đúng. Cầu nối thêm lệnh `quiz` (mở lượt đố cho một bảng) và sự kiện `quiz-done`.

## Có trong bản 0.1.0
- **Bảng 46 chữ** theo hàng あ行 … わ行, mỗi chữ có romaji, một từ có hình và nghĩa tiếng Việt, mức độ thuộc (Mới, Đang học, Đã thuộc, Rất giỏi) và số sao.
- **Tập viết 3 bậc**: Xem nét (hoạt hình đúng thứ tự) → Tô theo (chữ mờ, chấm số và mũi tên) → Tự viết (ô trống, sai 2 lần thì hiện gợi ý).
- **Chấm từng nét** ngay khi nhấc bút: đặt bút sai chỗ, viết ngược chiều, lệch dáng, nét quá ngắn, sai thứ tự (`app/js/core/stroke.js`).
- **S Pen**: Pointer Events, chống lòng bàn tay (bỏ qua chạm tay ngay sau khi dùng bút), lấy đủ điểm qua coalesced events, nét dày theo lực bút.
- **Hồ sơ từng bé** (tối đa 6 bé một máy): mọi lần tập, lỗi theo từng nét, phút học mỗi ngày, chuỗi ngày học, lịch ôn kiểu Leitner (0, 1, 2, 4, 8, 16 ngày).
- **Cú Sensei, trợ lý học tập**: đọc hồ sơ để chào bé, xếp bài hôm nay (chữ đến hạn ôn → chữ hay sai → chữ mới), chỉ ra nét hay sai, nhắc so sánh chữ dễ nhầm (ぬ/め, ね/れ/わ…), và chỉ thêm 1 chữ mới khi bé đang sai nhiều.
- **Hồ sơ học** cho phụ huynh: số chữ đã thuộc, phút học, chữ cần luyện, nhận xét, sao lưu/khôi phục.
- **Cầu nối cho AI Assistant** (`app/js/game/bridge.js`): nhúng bằng iframe `?embed=1`; gửi `{ target: "kana-nhi", cmd: "context" }` để nhận tóm tắt hồ sơ (`Coach.context`), `"plan"`, `"progress"`, hoặc `"open"` kèm `ch` để mở thẳng một chữ.
- **Điểm nối AI tuỳ chọn**: đặt `AI.endpoint` trong `app/js/config.js` (ví dụ Supabase Edge Function gọi một mô hình AI) thì nút "Hỏi Cú Sensei" gửi tóm tắt hồ sơ và hiện câu trả lời. Để trống thì Cú Sensei dùng luật có sẵn. Không bao giờ đặt khoá bí mật trong `config.js`.

## Chạy thử và kiểm thử
```
npm start          # http://localhost:8080
npm test           # 35 kiểm thử lõi + 16 kiểm thử trong Chrome/Edge thật (ảnh chụp ở tests/e2e/out/)
node tools/stamp.mjs   # chạy sau MỖI lần sửa file trong app/ (cập nhật danh sách offline và mã build)
```

## Thêm chữ (katakana, kanji)
Chép file SVG của KanjiVG vào `data/kanjivg/`, chạy `node tools/build-strokes.mjs`, thêm chữ vào `app/js/core/kana.js`, rồi `node tools/stamp.mjs`.

## Giấy phép dữ liệu
Dữ liệu nét chữ lấy từ [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, giấy phép CC BY-SA 3.0 (`data/kanjivg/COPYING.txt`).
File `app/js/core/strokes-data.js` được chuyển từ KanjiVG nên chia sẻ cùng giấy phép đó và phải giữ dòng ghi công. Mã nguồn của app là của bạn.
Phông Baloo 2: SIL Open Font License 1.1.
