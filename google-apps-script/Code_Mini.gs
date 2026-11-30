const T = "DIEN_BOT_TOKEN", C = "DIEN_CHAT_ID";
function doPost(e) {
  const d = JSON.parse(e.postData.contents || "{}"), s = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0], n = Math.max(1, s.getLastRow()), t = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM HH:mm");
  s.appendRow([n, d.orderCode, t, d.name, "'" + d.phone, d.address, d.comboSummary, d.color, d.size, d.pantsCount, d.subtotal, d.shipping, d.total, d.note || "", d.source || "", "Chờ xác nhận"]);
  let ok = false;
  if (T && C && !T.startsWith("DIEN_") && !C.startsWith("DIEN_")) ok = UrlFetchApp.fetch("https://api.telegram.org/bot" + T + "/sendMessage", {method:"post", contentType:"application/json", payload:JSON.stringify({chat_id:C, text:`🔥 ĐƠN #${n}\n${d.name} - ${d.phone}\n${d.address}\n${d.comboSummary} (${d.color} S${d.size})\nCOD: ${d.total}đ`}), muteHttpExceptions:true}).getResponseCode() == 200;
  return ContentService.createTextOutput(JSON.stringify({ok:true, orderNumber:n, telegramSent:ok})).setMimeType(ContentService.MimeType.JSON);
}
