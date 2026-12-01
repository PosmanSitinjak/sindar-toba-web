export interface ReceiptData {
  bookingCode: string;
  trxId?: string;
  customerCode?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  destination: string;
  visitDate: string;
  visitors: string;
  addons?: string[];
  grossAmount?: number;
  discountAmount?: number;
  promoCode?: string;
  totalPaid: string;
  paymentChannel?: string;
  acquisitionChannel?: string;
  status: string;
  purchasedAt?: string;
  qrDataUrl?: string;
}

export function openPrintableReceipt(data: ReceiptData) {
  if (typeof window === "undefined") return;
  const issuedDate = data.purchasedAt
    ? new Date(data.purchasedAt).toLocaleString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB"
    : new Date().toLocaleString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB";

  const trxId = data.trxId || `TRX-${data.bookingCode}`;
  const customerCode = data.customerCode || "-";
  const addonsHtml =
    data.addons && data.addons.length > 0
      ? `<tr><td class="label">Layanan Tambahan</td><td class="val">${data.addons.join(", ")}</td></tr>`
      : "";
  const discountHtml =
    data.discountAmount && data.discountAmount > 0
      ? `<tr><td class="label">Diskon Promo (${data.promoCode || "PROMO"})</td><td class="val" style="color:#047857;">- Rp ${data.discountAmount.toLocaleString("id-ID")}</td></tr>`
      : "";
  const qrHtml = data.qrDataUrl
    ? `<div class="qr-box"><img src="${data.qrDataUrl}" alt="QR ${data.bookingCode}" /><p>Tunjukkan kode ini saat verifikasi di loket masuk</p></div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>Kuitansi Resmi SINDAR TOBA — ${data.bookingCode}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #faf8f5; color: #1a3a34; margin: 0; padding: 28px; }
  .sheet { max-width: 640px; margin: 0 auto; background: #fff; border: 1px solid #e8e2d9; border-radius: 18px; overflow: hidden; box-shadow: 0 12px 30px rgba(26,58,52,0.08); }
  .header { background: #1a3a34; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; border-bottom: 4px solid #c29d59; }
  .brand { font-size: 20px; font-weight: 800; letter-spacing: 2px; }
  .sub { font-size: 11px; color: #c29d59; letter-spacing: 1px; margin-top: 2px; text-transform: uppercase; }
  .badge { background: rgba(16,185,129,0.2); border: 1px solid #34d399; color: #a7f3d0; padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
  .body { padding: 26px 28px; }
  .title-row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px dashed #d6cfc4; }
  .title-row h2 { margin: 0; font-size: 18px; }
  .code { font-family: monospace; font-size: 14px; font-weight: 700; color: #b8653a; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td { padding: 8px 0; border-bottom: 1px solid #f2ede5; vertical-align: top; }
  td.label { color: #575e5b; width: 42%; }
  td.val { font-weight: 600; text-align: right; color: #1a3a34; }
  .total-row td { padding-top: 14px; border-top: 2px solid #1a3a34; border-bottom: none; font-size: 16px; font-weight: 800; }
  .qr-box { text-align: center; margin-top: 22px; padding: 16px; background: #faf8f5; border: 1px solid #e8e2d9; border-radius: 14px; }
  .qr-box img { width: 132px; height: 132px; }
  .qr-box p { font-size: 11px; color: #575e5b; margin: 8px 0 0; }
  .footer { background: #faf8f5; padding: 16px 28px; font-size: 11px; color: #575e5b; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #e8e2d9; }
  .actions { text-align: center; margin-top: 18px; }
  .btn { background: #1a3a34; color: #fff; border: none; padding: 10px 22px; border-radius: 999px; font-size: 12px; font-weight: 700; cursor: pointer; text-transform: uppercase; letter-spacing: 1px; }
  @media print { body { background: #fff; padding: 0; } .actions { display: none; } .sheet { box-shadow: none; border: 1px solid #ccc; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">SINDAR TOBA</div>
        <div class="sub">Kuitansi Digital Resmi • Dari Toba, Untuk Masa Depan</div>
      </div>
      <div class="badge">${data.status}</div>
    </div>
    <div class="body">
      <div class="title-row">
        <h2>Bukti Pembayaran & E-Tiket</h2>
        <span class="code">${trxId}</span>
      </div>
      <table>
        <tr><td class="label">Tanggal Transaksi</td><td class="val">${issuedDate}</td></tr>
        <tr><td class="label">Kode Booking</td><td class="val" style="font-family:monospace;">${data.bookingCode}</td></tr>
        <tr><td class="label">Kode Pelanggan</td><td class="val" style="font-family:monospace;">${customerCode}</td></tr>
        <tr><td class="label">Nama Pelanggan</td><td class="val">${data.customerName}</td></tr>
        ${data.customerEmail ? `<tr><td class="label">Email</td><td class="val">${data.customerEmail}</td></tr>` : ""}
        ${data.customerPhone ? `<tr><td class="label">No. WhatsApp</td><td class="val">${data.customerPhone}</td></tr>` : ""}
        <tr><td class="label">Produk / Layanan</td><td class="val">${data.destination}</td></tr>
        <tr><td class="label">Jadwal & Peserta</td><td class="val">${data.visitDate} • ${data.visitors}</td></tr>
        ${addonsHtml}
        <tr><td class="label">Metode Pembayaran</td><td class="val">${data.paymentChannel || "QRIS Nasional"}</td></tr>
        <tr><td class="label">Channel Pemesanan</td><td class="val">${data.acquisitionChannel || "Website Langsung"}</td></tr>
        ${data.grossAmount ? `<tr><td class="label">Subtotal</td><td class="val">Rp ${data.grossAmount.toLocaleString("id-ID")}</td></tr>` : ""}
        ${discountHtml}
        <tr class="total-row"><td>Total Dibayarkan</td><td class="val">${data.totalPaid}</td></tr>
      </table>
      ${qrHtml}
    </div>
    <div class="footer">
      <span>SINDAR TOBA • Ekosistem Pariwisata Kaldera Danau Toba</span>
      <span>Dokumen sah diterbitkan secara elektronik</span>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=760,height=900");
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
