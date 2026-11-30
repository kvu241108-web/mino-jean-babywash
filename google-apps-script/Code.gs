/**
 * GOOGLE APPS SCRIPT - TÍCH HỢP GOOGLE SHEET + TELEGRAM + KIỂM SOÁT SỐ LƯỢNG ĐƠN
 * Shop: Mino Store VN - SALE 50% QUẦN JEAN NAM BABY WASH
 */

// 1. ĐIỀN THÔNG TIN TELEGRAM CỦA BẠN VÀO ĐÂY:
const TELEGRAM_BOT_TOKEN = "DIEN_BOT_TOKEN_CUA_BAN_VAO_DAY";
const TELEGRAM_CHAT_ID = "DIEN_CHAT_ID_CUA_BAN_VAO_DAY";

// 2. NGƯỠNG KIỂM SOÁT SỐ LƯỢNG ĐƠN MỖI NGÀY (để Telegram báo tiến độ / cảnh báo đạt mốc)
const DAILY_ORDER_LIMIT = 100;

const SHEET_ORDERS = "DonHang";
const SHEET_STATS = "ThongKe";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const orderSheet = getOrCreateOrderSheet_(ss);
    ensureStatsSheet_(ss);

    // Đánh STT đơn tự động tăng, an toàn dưới LockService
    const lastRow = orderSheet.getLastRow();
    const orderNumber = lastRow >= 2 ? lastRow : 1;

    const now = new Date();
    const tz = ss.getSpreadsheetTimeZone() || "Asia/Ho_Chi_Minh";
    const timeStr = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm:ss");
    const todayPrefix = Utilities.formatDate(now, tz, "dd/MM/yyyy");

    const rowValues = [
      orderNumber,
      data.orderCode || ("MN" + orderNumber),
      timeStr,
      data.name || "",
      "'" + String(data.phone || ""), // Giữ số 0 đầu tiên trong Google Sheet
      data.address || "",
      data.comboSummary || "",
      data.color || "",
      data.size || "",
      Number(data.pantsCount || 1),
      Number(data.subtotal || 0),
      Number(data.shipping || 0),
      Number(data.total || 0),
      data.note || "",
      data.source || "Landing Page",
      "Chờ xác nhận"
    ];

    orderSheet.appendRow(rowValues);

    // Tính số đơn hôm nay & tổng số quần để gửi kèm Telegram
    const stats = countOrdersStats_(orderSheet, todayPrefix);

    // Gửi thông báo về Telegram
    const tgSent = sendTelegramOrderAlert_(data, {
      orderNumber: orderNumber,
      timeStr: timeStr,
      todayOrders: stats.todayOrders,
      totalOrders: stats.totalOrders,
      totalPants: stats.totalPants
    });

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: true,
        orderNumber: orderNumber,
        todayOrders: stats.todayOrders,
        totalOrders: stats.totalOrders,
        telegramSent: tgSent
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        error: String(err)
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateOrderSheet_(ss) {
  let sheet = ss.getSheetByName(SHEET_ORDERS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_ORDERS);
    const headers = [
      "STT Đơn",
      "Mã đơn",
      "Thời gian đặt",
      "Họ tên",
      "Số điện thoại",
      "Địa chỉ nhận hàng",
      "Combo / Sản phẩm",
      "Màu quần",
      "Size",
      "Tổng SL quần",
      "Tiền hàng (VNĐ)",
      "Phí ship (VNĐ)",
      "Tổng thanh toán COD (VNĐ)",
      "Ghi chú",
      "Nguồn đặt",
      "Trạng thái"
    ];
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold")
      .setBackground("#fe2c55")
      .setFontColor("#ffffff");
  }
  return sheet;
}

function ensureStatsSheet_(ss) {
  let statsSheet = ss.getSheetByName(SHEET_STATS);
  if (statsSheet) return statsSheet;

  statsSheet = ss.insertSheet(SHEET_STATS);
  const rows = [
    ["BẢNG KIỂM SOÁT SỐ LƯỢNG ĐƠN - MINO STORE VN", ""],
    ["Tổng số đơn đã nhận", `=COUNTA(${SHEET_ORDERS}!A2:A)`],
    ["Tổng số quần đã đặt", `=SUM(${SHEET_ORDERS}!J2:J)`],
    ["Tổng doanh thu dự kiến (COD)", `=SUM(${SHEET_ORDERS}!M2:M)`],
    ["Số đơn Combo 1 lẻ 1 quần", `=COUNTIF(${SHEET_ORDERS}!G2:G, "*Combo 1*")`],
    ["Số đơn Combo 2 quần", `=COUNTIF(${SHEET_ORDERS}!G2:G, "*Combo 2*")`],
    ["Số đơn Combo 3 quần", `=COUNTIF(${SHEET_ORDERS}!G2:G, "*Combo 3*")`],
    ["Đơn Chờ xác nhận", `=COUNTIF(${SHEET_ORDERS}!P2:P, "Chờ xác nhận")`],
    ["Đơn Đã xác nhận / Đang giao", `=COUNTIF(${SHEET_ORDERS}!P2:P, "Đã xác nhận")`],
    ["Đơn Hoàn thành", `=COUNTIF(${SHEET_ORDERS}!P2:P, "Hoàn thành")`]
  ];
  statsSheet.getRange(1, 1, rows.length, 2).setValues(rows);
  statsSheet.getRange("A1:B1").setFontWeight("bold").setBackground("#161823").setFontColor("#ffffff");
  statsSheet.getRange("A2:A10").setFontWeight("bold");
  statsSheet.getRange("B4").setNumberFormat("#,##0 \"đ\"");
  statsSheet.autoResizeColumns(1, 2);
  return statsSheet;
}

function countOrdersStats_(orderSheet, todayPrefix) {
  const lastRow = orderSheet.getLastRow();
  if (lastRow < 2) {
    return { totalOrders: 0, todayOrders: 0, totalPants: 0 };
  }
  const values = orderSheet.getRange(2, 3, lastRow - 1, 8).getValues(); // C (time) -> J (pantsCount)
  let todayOrders = 0;
  let totalPants = 0;

  values.forEach((row) => {
    const timeText = String(row[0] || "");
    if (timeText.indexOf(todayPrefix) === 0) {
      todayOrders += 1;
    }
    totalPants += Number(row[7] || 0);
  });

  return {
    totalOrders: lastRow - 1,
    todayOrders: todayOrders,
    totalPants: totalPants
  };
}

function sendTelegramOrderAlert_(data, meta) {
  if (
    !TELEGRAM_BOT_TOKEN ||
    TELEGRAM_BOT_TOKEN.indexOf("DIEN_") === 0 ||
    !TELEGRAM_CHAT_ID ||
    TELEGRAM_CHAT_ID.indexOf("DIEN_") === 0
  ) {
    return false;
  }

  const fmt = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";
  const overLimit = meta.todayOrders >= DAILY_ORDER_LIMIT
    ? `\n⚠️ <b>ĐÃ ĐẠT MỐC ${DAILY_ORDER_LIMIT} ĐƠN/NGÀY!</b>`
    : "";

  const message =
    `🔥 <b>ĐƠN HÀNG MỚI #${meta.orderNumber}</b> (Mã: <code>#${escapeHtml_(data.orderCode || "")}</code>)\n` +
    `🕒 ${meta.timeStr} | Nguồn: ${escapeHtml_(data.source || "Landing Page")}\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Khách hàng:</b> ${escapeHtml_(data.name || "")}\n` +
    `📞 <b>SĐT:</b> <code>${escapeHtml_(data.phone || "")}</code>\n` +
    `📍 <b>Địa chỉ:</b> ${escapeHtml_(data.address || "")}\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👖 <b>Sản phẩm:</b> ${escapeHtml_(data.comboSummary || "")}\n` +
    `🎨 <b>Màu / Size:</b> ${escapeHtml_(data.color || "")} | Size ${escapeHtml_(data.size || "")}\n` +
    `📦 <b>Tổng SL quần:</b> ${Number(data.pantsCount || 1)} quần\n` +
    (data.note ? `📝 <b>Ghi chú:</b> ${escapeHtml_(data.note)}\n` : "") +
    `🚚 <b>Phí ship:</b> ${Number(data.shipping || 0) === 0 ? "Miễn ship (0đ)" : fmt(data.shipping)}\n` +
    `💰 <b>TỔNG COD:</b> <b>${fmt(data.total)}</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `📊 <b>KIỂM SOÁT ĐƠN:</b> Hôm nay <b>${meta.todayOrders}/${DAILY_ORDER_LIMIT}</b> đơn • Tổng cộng <b>${meta.totalOrders}</b> đơn (${meta.totalPants} quần)` +
    overLimit;

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  const resp = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
      parse_mode: "HTML"
    }),
    muteHttpExceptions: true
  });
  return resp.getResponseCode() === 200;
}

function escapeHtml_(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Bấm Run hàm này trong Apps Script để test ghi Sheet & bắn Telegram trước khi gắn lên web!
 */
function testSendTelegramAndSheet() {
  const fakeEvent = {
    postData: {
      contents: JSON.stringify({
        orderCode: "MNTEST01",
        name: "Hoàng Đức (Test)",
        phone: "0912345678",
        address: "123 Cầu Giấy, Hà Nội",
        comboSummary: "Combo 2 quần",
        color: "Xám Khói",
        size: "31",
        pantsCount: 2,
        subtotal: 495000,
        shipping: 0,
        total: 495000,
        note: "Đơn test kết nối",
        source: "Apps Script Test"
      })
    }
  };
  const out = doPost(fakeEvent);
  Logger.log(out.getContent());
}
