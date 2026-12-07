# Kana Nhí · Tập viết tiếng Nhật

Web app cài được (PWA) để bé tập viết hiragana và katakana từng nét trên máy tính bảng (S Pen hoặc ngón tay), điện thoại và máy tính.
Không cần build, không có thư viện npm. Chạy offline sau lần mở đầu.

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
npm test           # 26 kiểm thử lõi + 12 kiểm thử trong Chrome/Edge thật (ảnh chụp ở tests/e2e/out/)
node tools/stamp.mjs   # chạy sau MỖI lần sửa file trong app/ (cập nhật danh sách offline và mã build)
```

## Thêm chữ (katakana, kanji)
Chép file SVG của KanjiVG vào `data/kanjivg/`, chạy `node tools/build-strokes.mjs`, thêm chữ vào `app/js/core/kana.js`, rồi `node tools/stamp.mjs`.

## Giấy phép dữ liệu
Dữ liệu nét chữ lấy từ [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, giấy phép CC BY-SA 3.0 (`data/kanjivg/COPYING.txt`).
File `app/js/core/strokes-data.js` được chuyển từ KanjiVG nên chia sẻ cùng giấy phép đó và phải giữ dòng ghi công. Mã nguồn của app là của bạn.
Phông Baloo 2: SIL Open Font License 1.1.
