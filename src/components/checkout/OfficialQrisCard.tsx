"use client";

import React, { useEffect, useState } from "react";
import { Download, Copy, Check, ShieldCheck, ZoomIn, X, Loader2 } from "lucide-react";
import { generateDynamicQrisDataUrl } from "@/lib/qris";

interface OfficialQrisCardProps {
  amount: number;
  bookingCode: string;
  onDownloaded?: () => void;
}

const OFFICIAL_MERCHANT_NAME = "SINDAR TOBA, Service";
const OFFICIAL_NMID = "ID1026553447081";

export default function OfficialQrisCard({
  amount,
  bookingCode,
  onDownloaded,
}: OfficialQrisCardProps) {
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(true);

  useEffect(() => {
    let active = true;
    setIsGenerating(true);
    generateDynamicQrisDataUrl(amount, 440)
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
        }
      })
      .finally(() => {
        if (active) {
          setIsGenerating(false);
        }
      });

    return () => {
      active = false;
    };
  }, [amount]);

  const handleCopyNominal = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(amount.toString());
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;

    // Render a crisp QRIS payment card with header, merchant info, and exact nominal so gallery scan works smoothly
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 820;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      const link = document.createElement("a");
      link.download = `QRIS-SINDAR-TOBA-${bookingCode}-Rp${Math.round(amount)}.png`;
      link.href = qrDataUrl;
      link.click();
      if (onDownloaded) onDownloaded();
      return;
    }

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top dark green QRIS header bar
      ctx.fillStyle = "#1a3a34";
      ctx.fillRect(0, 0, canvas.width, 118);

      ctx.fillStyle = "#c29d59";
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("QRIS RESMI SINDAR TOBA", canvas.width / 2, 42);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(OFFICIAL_MERCHANT_NAME, canvas.width / 2, 78);

      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.font = "16px monospace";
      ctx.fillText(`NMID: ${OFFICIAL_NMID}`, canvas.width / 2, 104);

      // Draw dynamic QR image centered
      const qrSize = 440;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 148;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Bottom nominal & booking strip
      ctx.fillStyle = "#faf8f5";
      ctx.fillRect(40, 616, canvas.width - 80, 160);
      ctx.strokeStyle = "#e8e2d9";
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 616, canvas.width - 80, 160);

      ctx.fillStyle = "#575e5b";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText("TOTAL TAGIHAN OTOMATIS", canvas.width / 2, 654);

      ctx.fillStyle = "#1a3a34";
      ctx.font = "bold 40px sans-serif";
      ctx.fillText(`Rp ${Math.round(amount).toLocaleString("id-ID")}`, canvas.width / 2, 706);

      ctx.fillStyle = "#b8653a";
      ctx.font = "bold 16px monospace";
      ctx.fillText(`Kode Booking: ${bookingCode}`, canvas.width / 2, 748);

      const link = document.createElement("a");
      link.download = `QRIS-SINDAR-TOBA-${bookingCode}-Rp${Math.round(amount)}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      if (onDownloaded) onDownloaded();
    };
    qrImg.src = qrDataUrl;
  };

  return (
    <div className="w-full max-w-sm mx-auto space-y-3">
      {/* Official Dynamic QRIS Card */}
      <div className="bg-white rounded-3xl border-2 border-stone-300 shadow-xl overflow-hidden text-center">
        {/* Official Standee Header Strip */}
        <div className="bg-gradient-to-r from-[#1a3a34] via-[#214841] to-[#1a3a34] px-4 py-3 text-white">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-widest uppercase mb-1">
            <span className="px-2 py-0.5 rounded bg-white/15 text-white">QRIS DINAMIS</span>
            <span className="text-[#c29d59]">ASPI • GPN</span>
          </div>
          <div className="font-newsreader text-lg font-semibold leading-tight">
            {OFFICIAL_MERCHANT_NAME}
          </div>
          <div className="text-[10.5px] font-mono text-white/75 mt-0.5">
            NMID: {OFFICIAL_NMID}
          </div>
        </div>

        {/* Dynamic QR Image */}
        <div className="relative bg-white p-3 sm:p-4">
          <button
            type="button"
            onClick={() => qrDataUrl && setIsZoomOpen(true)}
            className="relative block w-full rounded-2xl overflow-hidden border border-stone-200 bg-white p-2 group cursor-zoom-in"
            title="Klik untuk memperbesar QRIS"
          >
            {isGenerating || !qrDataUrl ? (
              <div className="h-[260px] flex flex-col items-center justify-center gap-2 text-[#575e5b] text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-[#c29d59]" />
                <span>Menyiapkan QRIS nominal otomatis...</span>
              </div>
            ) : (
              <img
                src={qrDataUrl}
                alt={`QRIS Dinamis ${OFFICIAL_MERCHANT_NAME} Rp ${amount.toLocaleString("id-ID")}`}
                className="w-full max-w-[260px] h-auto object-contain mx-auto"
              />
            )}
            {qrDataUrl && (
              <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold flex items-center gap-1 opacity-90 group-hover:opacity-100">
                <ZoomIn className="w-3 h-3" />
                <span>Perbesar</span>
              </span>
            )}
          </button>
        </div>

        {/* Verified Merchant Strip */}
        <div className="px-4 pb-2 text-[10.5px] text-emerald-800 flex items-center justify-center gap-1.5 font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Nominal otomatis terisi saat QR di-scan</span>
        </div>

        {/* Nominal Transfer Box */}
        <div className="mx-4 mb-3.5 p-3 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] flex items-center justify-between">
          <div className="text-left">
            <span className="text-[10px] text-[#575e5b] uppercase font-semibold block">
              Nominal Tagihan Otomatis:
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
        disabled={!qrDataUrl}
        className="w-full py-2.5 px-3 rounded-xl bg-white border border-[#e8e2d9] hover:bg-stone-50 disabled:opacity-60 text-[#1a3a34] text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
      >
        <Download className="w-3.5 h-3.5 text-[#c29d59]" />
        <span>Unduh Gambar QRIS (Untuk Scan dari Galeri HP)</span>
      </button>

      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-900 text-[11px] leading-relaxed flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <strong>Cara Bayar:</strong> Buka m-banking / e-wallet (BCA, Livin&apos;, BRImo, Bank Sumut, GoPay, DANA, OVO, ShopeePay), pilih <strong>Scan QRIS</strong>. Penerima <strong>{OFFICIAL_MERCHANT_NAME}</strong> dan nominal <strong>Rp {amount.toLocaleString("id-ID")}</strong> akan langsung terisi otomatis, lalu unggah screenshot bukti bayar di bawah.
        </div>
      </div>

      {/* Fullscreen Zoom Modal */}
      {isZoomOpen && qrDataUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="relative bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl text-center"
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
            <p className="text-[11px] font-bold text-[#c29d59] uppercase tracking-wider mb-0.5">
              {OFFICIAL_MERCHANT_NAME}
            </p>
            <p className="text-[10px] font-mono text-[#575e5b] mb-3">
              NMID: {OFFICIAL_NMID}
            </p>
            <img
              src={qrDataUrl}
              alt={`${OFFICIAL_MERCHANT_NAME} Rp ${amount.toLocaleString("id-ID")}`}
              className="w-full max-w-[300px] mx-auto h-auto rounded-xl object-contain border border-stone-200 p-2"
            />
            <div className="mt-3 p-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9]">
              <span className="text-[10px] text-[#575e5b] uppercase block">Nominal Otomatis</span>
              <span className="font-cinzel text-lg font-bold text-[#1a3a34]">
                Rp {amount.toLocaleString("id-ID")}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
