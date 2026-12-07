# Đưa Kana Nhí lên GitHub Pages (giống Cờ Nhí)

1. Trên GitHub tạo repo mới, ví dụ `kana-nhi` (Public để dùng GitHub Pages miễn phí).
2. Trong GitHub Desktop: File → Clone repository → chọn `kana-nhi`, ví dụ vào `E:\Code App\Game\kana-nhi`.
3. Giải nén `kana-nhi-<phiên bản>.tar.gz` vào thư mục đó (7-Zip, hoặc trong PowerShell: `tar -xzf kana-nhi-<phiên bản>.tar.gz -C "E:\Code App\Game\kana-nhi"`).
4. GitHub Desktop sẽ thấy các file mới: ghi Summary "Kana Nhí <phiên bản>", bấm Commit to main, rồi Push origin.
5. Trên GitHub: Settings → Pages → Source: **GitHub Actions**. Workflow "Test and publish" chạy toàn bộ kiểm thử rồi mới đăng thư mục `app/`.
6. Sau 1–2 phút app có ở `https://<tên-tài-khoản>.github.io/kana-nhi/`. Trên Tab S9: mở bằng Chrome hoặc Samsung Internet → menu → Thêm vào màn hình chính.

Khi có bản mới: giải nén đè, commit, push. App đã cài tự cập nhật khi bé quay về màn hình chính; nếu chưa thấy, bấm nút "Cập nhật" trên thanh trên cùng.

Nhúng vào AI Assistant: `<iframe src="https://<tên-tài-khoản>.github.io/kana-nhi/?embed=1">`, rồi gửi `postMessage({ target: "kana-nhi", cmd: "context" }, "*")` để nhận hồ sơ học của bé đang dùng.
