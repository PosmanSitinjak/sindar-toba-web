"use client";

import React, { useEffect, useState } from "react";
import { Download, Copy, Check, ShieldCheck, ZoomIn, X, Loader2 } from "lucide-react";
import { convertStaticQrisToDynamic, SINDAR_STATIC_QRIS_PAYLOAD } from "@/lib/qris";
import QRCode from "qrcode";

interface OfficialQrisCardProps {
  amount: number;
  bookingCode: string;
  customQrisImage?: string | null;
  merchantName?: string;
  onDownloaded?: () => void;
}

const OFFICIAL_QRIS_PATH = "/images/qris-sindar-toba.jpg";
const OFFICIAL_MERCHANT_NAME = "SINDAR TOBA, Service";
const OFFICIAL_NMID = "ID1026553447081";

export default function OfficialQrisCard({
  amount,
  bookingCode,
  customQrisImage,
  merchantName,
  onDownloaded,
}: OfficialQrisCardProps) {
  const [copiedNominal, setCopiedNominal] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [standeeDataUrl, setStandeeDataUrl] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(true);

  const isCustomMitraQris = Boolean(customQrisImage && customQrisImage.trim());
  const effectiveMerchantName =
    isCustomMitraQris && merchantName ? merchantName : OFFICIAL_MERCHANT_NAME;

  useEffect(() => {
    let active = true;
    if (isCustomMitraQris && customQrisImage) {
      setStandeeDataUrl(customQrisImage);
      setIsGenerating(false);
      return;
    }
    setIsGenerating(true);

    const buildStandeeWithDynamicQr = async () => {
      try {
        const dynamicPayload = convertStaticQrisToDynamic(
          SINDAR_STATIC_QRIS_PAYLOAD,
          amount
        );

        // Generate tight crisp QR code (no extra border, standee window provides white quiet zone)
        const qrDataUrl = await QRCode.toDataURL(dynamicPayload, {
          width: 390,
          margin: 0,
          color: {
            dark: "#000000",
            light: "#ffffff",
          },
          errorCorrectionLevel: "M",
        });

        const loadImg = (src: string) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
          });

        const [standeeImg, qrImg] = await Promise.all([
          loadImg(OFFICIAL_QRIS_PATH).catch(() => null),
          loadImg(qrDataUrl),
        ]);

        if (!active) return;

        if (!standeeImg) {
          setStandeeDataUrl(qrDataUrl);
          return;
        }

        // Composite onto exact 727x1024 official standee artwork
        const canvas = document.createElement("canvas");
        canvas.width = standeeImg.naturalWidth || 727;
        canvas.height = standeeImg.naturalHeight || 1024;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          setStandeeDataUrl(qrDataUrl);
          return;
        }

        ctx.drawImage(standeeImg, 0, 0, canvas.width, canvas.height);

        // White-out original static QR box while preserving standee borders, batik pattern & A01 label
        const scaleX = canvas.width / 727;
        const scaleY = canvas.height / 1024;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(
          Math.round(166 * scaleX),
          Math.round(336 * scaleY),
          Math.round(395 * scaleX),
          Math.round(395 * scaleY)
        );

        // Draw dynamic QR code inside exact QR slot (178, 347 -> 371x371)
        ctx.drawImage(
          qrImg,
          Math.round(178 * scaleX),
          Math.round(347 * scaleY),
          Math.round(371 * scaleX),
          Math.round(371 * scaleY)
        );

        if (active) {
          setStandeeDataUrl(canvas.toDataURL("image/png"));
        }
      } catch (err) {
        console.error("Failed to build dynamic QRIS standee:", err);
      } finally {
        if (active) {
          setIsGenerating(false);
        }
      }
    };

    buildStandeeWithDynamicQr();

    return () => {
      active = false;
    };
  }, [amount, isCustomMitraQris, customQrisImage]);

  const handleCopyNominal = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(amount.toString());
      setCopiedNominal(true);
      setTimeout(() => setCopiedNominal(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    if (!standeeDataUrl) return;
    const link = document.createElement("a");
    link.download = `QRIS-SINDAR-TOBA-${bookingCode}-Rp${Math.round(amount)}.png`;
    link.href = standeeDataUrl;
    link.click();
    if (onDownloaded) onDownloaded();
  };

  return (
    <div className="w-full max-w-sm mx-auto space-y-3">
      {/* Official QRIS Standee Card (Visual 100% Original + Dynamic Nominal QR) */}
      <div className="bg-white rounded-3xl border-2 border-stone-300 shadow-xl overflow-hidden text-center">
        <div className="relative bg-white p-2 sm:p-3">
          <button
            type="button"
            onClick={() => standeeDataUrl && setIsZoomOpen(true)}
            className="relative block w-full rounded-2xl overflow-hidden border border-stone-200 group cursor-zoom-in"
            title="Klik untuk memperbesar QRIS"
          >
            {isGenerating || !standeeDataUrl ? (
              <div className="h-[320px] flex flex-col items-center justify-center gap-2 text-[#575e5b] text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-[#c29d59]" />
                <span>Menyiapkan QRIS nominal otomatis...</span>
              </div>
            ) : (
              <img
                src={standeeDataUrl}
                alt={
                  isCustomMitraQris
                    ? `QRIS Mitra ${effectiveMerchantName}`
                    : `${OFFICIAL_MERCHANT_NAME} — NMID ${OFFICIAL_NMID}`
                }
                className="w-full h-auto object-contain mx-auto max-h-[360px]"
              />
            )}
            {standeeDataUrl && (
              <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold flex items-center gap-1 opacity-90 group-hover:opacity-100">
                <ZoomIn className="w-3 h-3" />
                <span>Perbesar</span>
              </span>
            )}
          </button>
        </div>

        {/* Verified Merchant Strip */}
        <div className="px-4 pb-2 text-[10.5px] text-stone-600 flex items-center justify-center gap-2 font-mono">
          <span className="font-semibold text-[#1a3a34]">{effectiveMerchantName}</span>
          <span>•</span>
          <span>
            {isCustomMitraQris ? "QRIS Langsung Mitra" : `NMID: ${OFFICIAL_NMID}`}
          </span>
        </div>

        {/* Nominal Transfer Box */}
        <div className="mx-4 mb-3.5 p-3 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] flex items-center justify-between">
          <div className="text-left">
            <span className="text-[10px] text-[#575e5b] uppercase font-semibold block">
              Nominal Tagihan (Otomatis Saat Scan):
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
        disabled={!standeeDataUrl}
        className="w-full py-2.5 px-3 rounded-xl bg-white border border-[#e8e2d9] hover:bg-stone-50 disabled:opacity-60 text-[#1a3a34] text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
      >
        <Download className="w-3.5 h-3.5 text-[#c29d59]" />
        <span>Unduh Gambar QRIS (Untuk Scan dari Galeri HP)</span>
      </button>

      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-900 text-[11px] leading-relaxed flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <strong>Cara Bayar:</strong> Buka m-banking / e-wallet (BCA, Livin&apos;, BRImo, Bank Sumut, GoPay, DANA, OVO, ShopeePay), pilih <strong>Scan QRIS</strong>. Penerima <strong>{effectiveMerchantName}</strong> {isCustomMitraQris ? "tampil saat scan, lalu masukkan nominal tepat" : "dan nominal"} <strong>Rp {amount.toLocaleString("id-ID")}</strong>{isCustomMitraQris ? "" : " otomatis terisi"}, lalu unggah screenshot bukti bayar di bawah.
        </div>
      </div>

      {/* Fullscreen Zoom Modal */}
      {isZoomOpen && standeeDataUrl && (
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
              src={standeeDataUrl}
              alt={OFFICIAL_MERCHANT_NAME}
              className="w-full h-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
