"use client";

import type ExcelJS from "exceljs";

interface TableSheetColumn {
  header: string;
  key: string;
  width?: number;
  isCurrency?: boolean;
  isNumeric?: boolean;
  align?: "left" | "center" | "right";
}

interface TableSectionParams {
  sheet: ExcelJS.Worksheet;
  title: string;
  subtitle?: string;
  summaryRows?: Array<[string, string | number, boolean?]>;
  columns: TableSheetColumn[];
  rows: Array<Record<string, string | number>>;
  totalRow?: Record<string, string | number>;
}

const CURRENCY_FORMAT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';

function parseNominal(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const digits = String(val || "").replace(/[^\d-]/g, "");
  return parseInt(digits, 10) || 0;
}

async function triggerWorkbookDownload(
  workbook: ExcelJS.Workbook,
  filename: string
) {
  if (typeof window === "undefined") return;
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function populateFormattedSheet({
  sheet,
  title,
  subtitle,
  summaryRows,
  columns,
  rows,
  totalRow,
}: TableSectionParams) {
  const colCount = Math.max(1, columns.length);
  let rowIdx = 1;

  // Title banner
  sheet.mergeCells(rowIdx, 1, rowIdx, colCount);
  const titleCell = sheet.getCell(rowIdx, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1A3A34" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(rowIdx).height = 28;
  rowIdx += 1;

  if (subtitle) {
    sheet.mergeCells(rowIdx, 1, rowIdx, colCount);
    const subCell = sheet.getCell(rowIdx, 1);
    subCell.value = subtitle;
    subCell.font = { italic: true, size: 10, color: { argb: "FF575E5B" } };
    subCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF2EDE5" },
    };
    subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    sheet.getRow(rowIdx).height = 20;
    rowIdx += 1;
  }

  // Optional key-value summary block
  if (summaryRows && summaryRows.length > 0) {
    rowIdx += 1;
    for (const [label, val, isCurr] of summaryRows) {
      const r = sheet.getRow(rowIdx);
      const lblCell = r.getCell(1);
      lblCell.value = label;
      lblCell.font = { bold: true, size: 10, color: { argb: "FF1A3A34" } };
      lblCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFAF8F5" },
      };

      const valCell = r.getCell(2);
      valCell.value = val;
      valCell.font = { bold: Boolean(isCurr), size: 10, color: { argb: "FF1A3A34" } };
      if (isCurr && typeof val === "number") {
        valCell.numFmt = CURRENCY_FORMAT;
      }
      valCell.alignment = {
        horizontal: typeof val === "number" ? "right" : "left",
        vertical: "middle",
      };

      for (let c = 1; c <= Math.min(2, colCount); c++) {
        r.getCell(c).border = {
          top: { style: "thin", color: { argb: "FFE8E2D9" } },
          bottom: { style: "thin", color: { argb: "FFE8E2D9" } },
          left: { style: "thin", color: { argb: "FFE8E2D9" } },
          right: { style: "thin", color: { argb: "FFE8E2D9" } },
        };
      }
      r.height = 20;
      rowIdx += 1;
    }
  }

  rowIdx += 1;

  // Header row
  const headerRow = sheet.getRow(rowIdx);
  headerRow.height = 24;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { bold: true, size: 10, color: { argb: "FFC29D59" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1A3A34" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align || (col.isCurrency || col.isNumeric ? "right" : "left"),
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF1A3A34" } },
      bottom: { style: "medium", color: { argb: "FFC29D59" } },
    };
  });
  rowIdx += 1;

  // Data rows
  if (rows.length === 0) {
    sheet.mergeCells(rowIdx, 1, rowIdx, colCount);
    const emptyCell = sheet.getCell(rowIdx, 1);
    emptyCell.value = "Belum ada data tercatat pada periode ini.";
    emptyCell.font = { italic: true, size: 10, color: { argb: "FF575E5B" } };
    emptyCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(rowIdx).height = 22;
    rowIdx += 1;
  } else {
    rows.forEach((data, idx) => {
      const r = sheet.getRow(rowIdx);
      r.height = 20;
      const isAlt = idx % 2 === 1;
      columns.forEach((col, cIdx) => {
        const cell = r.getCell(cIdx + 1);
        const raw = data[col.key] ?? "-";
        cell.value = raw;
        cell.font = { size: 10, color: { argb: "FF2C3531" } };
        if (col.isCurrency && typeof raw === "number") {
          cell.numFmt = CURRENCY_FORMAT;
        }
        cell.alignment = {
          vertical: "middle",
          horizontal:
            col.align || (col.isCurrency || col.isNumeric ? "right" : "left"),
        };
        if (isAlt) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFAF8F5" },
          };
        }
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFE8E2D9" } },
        };
      });
      rowIdx += 1;
    });
  }

  // Optional total row
  if (totalRow) {
    const r = sheet.getRow(rowIdx);
    r.height = 22;
    columns.forEach((col, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      const raw = totalRow[col.key] ?? "";
      cell.value = raw;
      cell.font = { bold: true, size: 10, color: { argb: "FF1A3A34" } };
      if (col.isCurrency && typeof raw === "number") {
        cell.numFmt = CURRENCY_FORMAT;
      }
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF2EDE5" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal:
          col.align || (col.isCurrency || col.isNumeric ? "right" : "left"),
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF1A3A34" } },
        bottom: { style: "double", color: { argb: "FF1A3A34" } },
      };
    });
  }

  // Auto column widths
  columns.forEach((col, cIdx) => {
    let maxLen = col.header.length;
    rows.forEach((r) => {
      const len = String(r[col.key] ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    if (summaryRows && cIdx < 2) {
      summaryRows.forEach((s) => {
        const len = String(s[cIdx] ?? "").length;
        if (len > maxLen) maxLen = len;
      });
    }
    sheet.getColumn(cIdx + 1).width = col.width || Math.min(44, Math.max(14, maxLen + 5));
  });
}

export async function exportAdminFinanceExcel(params: {
  paidTransactions: any[];
  expenses: Array<{
    date: string;
    category: string;
    description: string;
    proofRef?: string;
    amount: number;
  }>;
  totalGrossRevenue: number;
  totalExpenses: number;
  netProfit: number;
  grossMarginPct: number;
  escrowPendingTotal: number;
  channelBreakdown?: Array<{
    channel: string;
    count: number;
    revenue: number;
  }>;
}) {
  const ExcelJSModule = (await import("exceljs")).default;
  const workbook = new ExcelJSModule.Workbook();
  workbook.creator = "SINDAR TOBA Admin";
  workbook.created = new Date();

  const todayStr = new Date().toISOString().split("T")[0];
  const printedLabel = new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Sheet 1: Ringkasan Keuangan
  const summarySheet = workbook.addWorksheet("Ringkasan Keuangan");
  populateFormattedSheet({
    sheet: summarySheet,
    title: "LAPORAN KEUANGAN RESMI SINDAR TOBA",
    subtitle: `Dicetak dari Dashboard Admin pada ${printedLabel} WIB`,
    summaryRows: [
      ["Total Pendapatan Kotor (Lunas)", params.totalGrossRevenue, true],
      ["Total Biaya Operasional & Pencairan Mitra", params.totalExpenses, true],
      ["Laba / Saldo Bersih", params.netProfit, true],
      ["Gross Margin (%)", `${params.grossMarginPct}%`, false],
      ["Dana Tertahan Menunggu Verifikasi (Escrow)", params.escrowPendingTotal, true],
      ["Jumlah Transaksi Lunas", params.paidTransactions.length, false],
      ["Jumlah Item Pengeluaran", params.expenses.length, false],
    ],
    columns: [
      { header: "Channel Akuisisi", key: "channel", width: 28 },
      { header: "Jumlah Pesanan", key: "count", width: 18, isNumeric: true },
      { header: "Total Pendapatan (Rp)", key: "revenue", width: 24, isCurrency: true },
    ],
    rows: (params.channelBreakdown || []).map((c) => ({
      channel: c.channel,
      count: c.count,
      revenue: c.revenue,
    })),
    totalRow: {
      channel: "TOTAL PEMASUKAN LUNAS",
      count: params.paidTransactions.length,
      revenue: params.totalGrossRevenue,
    },
  });

  // Sheet 2: Pemasukan & Transaksi Lunas
  const incomeSheet = workbook.addWorksheet("Pemasukan Lunas");
  const incomeRows = params.paidTransactions.map((tx) => ({
    trxId: tx.trxId || "-",
    bookingCode: tx.bookingCode || String(tx.trxId || "").replace(/^TRX-/, ""),
    date: tx.dateFormatted || "-",
    traveler: tx.traveler || "Wisatawan",
    customerCode: tx.customerCode || "-",
    item: tx.item || "-",
    channel: tx.acquisitionChannel || "Website Langsung",
    paymentMethod: tx.channel || "QRIS Resmi SINDAR TOBA",
    amount: parseNominal(tx.amount),
    status: tx.escrowStatus || "Lunas",
  }));

  populateFormattedSheet({
    sheet: incomeSheet,
    title: "RINCIAN PEMASUKAN & TRANSAKSI LUNAS",
    subtitle: `Periode cetak: ${todayStr}`,
    columns: [
      { header: "ID Transaksi", key: "trxId", width: 20 },
      { header: "Kode Booking", key: "bookingCode", width: 18 },
      { header: "Tanggal", key: "date", width: 15 },
      { header: "Nama Pemesan", key: "traveler", width: 22 },
      { header: "Kode Pelanggan", key: "customerCode", width: 16 },
      { header: "Produk / Layanan", key: "item", width: 34 },
      { header: "Channel", key: "channel", width: 18 },
      { header: "Metode Bayar", key: "paymentMethod", width: 22 },
      { header: "Nominal (Rp)", key: "amount", width: 18, isCurrency: true },
      { header: "Status", key: "status", width: 22 },
    ],
    rows: incomeRows,
    totalRow: {
      trxId: "TOTAL PEMASUKAN",
      amount: incomeRows.reduce((s, r) => s + Number(r.amount || 0), 0),
    },
  });

  // Sheet 3: Pengeluaran Operasional
  const expenseSheet = workbook.addWorksheet("Pengeluaran");
  const expenseRows = params.expenses.map((e) => ({
    date: e.date || "-",
    category: e.category || "-",
    description: e.description || "-",
    proofRef: e.proofRef || "-",
    amount: Number(e.amount) || 0,
  }));

  populateFormattedSheet({
    sheet: expenseSheet,
    title: "RINCIAN PENGELUARAN & PENCAIRAN MITRA",
    subtitle: `Periode cetak: ${todayStr}`,
    columns: [
      { header: "Tanggal", key: "date", width: 15 },
      { header: "Kategori", key: "category", width: 24 },
      { header: "Keterangan", key: "description", width: 38 },
      { header: "Referensi / Bukti", key: "proofRef", width: 22 },
      { header: "Nominal (Rp)", key: "amount", width: 18, isCurrency: true },
    ],
    rows: expenseRows,
    totalRow: {
      date: "TOTAL PENGELUARAN",
      amount: expenseRows.reduce((s, r) => s + Number(r.amount || 0), 0),
    },
  });

  await triggerWorkbookDownload(
    workbook,
    `Laporan_Keuangan_SINDAR_TOBA_${todayStr}.xlsx`
  );
}

export async function exportAdminTransactionsExcel(params: {
  transactions: any[];
  filterLabel: string;
}) {
  const ExcelJSModule = (await import("exceljs")).default;
  const workbook = new ExcelJSModule.Workbook();
  workbook.creator = "SINDAR TOBA Admin";
  workbook.created = new Date();

  const todayStr = new Date().toISOString().split("T")[0];
  const sheet = workbook.addWorksheet("Rekap Penjualan");

  const rows = params.transactions.map((tx) => ({
    date: tx.dateFormatted || "-",
    time: tx.time || "-",
    trxId: tx.trxId || "-",
    bookingCode: tx.bookingCode || String(tx.trxId || "").replace(/^TRX-/, ""),
    customerCode: tx.customerCode || "-",
    traveler: tx.traveler || "-",
    phone: tx.customerPhone || "-",
    item: tx.item || "-",
    amount: parseNominal(tx.amount),
    channel: tx.channel || "QRIS Resmi SINDAR TOBA",
    ref: tx.referenceNote || "-",
    acquisition: tx.acquisitionChannel || "Website Langsung",
    status: tx.escrowStatus || "-",
  }));

  populateFormattedSheet({
    sheet,
    title: "REKAP PENJUALAN & TRANSAKSI SINDAR TOBA",
    subtitle: `Filter: ${params.filterLabel} • Dicetak: ${todayStr}`,
    columns: [
      { header: "Tanggal", key: "date", width: 14 },
      { header: "Waktu", key: "time", width: 12 },
      { header: "ID Transaksi", key: "trxId", width: 20 },
      { header: "Kode Booking", key: "bookingCode", width: 17 },
      { header: "Kode Pelanggan", key: "customerCode", width: 16 },
      { header: "Nama Pemesan", key: "traveler", width: 22 },
      { header: "No. WhatsApp", key: "phone", width: 16 },
      { header: "Produk / Layanan", key: "item", width: 34 },
      { header: "Nominal (Rp)", key: "amount", width: 18, isCurrency: true },
      { header: "Metode Bayar", key: "channel", width: 22 },
      { header: "Ref Pengirim", key: "ref", width: 20 },
      { header: "Channel Akuisisi", key: "acquisition", width: 18 },
      { header: "Status Escrow", key: "status", width: 24 },
    ],
    rows,
    totalRow: {
      date: `TOTAL (${rows.length} Transaksi)`,
      amount: rows.reduce((s, r) => s + Number(r.amount || 0), 0),
    },
  });

  const safeSuffix = params.filterLabel.replace(/[^a-zA-Z0-9]+/g, "_");
  await triggerWorkbookDownload(
    workbook,
    `Rekap_Penjualan_SINDAR_TOBA_${safeSuffix}_${todayStr}.xlsx`
  );
}

export async function exportMitraFinanceExcel(params: {
  business: {
    name: string;
    code: string;
    owner?: string;
    category?: string;
    regency?: string;
    bank?: string;
    accountNumber?: string;
    accountHolder?: string;
  };
  grossReadyBalance: number;
  balance: number;
  escrowPendingAmount: number;
  bookings: Array<{
    code: string;
    guest: string;
    service: string;
    checkIn: string;
    guests: string;
    total: string | number;
    status: string;
  }>;
  withdrawHistory: Array<{
    id: string;
    createdAt: string;
    bank: string;
    accountNumber: string;
    amount: number;
    status: string;
  }>;
}) {
  const ExcelJSModule = (await import("exceljs")).default;
  const workbook = new ExcelJSModule.Workbook();
  workbook.creator = `SINDAR TOBA Mitra (${params.business.code})`;
  workbook.created = new Date();

  const todayStr = new Date().toISOString().split("T")[0];
  const totalWithdrawn = params.withdrawHistory
    .filter((w) => !String(w.status || "").toLowerCase().includes("tolak"))
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

  // Sheet 1: Ringkasan Mitra
  const summarySheet = workbook.addWorksheet("Ringkasan Keuangan");
  populateFormattedSheet({
    sheet: summarySheet,
    title: `LAPORAN KEUANGAN MITRA — ${params.business.name.toUpperCase()}`,
    subtitle: `Kode Mitra: ${params.business.code} • Dicetak pada ${todayStr}`,
    summaryRows: [
      ["Nama Usaha", params.business.name, false],
      ["Kode Mitra", params.business.code, false],
      ["Pemilik / Pengelola", params.business.owner || "-", false],
      ["Kategori & Wilayah", `${params.business.category || "-"} (${params.business.regency || "-"})`, false],
      [
        "Rekening Pencairan",
        `${params.business.bank || "-"} • ${params.business.accountNumber || "-"} a.n. ${
          params.business.accountHolder || "-"
        }`,
        false,
      ],
      ["Total Pendapatan Check-In", params.grossReadyBalance, true],
      ["Total Sudah Diajukan Tarik", totalWithdrawn, true],
      ["Saldo Siap Cair Saat Ini", params.balance, true],
      ["Dana Tertahan di Escrow", params.escrowPendingAmount, true],
    ],
    columns: [
      { header: "Ringkasan Pesanan", key: "metric", width: 32 },
      { header: "Jumlah", key: "value", width: 22, isNumeric: true },
    ],
    rows: [
      { metric: "Total Pesanan Tercatat", value: params.bookings.length },
      {
        metric: "Pesanan Lunas / Check-In",
        value: params.bookings.filter((b) =>
          !String(b.status || "").toLowerCase().includes("menunggu") &&
          !String(b.status || "").toLowerCase().includes("tolak")
        ).length,
      },
      { metric: "Riwayat Pengajuan Pencairan", value: params.withdrawHistory.length },
    ],
  });

  // Sheet 2: Rincian Pesanan & Tamu
  const bookingSheet = workbook.addWorksheet("Rincian Pesanan");
  const bookingRows = params.bookings.map((b) => ({
    code: b.code || "-",
    guest: b.guest || "Wisatawan",
    service: b.service || "-",
    checkIn: b.checkIn || "-",
    guests: b.guests || "-",
    amount: parseNominal(b.total),
    status: b.status || "-",
  }));

  populateFormattedSheet({
    sheet: bookingSheet,
    title: `RINCIAN PESANAN & TAMU — ${params.business.name}`,
    subtitle: `Kode Mitra: ${params.business.code} • ${todayStr}`,
    columns: [
      { header: "Kode Booking", key: "code", width: 18 },
      { header: "Nama Pembeli / Tamu", key: "guest", width: 22 },
      { header: "Produk / Layanan", key: "service", width: 34 },
      { header: "Tanggal Kunjungan / Sewa", key: "checkIn", width: 18 },
      { header: "Jumlah / Durasi", key: "guests", width: 18 },
      { header: "Nominal (Rp)", key: "amount", width: 18, isCurrency: true },
      { header: "Status", key: "status", width: 26 },
    ],
    rows: bookingRows,
    totalRow: {
      code: `TOTAL (${bookingRows.length} Pesanan)`,
      amount: bookingRows.reduce((s, r) => s + Number(r.amount || 0), 0),
    },
  });

  // Sheet 3: Riwayat Tarik Dana
  const withdrawSheet = workbook.addWorksheet("Riwayat Tarik Dana");
  const withdrawRows = params.withdrawHistory.map((w) => ({
    id: w.id || "-",
    date: w.createdAt ? w.createdAt.split("T")[0] : "-",
    bank: w.bank || "-",
    accountNumber: w.accountNumber || "-",
    amount: Number(w.amount) || 0,
    status: w.status || "-",
  }));

  populateFormattedSheet({
    sheet: withdrawSheet,
    title: `RIWAYAT PENGAJUAN TARIK DANA — ${params.business.name}`,
    subtitle: `Kode Mitra: ${params.business.code} • ${todayStr}`,
    columns: [
      { header: "ID Pengajuan", key: "id", width: 20 },
      { header: "Tanggal", key: "date", width: 15 },
      { header: "Bank Tujuan", key: "bank", width: 18 },
      { header: "No. Rekening", key: "accountNumber", width: 22 },
      { header: "Nominal (Rp)", key: "amount", width: 18, isCurrency: true },
      { header: "Status", key: "status", width: 22 },
    ],
    rows: withdrawRows,
    totalRow: {
      id: `TOTAL PENGAJUAN (${withdrawRows.length})`,
      amount: withdrawRows.reduce((s, r) => s + Number(r.amount || 0), 0),
    },
  });

  await triggerWorkbookDownload(
    workbook,
    `Laporan_Keuangan_${params.business.code}_${todayStr}.xlsx`
  );
}
