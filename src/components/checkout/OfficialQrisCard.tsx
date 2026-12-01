"use client";

import React, { useState } from "react";
import { Download, Copy, Check, ShieldCheck, ZoomIn, X } from "lucide-react";

interface OfficialQrisCardProps {
  amount: number;
  bookingCode: string;
  onDownloaded?: () => void;
}

const OFFICIAL_QRIS_PATH = "/images/qris-sindar-toba.jpg";
const OFFICIAL_MERCHANT_NAME = "SINDAR TOBA, Service";
const OFFICIAL_NMID = "ID1026553447081";

export default function OfficialQrisCard({
  amount,
  bookingCode,
  onDownloaded,
}: OfficialQrisCardProps) {
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  const handleCopyNominal = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(amount.toString());
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    const link = document.createElement("a");
    link.download = `QRIS-SINDAR-TOBA-${bookingCode}.jpg`;
    link.href = OFFICIAL_QRIS_PATH;
    link.click();
    if (onDownloaded) onDownloaded();
  };

  return (
    <div className="w-full max-w-sm mx-auto space-y-3">
      {/* Official QRIS Standee Card */}
      <div className="bg-white rounded-3xl border-2 border-stone-300 shadow-xl overflow-hidden text-center">
        <div className="relative bg-white p-2 sm:p-3">
          <button
            type="button"
            onClick={() => setIsZoomOpen(true)}
            className="relative block w-full rounded-2xl overflow-hidden border border-stone-200 group cursor-zoom-in"
            title="Klik untuk memperbesar QRIS"
          >
            <img
              src={OFFICIAL_QRIS_PATH}
              alt={`${OFFICIAL_MERCHANT_NAME} — NMID ${OFFICIAL_NMID}`}
              className="w-full h-auto object-contain mx-auto max-h-[340px]"
            />
            <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold flex items-center gap-1 opacity-90 group-hover:opacity-100">
              <ZoomIn className="w-3 h-3" />
              <span>Perbesar</span>
            </span>
          </button>
        </div>

        {/* Verified Merchant Strip */}
        <div className="px-4 pb-2.5 text-[10.5px] text-stone-600 flex items-center justify-center gap-2 font-mono">
          <span className="font-semibold text-[#1a3a34]">{OFFICIAL_MERCHANT_NAME}</span>
          <span>•</span>
          <span>NMID: {OFFICIAL_NMID}</span>
        </div>

        {/* Nominal Transfer Box */}
        <div className="mx-4 mb-3.5 p-3 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] flex items-center justify-between">
          <div className="text-left">
            <span className="text-[10px] text-[#575e5b] uppercase font-semibold block">
              Masukkan Nominal Sesuai Tagihan:
            </span>
            <div className="font-cinzel text-xl font-bold text-[#1a3a34]">
              Rp {amount.toLocaleString("id-ID")}
            </div>
            <span className="text-[9.5px] text-[#b8653a] font-semibold block">
              Sudah termasuk 3 digit kode unik verifikasi
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyNominal}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#e8e2d9] text-[11px] font-semibold text-[#1a3a34] hover:bg-stone-50 flex items-center gap-1 shadow-sm active:scale-95 transition-all shrink-0"
            title="Salin Nominal"
          >
            {copiedNominal ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-stone-500" />
                <span>Salin</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Download Button for Single-Phone Users */}
      <button
        type="button"
        onClick={handleDownloadQr}
        className="w-full py-2.5 px-3 rounded-xl bg-white border border-[#e8e2d9] hover:bg-stone-50 text-[#1a3a34] text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
      >
        <Download className="w-3.5 h-3.5 text-[#c29d59]" />
        <span>Unduh Gambar QRIS (Untuk Scan dari Galeri HP)</span>
      </button>

      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-900 text-[11px] leading-relaxed flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <strong>Cara Bayar:</strong> Buka m-banking / e-wallet (BCA, Livin&apos;, BRImo, Bank Sumut, GoPay, DANA, OVO, ShopeePay), pilih <strong>Scan QRIS</strong>, pastikan nama penerima <strong>{OFFICIAL_MERCHANT_NAME}</strong>, masukkan nominal <strong>Rp {amount.toLocaleString("id-ID")}</strong>, lalu unggah screenshot bukti bayar di bawah.
        </div>
      </div>

      {/* Fullscreen Zoom Modal */}
      {isZoomOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="relative bg-white rounded-3xl p-3 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsZoomOpen(false)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-[#1a3a34] text-white flex items-center justify-center shadow-lg"
              aria-label="Tutup pratinjau QRIS"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={OFFICIAL_QRIS_PATH}
              alt={OFFICIAL_MERCHANT_NAME}
              className="w-full h-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
