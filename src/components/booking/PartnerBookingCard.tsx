"use client";

import React from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Clock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Users,
} from "lucide-react";
import type { PartnerCatalogResolved } from "@/lib/partnerCatalog";
import {
  ComputedPartnerBooking,
  GUIDE_ADDON_PRICE,
  PartnerBookingState,
  ULOS_ADDON_PRICE,
  getLocalTodayIso,
} from "@/lib/partnerBooking";

interface PartnerBookingCardProps {
  catalog: PartnerCatalogResolved;
  state: PartnerBookingState;
  computed: ComputedPartnerBooking;
  priceDisplayFallback?: string;
  isNonaktif?: boolean;
  authRole: "guest" | "user" | "mitra";
  ctaRef: React.RefObject<HTMLDivElement>;
  onChangeDate: (date: string) => void;
  onSelectSingleItem: (itemId: string) => void;
  onChangeUnitCount: (nextCount: number) => void;
  onChangeDurationCount: (nextDuration: number) => void;
  onChangeQuantity: (itemId: string, nextQty: number) => void;
  onChangeServiceOption: (option: string) => void;
  onToggleAddon: (key: "ulos" | "guide", checked: boolean) => void;
  onSubmitBooking: () => void;
}

export default function PartnerBookingCard({
  catalog,
  state,
  computed,
  priceDisplayFallback,
  isNonaktif = false,
  authRole,
  ctaRef,
  onChangeDate,
  onSelectSingleItem,
  onChangeUnitCount,
  onChangeDurationCount,
  onChangeQuantity,
  onChangeServiceOption,
  onToggleAddon,
  onSubmitBooking,
}: PartnerBookingCardProps) {
  const { meta, items } = catalog;
  const todayIso = getLocalTodayIso();
  const isMulti = meta.selectionMode === "multi";
  const activeItem = computed.activeSingleItem;

  const canBook = !isNonaktif && computed.hasSelection;

  const headerPrice = isMulti
    ? items[0]?.price || 0
    : activeItem?.price || 0;

  const headerUnit = isMulti
    ? items[0]?.unit
      ? `/${items[0].unit}`
      : ""
    : activeItem?.unit
    ? `/${activeItem.unit}`
    : "";

  return (
    <div
      id="booking-section"
      className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-6 shadow-xl text-[#1a3a34] lg:sticky lg:top-28"
    >
      {/* Header Tarif */}
      <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-[#e8e2d9]">
        <div>
          <span className="text-[10.5px] text-[#575e5b] uppercase tracking-wider block">
            {isMulti
              ? "Mulai Dari Harga Katalog"
              : headerPrice > 0
              ? "Tarif Pilihan Anda"
              : "Info Tarif Layanan"}
          </span>
          <span className="text-xl sm:text-2xl font-bold font-cinzel text-[#1a3a34]">
            {headerPrice > 0
              ? `Rp ${headerPrice.toLocaleString("id-ID")}`
              : priceDisplayFallback || "Gratis / Konfirmasi"}
          </span>
          {headerPrice > 0 && headerUnit && (
            <span className="text-[12px] text-[#575e5b] font-normal">
              {" "}
              {headerUnit}
            </span>
          )}
        </div>

        {isNonaktif ? (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 shrink-0">
            <AlertCircle className="w-3 h-3 text-amber-700" />
            Ditutup Sementara
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase tracking-wide shrink-0">
            Tersedia di Web
          </span>
        )}
      </div>

      {isNonaktif && (
        <div className="my-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="block font-semibold">
              Layanan Sedang Ditutup Sementara
            </strong>
            Pengelola mitra telah menonaktifkan pemesanan untuk layanan ini
            sementara waktu.
          </div>
        </div>
      )}

      {/* Booking Form Fields */}
      <div className="space-y-4 my-5">
        {/* MULTI-ITEM CART (UMKM / KULINER) */}
        {isMulti && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[#c29d59]" />
                <span>
                  {meta.kind === "kuliner"
                    ? "Daftar Menu Dipilih"
                    : "Produk Dipilih"}
                </span>
              </label>
              {computed.lines.length > 0 && (
                <span className="text-[11px] font-bold text-[#1a3a34]">
                  {computed.totalQty}{" "}
                  {meta.kind === "kuliner" ? "Porsi/Item" : "Produk"}
                </span>
              )}
            </div>

            {computed.lines.length === 0 ? (
              <div className="p-3.5 rounded-2xl bg-[#faf8f5] border border-dashed border-[#c29d59]/60 text-center space-y-2">
                <p className="text-[12px] text-[#575e5b]">
                  Belum ada{" "}
                  {meta.kind === "kuliner" ? "menu makanan/minuman" : "produk"}{" "}
                  yang dipilih.
                </p>
                {items[0] && !isNonaktif && (
                  <button
                    type="button"
                    onClick={() => onChangeQuantity(items[0].id, 1)}
                    className="px-3.5 py-1.5 rounded-full bg-[#1a3a34] text-white text-[11px] font-semibold hover:bg-[#122a25] transition-colors"
                  >
                    + Pilih {items[0].name}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                {computed.lines.map((line) => (
                  <div
                    key={line.id}
                    className="p-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#1a3a34] truncate">
                        {line.name}
                      </p>
                      <span className="text-[11px] text-[#575e5b]">
                        Rp {line.unitPrice.toLocaleString("id-ID")} /{" "}
                        {line.unitLabel}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isNonaktif}
                        onClick={() =>
                          onChangeQuantity(line.id, Math.max(0, line.qty - 1))
                        }
                        aria-label={`Kurangi ${line.name}`}
                        className="w-6 h-6 rounded-md bg-white border border-[#e8e2d9] flex items-center justify-center text-[#1a3a34] hover:bg-stone-100"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center text-[12px] font-bold tabular-nums">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        disabled={isNonaktif}
                        onClick={() => onChangeQuantity(line.id, line.qty + 1)}
                        aria-label={`Tambah ${line.name}`}
                        className="w-6 h-6 rounded-md bg-[#1a3a34] text-white flex items-center justify-center hover:bg-[#122a25]"
                      >
                        <Plus className="w-3 h-3 text-[#c29d59]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SINGLE SELECT (RENTAL MOBIL/MOTOR, WISATA, HOMESTAY, AKTIVITAS) */}
        {!isMulti && items.length > 0 && (
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-1.5">
              {meta.kind === "rental_mobil"
                ? "Jenis Mobil / Layanan Dipilih"
                : meta.kind === "rental_motor"
                ? "Jenis Kendaraan Dipilih"
                : meta.kind === "wisata"
                ? "Jenis Tiket / Paket Wisata"
                : meta.kind === "homestay"
                ? "Tipe Kamar / Paket Menginap"
                : "Paket Aktivitas Dipilih"}
            </label>
            <select
              disabled={isNonaktif}
              value={activeItem?.id || ""}
              onChange={(e) => onSelectSingleItem(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[12.5px] font-semibold text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
            >
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} —{" "}
                  {it.price > 0
                    ? `Rp ${it.price.toLocaleString("id-ID")}/${it.unit}`
                    : "Gratis"}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Date Picker */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-1.5 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#c29d59]" />
            <span>{meta.dateLabel}</span>
          </label>
          <input
            type="date"
            min={todayIso}
            value={state.selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] font-semibold text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
          />
        </div>

        {/* Service Option for Culinary (Dine-in vs Takeaway) */}
        {meta.supportsServiceType && (
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-1.5">
              Cara Penyajian
            </label>
            <div className="grid grid-cols-2 gap-2">
              {["Makan di Tempat", "Bungkus / Ambil"].map((opt) => {
                const active = state.serviceOption === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onChangeServiceOption(opt)}
                    className={`py-2 px-2.5 rounded-xl border text-[11.5px] font-semibold transition-colors ${
                      active
                        ? "bg-[#1a3a34] text-white border-[#1a3a34]"
                        : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9] hover:border-[#c29d59]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Duration Stepper (Rental Mobil, Rental Motor, Homestay, Hourly Watersport) */}
        {!isMulti && activeItem?.supportsDuration && (
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#c29d59]" />
              <span>
                Durasi ({activeItem.durationLabel || meta.durationLabel || "Hari"})
              </span>
            </label>
            <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9]">
              <button
                type="button"
                disabled={state.durationCount <= 1 || isNonaktif}
                onClick={() =>
                  onChangeDurationCount(Math.max(1, state.durationCount - 1))
                }
                aria-label="Kurangi durasi"
                className="w-9 h-9 rounded-lg bg-white border border-[#e8e2d9] flex items-center justify-center font-bold text-base hover:bg-stone-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                -
              </button>
              <span className="font-semibold text-[14px] text-[#1a3a34] tabular-nums">
                {state.durationCount} {activeItem.durationLabel || "Hari"}
              </span>
              <button
                type="button"
                disabled={isNonaktif}
                onClick={() => onChangeDurationCount(state.durationCount + 1)}
                aria-label="Tambah durasi"
                className="w-9 h-9 rounded-lg bg-white border border-[#e8e2d9] flex items-center justify-center font-bold text-base hover:bg-stone-100 active:scale-95 disabled:opacity-40 transition-colors"
              >
                +
              </button>
            </div>
          </div>
        )}

        {/* Unit / Visitor Counter for Single-Select */}
        {!isMulti && (
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-1.5 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#c29d59]" />
              <span>{meta.quantityLabel}</span>
            </label>
            <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9]">
              <button
                type="button"
                disabled={state.unitCount <= 1 || isNonaktif}
                onClick={() =>
                  onChangeUnitCount(Math.max(1, state.unitCount - 1))
                }
                aria-label="Kurangi jumlah"
                className="w-9 h-9 rounded-lg bg-white border border-[#e8e2d9] flex items-center justify-center font-bold text-base hover:bg-stone-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                -
              </button>
              <span className="font-semibold text-[14px] text-[#1a3a34] tabular-nums">
                {state.unitCount}{" "}
                {activeItem?.supportsDuration
                  ? "Unit"
                  : activeItem?.unit === "orang"
                  ? "Orang"
                  : meta.unitNoun}
              </span>
              <button
                type="button"
                disabled={isNonaktif}
                onClick={() => onChangeUnitCount(state.unitCount + 1)}
                aria-label="Tambah jumlah"
                className="w-9 h-9 rounded-lg bg-white border border-[#e8e2d9] flex items-center justify-center font-bold text-base hover:bg-stone-100 active:scale-95 disabled:opacity-40 transition-colors"
              >
                +
              </button>
            </div>
          </div>
        )}

        {/* Optional Cultural Add-ons (Hanya untuk Wisata / Homestay / Aktivitas) */}
        {meta.supportsTourismAddons && (
          <div className="pt-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-2">
              Layanan Tambahan (Opsional):
            </span>
            <div className="space-y-2">
              <label className="flex items-center justify-between p-2.5 rounded-xl border border-[#e8e2d9] hover:bg-[#faf8f5] cursor-pointer text-[12px]">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={state.addons.ulos}
                    onChange={(e) => onToggleAddon("ulos", e.target.checked)}
                    className="rounded text-[#1a3a34]"
                  />
                  <span>Sewa Kain Ulos Tradisional</span>
                </div>
                <span className="font-semibold">
                  +Rp {ULOS_ADDON_PRICE.toLocaleString("id-ID")}
                </span>
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl border border-[#e8e2d9] hover:bg-[#faf8f5] cursor-pointer text-[12px]">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={state.addons.guide}
                    onChange={(e) => onToggleAddon("guide", e.target.checked)}
                    className="rounded text-[#1a3a34]"
                  />
                  <span>Pemandu Cerita Adat Lokal</span>
                </div>
                <span className="font-semibold">
                  +Rp {GUIDE_ADDON_PRICE.toLocaleString("id-ID")}
                </span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Price Breakdown */}
      <div className="py-3 border-t border-b border-[#e8e2d9] space-y-1.5 text-[12px] text-[#575e5b]">
        {computed.lines.map((line) => (
          <div key={line.id} className="flex justify-between gap-2">
            <span className="truncate">
              {line.qty}x {line.name}
              {line.duration > 1
                ? ` (${line.duration} ${line.durationLabel || "Hari"})`
                : ""}
            </span>
            <span className="shrink-0 font-medium text-[#1a3a34]">
              {line.subtotal > 0
                ? `Rp ${line.subtotal.toLocaleString("id-ID")}`
                : "Gratis"}
            </span>
          </div>
        ))}

        {meta.supportsTourismAddons && state.addons.ulos && (
          <div className="flex justify-between">
            <span>Sewa Ulos ({Math.max(1, computed.totalQty)}x)</span>
            <span>
              Rp{" "}
              {(ULOS_ADDON_PRICE * Math.max(1, computed.totalQty)).toLocaleString(
                "id-ID"
              )}
            </span>
          </div>
        )}

        {meta.supportsTourismAddons && state.addons.guide && (
          <div className="flex justify-between">
            <span>Pemandu Cerita Adat</span>
            <span>Rp {GUIDE_ADDON_PRICE.toLocaleString("id-ID")}</span>
          </div>
        )}

        <div className="flex justify-between pt-2 text-[14px] font-bold text-[#1a3a34] border-t border-[#e8e2d9]/60">
          <span>Total Pembayaran</span>
          <span className="font-cinzel text-lg">
            Rp {computed.totalPrice.toLocaleString("id-ID")}
          </span>
        </div>
      </div>

      {/* CTA Button */}
      <div ref={ctaRef} className="mt-5">
        {isNonaktif ? (
          <button
            type="button"
            disabled
            className="w-full py-3.5 px-5 rounded-2xl bg-slate-200 border border-slate-300 text-slate-500 font-semibold text-[12.5px] tracking-wide cursor-not-allowed flex items-center justify-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Layanan Ditutup Sementara oleh Mitra</span>
          </button>
        ) : !canBook ? (
          <button
            type="button"
            disabled
            className="w-full py-3.5 px-5 rounded-2xl bg-stone-200 text-stone-500 font-semibold text-[12.5px] tracking-wide cursor-not-allowed flex items-center justify-center gap-2"
          >
            <span>Pilih Produk / Menu Terlebih Dahulu</span>
          </button>
        ) : authRole === "guest" ? (
          <button
            type="button"
            onClick={onSubmitBooking}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-semibold text-[13px] tracking-wide transition-all shadow-md flex items-center justify-center gap-2 active:scale-[0.99]"
          >
            <span>Masuk Akun untuk Pesan &amp; Bayar</span>
            <ArrowRight className="w-4 h-4 text-[#c29d59] shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSubmitBooking}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-semibold text-[13px] tracking-wide transition-all shadow-md flex items-center justify-center gap-2 active:scale-[0.99]"
          >
            <span>
              {computed.totalPrice > 0
                ? "Pesan & Bayar Resmi di Web"
                : "Konfirmasi Reservasi Web (Gratis)"}
            </span>
            <ArrowRight className="w-4 h-4 text-[#c29d59] shrink-0" />
          </button>
        )}
      </div>

      {authRole === "guest" && !isNonaktif && (
        <p className="text-[11px] text-[#575e5b] text-center mt-2.5">
          Masuk ke akun wisatawan agar E-Tiket &amp; bukti bayar QRIS otomatis
          tersimpan di dashboard Anda.
        </p>
      )}

      <div className="mt-4 pt-3 border-t border-[#e8e2d9]/60 text-[11px] text-emerald-800 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          Pembayaran resmi QRIS SINDAR TOBA · Bukti &amp; E-Tiket QR langsung
          terbit
        </span>
      </div>
    </div>
  );
}

interface MobileBookingBarProps {
  visible: boolean;
  isNonaktif?: boolean;
  hasSelection: boolean;
  summaryShortLabel: string;
  totalPrice: number;
  authRole: "guest" | "user" | "mitra";
  onSubmitBooking: () => void;
}

export function MobileBookingBar({
  visible,
  isNonaktif = false,
  hasSelection,
  summaryShortLabel,
  totalPrice,
  authRole,
  onSubmitBooking,
}: MobileBookingBarProps) {
  const [isDesktop, setIsDesktop] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (isDesktop) return null;

  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e8e2d9] pt-3 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center justify-between lg:hidden shadow-[0_-8px_24px_rgba(26,58,52,0.08)] transition-all duration-200 ${
        visible
          ? "translate-y-0 opacity-100"
          : "translate-y-full opacity-0 pointer-events-none"
      }`}
    >
      <div>
        <span className="text-[10.5px] text-[#575e5b] block">
          Total ({summaryShortLabel || "0 Item"})
        </span>
        <span className="font-cinzel text-lg font-bold text-[#1a3a34]">
          Rp {totalPrice.toLocaleString("id-ID")}
        </span>
      </div>
      {isNonaktif ? (
        <button
          type="button"
          disabled
          className="px-5 py-2.5 rounded-xl bg-slate-200 border border-slate-300 text-slate-500 text-[12px] font-semibold tracking-wide cursor-not-allowed"
        >
          Ditutup Sementara
        </button>
      ) : !hasSelection ? (
        <a
          href="#katalog-mitra"
          className="px-5 py-2.5 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12.5px] font-semibold tracking-wide shadow-sm flex items-center gap-1.5"
        >
          <span>Pilih Layanan</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#c29d59]" />
        </a>
      ) : authRole === "guest" ? (
        <button
          type="button"
          onClick={onSubmitBooking}
          className="px-5 py-2.5 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12.5px] font-semibold tracking-wide shadow-sm flex items-center gap-1.5 active:scale-95"
        >
          <span>Masuk &amp; Pesan</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#c29d59]" />
        </button>
      ) : (
        <button
          type="button"
          onClick={onSubmitBooking}
          className="px-5 py-2.5 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12.5px] font-semibold tracking-wide shadow-sm flex items-center gap-1.5 active:scale-95"
        >
          <span>Pesan &amp; Bayar</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#c29d59]" />
        </button>
      )}
    </div>
  );
}
