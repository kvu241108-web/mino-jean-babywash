/**
 * CẤU HÌNH TÍCH HỢP GOOGLE SHEET & TELEGRAM - MINO STORE VN
 * --------------------------------------------------------
 * Khuyên dùng: Dán URL Web App của Google Apps Script vào GOOGLE_SCRIPT_URL.
 * Khi đó mỗi đơn hàng sẽ tự động:
 *   1. Ghi vào Google Sheet (tab DonHang) + tự tính tổng số đơn (tab ThongKe)
 *   2. Gửi thông báo về Telegram của bạn (không bị lộ Bot Token trên web)
 */
window.MINO_ORDER_CONFIG = {
  // Dán link Web App Google Apps Script vào đây (kết thúc bằng /exec)
  // Ví dụ: "https://script.google.com/macros/s/AKfycbx.../exec"
  GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbyyB84P5D7tCpA-H_e-IphwLeG9l4H04CsiaPJTfBsGhz6u3SdNA9mSsc2ubcGlK3JL9Q/exec",

  // (Tùy chọn) Chỉ dùng nếu bạn muốn test gửi thẳng Telegram từ trình duyệt
  // mà chưa cài Google Apps Script. Khi đã dùng GOOGLE_SCRIPT_URL hãy để trống 2 dòng dưới để bảo mật token.
  TELEGRAM_BOT_TOKEN: "",
  TELEGRAM_CHAT_ID: "",

  // Giới hạn cảnh báo số đơn mục tiêu/ngày (hiển thị trong tin nhắn Telegram để kiểm soát đơn)
  DAILY_ORDER_TARGET: 100
};
