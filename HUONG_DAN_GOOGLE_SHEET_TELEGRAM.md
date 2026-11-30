# Hướng Dẫn Tích Hợp Google Sheet & Telegram (Kiểm Soát Số Lượng Đơn)

Hệ thống đã tích hợp sẵn mã nguồn ở [config.js](file:///C:/Users/Administrator.DESKTOP-98TGIBL/.gemini/antigravity/scratch/tiktok-shop-jean-mino/config.js) và [Code.gs](file:///C:/Users/Administrator.DESKTOP-98TGIBL/.gemini/antigravity/scratch/tiktok-shop-jean-mino/google-apps-script/Code.gs). Làm theo 3 bước sau (khoảng 3 phút) là đơn hàng tự động nhảy vào cả **Google Sheet** và **Telegram**.

---

## Bước 1: Tạo Bot Telegram & Lấy Chat ID
1. Mở Telegram, tìm **@BotFather** → nhắn `/newbot` → đặt tên bot → lấy đoạn **Bot Token** (dạng `123456789:ABCdef...`).
2. Nhắn 1 tin bất kỳ cho con bot bạn vừa tạo (bấm **Start**).
3. Lấy **Chat ID**:
   - Tìm bot **@userinfobot** trên Telegram → bấm **Start** để lấy số `Id` của bạn (hoặc nếu nhận đơn vào nhóm, thêm bot vào nhóm rồi mở `https://api.telegram.org/bot<TOKEN_CUA_BAN>/getUpdates` để lấy `chat.id` dạng `-100...`).

---

## Bước 2: Tạo Google Sheet & Dán Code Apps Script
1. Vào Google Drive tạo 1 **Google Sheet** mới (ví dụ đặt tên: `Quan Ly Don Hang Jean Mino`).
2. Trên thanh menu của Google Sheet chọn: **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Xóa hết code mẫu trong file `Code.gs`, mở file [Code.gs](file:///C:/Users/Administrator.DESKTOP-98TGIBL/.gemini/antigravity/scratch/tiktok-shop-jean-mino/google-apps-script/Code.gs) trong dự án này, copy toàn bộ dán vào.
4. Sửa 2 dòng đầu trong Apps Script bằng thông tin của bạn:
   ```javascript
   const TELEGRAM_BOT_TOKEN = "TOKEN_BOT_CUA_BAN";
   const TELEGRAM_CHAT_ID = "CHAT_ID_CUA_BAN";
   const DAILY_ORDER_LIMIT = 100; // Mốc cảnh báo số đơn/ngày
   ```
5. Bấm **Lưu (Ctrl+S)**, chọn hàm `testSendTelegramAndSheet` trên thanh công cụ và bấm **Chạy (Run)** (cấp quyền Google khi được hỏi) để test thử:
   - Google Sheet sẽ tự tạo 2 tab:
     - **`DonHang`**: Lưu từng đơn có **STT Đơn**, Mã đơn, Thời gian, Khách hàng, SĐT, Địa chỉ, Combo, Màu, Size, SL Quần, Tổng COD, Nguồn đặt, Trạng thái.
     - **`ThongKe`**: Tự động đếm **Tổng số đơn đã nhận**, **Tổng số quần đã đặt**, **Tổng doanh thu dự kiến**, số đơn theo từng Combo & trạng thái.
   - Telegram của bạn sẽ nhận ngay 1 tin nhắn đơn test!

---

## Bước 3: Xuất Bản Web App & Gắn Vào Landing Page
1. Trong Apps Script bấm **Triển khai (Deploy) → Triển khai mới (New deployment)**.
2. Chọn loại: **Ứng dụng web (Web app)**.
   - **Thực thi dưới danh nghĩa (Execute as):** `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)`
3. Bấm **Triển khai (Deploy)** → copy đường dẫn **Web app URL** (có dạng `https://script.google.com/macros/s/.../exec`).
4. Mở file [config.js](file:///C:/Users/Administrator.DESKTOP-98TGIBL/.gemini/antigravity/scratch/tiktok-shop-jean-mino/config.js) và dán URL đó vào dòng `GOOGLE_SCRIPT_URL`:
   ```javascript
   GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbx.../exec",
   ```
5. Lưu lại và tải lại trang web là hoàn tất!
