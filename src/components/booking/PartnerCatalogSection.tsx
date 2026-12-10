"use client";

import React from "react";
import {
  Bike,
  Car,
  Check,
  Compass,
  Home,
  Minus,
  Plus,
  ShoppingBag,
  Ticket,
  UtensilsCrossed,
} from "lucide-react";
import type {
  PartnerBookingKind,
  PartnerCatalogResolved,
} from "@/lib/partnerCatalog";
import type {
  ComputedPartnerBooking,
  PartnerBookingState,
} from "@/lib/partnerBooking";

interface PartnerCatalogSectionProps {
  catalog: PartnerCatalogResolved;
  state: PartnerBookingState;
  computed: ComputedPartnerBooking;
  disabled?: boolean;
  onChangeQuantity: (itemId: string, nextQty: number) => void;
  onSelectSingleItem: (itemId: string) => void;
  onScrollToBooking?: () => void;
}

function getKindIcon(kind: PartnerBookingKind) {
  switch (kind) {
    case "umkm":
      return ShoppingBag;
    case "kuliner":
      return UtensilsCrossed;
    case "rental_mobil":
      return Car;
    case "rental_motor":
      return Bike;
    case "wisata":
      return Ticket;
    case "homestay":
      return Home;
    case "aktivitas":
    default:
      return Compass;
  }
}

export default function PartnerCatalogSection({
  catalog,
  state,
  computed,
  disabled = false,
  onChangeQuantity,
  onSelectSingleItem,
  onScrollToBooking,
}: PartnerCatalogSectionProps) {
  const { meta, items } = catalog;
  const KindIcon = getKindIcon(meta.kind);
  const isMulti = meta.selectionMode === "multi";

  return (
    <section
      aria-label={meta.sectionTitle}
      className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-6 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-[#e8e2d9]">
        <div>
          <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-[1.8px] inline-flex items-center gap-1.5">
            <KindIcon className="w-3.5 h-3.5 text-[#c29d59]" />
            <span>{meta.sectionBadge}</span>
          </span>
          <h2 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34] mt-1 leading-snug">
            {meta.sectionTitle}
          </h2>
          <p className="text-[12.5px] sm:text-[13px] text-[#575e5b] mt-1 leading-relaxed">
            {meta.sectionSubtitle}
          </p>
        </div>

        {/* Live Selection Summary Pill */}
        {computed.hasSelection && (
          <button
            type="button"
            onClick={onScrollToBooking}
            className="self-start sm:self-center shrink-0 px-3.5 py-2 rounded-2xl bg-[#faf8f5] hover:bg-[#f2ede5] border border-[#e8e2d9] text-left transition-colors"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#575e5b] block">
              {computed.summaryShortLabel}
            </span>
            <span className="font-cinzel text-sm font-bold text-[#1a3a34]">
              Rp {computed.totalPrice.toLocaleString("id-ID")}
            </span>
          </button>
        )}
      </div>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {items.map((item) => {
          const qty = state.quantities[item.id] || 0;
          const isSelected = isMulti
            ? qty > 0
            : computed.activeSingleItem?.id === item.id;

          const tagColorClass =
            item.badgeColor === "rose"
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : item.badgeColor === "emerald"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-[#c29d59]/12 text-[#b8653a] border-[#c29d59]/30";

          if (!isMulti) {
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-pressed={isSelected}
                onClick={() => {
                  if (!disabled) onSelectSingleItem(item.id);
                }}
                onKeyDown={(e) => {
                  if (!disabled && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onSelectSingleItem(item.id);
                  }
                }}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer select-none ${
                  disabled
                    ? "opacity-60 cursor-not-allowed bg-stone-50 border-[#e8e2d9]"
                    : isSelected
                    ? "border-[#1a3a34] bg-[#faf8f5] ring-1 ring-[#1a3a34]/20 shadow-sm"
                    : "border-[#e8e2d9] bg-white hover:border-[#c29d59]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    {item.tag ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${tagColorClass}`}
                      >
                        {item.tag}
                      </span>
                    ) : (
                      <span />
                    )}

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                        isSelected
                          ? "bg-[#1a3a34] text-white"
                          : "bg-stone-100 text-[#575e5b]"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-[#c29d59]" />}
                      <span>{isSelected ? "Dipilih" : "Pilih"}</span>
                    </span>
                  </div>

                  <h3 className="font-newsreader text-[16px] font-semibold text-[#1a3a34] leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-[12px] text-[#575e5b] mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#e8e2d9]/70 flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-cinzel text-[15px] font-bold text-[#1a3a34]">
                      {item.price > 0
                        ? `Rp ${item.price.toLocaleString("id-ID")}`
                        : "Gratis"}
                    </span>
                    <span className="text-[11px] text-[#575e5b] ml-1">
                      /{item.unit}
                    </span>
                  </div>
                  {item.supportsDuration && (
                    <span className="text-[10.5px] font-medium text-[#b8653a]">
                      Atur durasi {item.durationLabel?.toLowerCase() || "hari"}
                    </span>
                  )}
                </div>
              </div>
            );
          }

          // Multi-select item card (UMKM & Restoran/Kuliner)
          return (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                isSelected
                  ? "border-[#1a3a34] bg-[#faf8f5] ring-1 ring-[#1a3a34]/15 shadow-sm"
                  : "border-[#e8e2d9] bg-white hover:border-[#c29d59]"
              }`}
            >
              <div>
                {item.tag && (
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border mb-1.5 ${tagColorClass}`}
                  >
                    {item.tag}
                  </span>
                )}
                <h3 className="font-newsreader text-[16px] font-semibold text-[#1a3a34] leading-snug">
                  {item.name}
                </h3>
                <p className="text-[12px] text-[#575e5b] mt-1 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#e8e2d9]/70 flex items-center justify-between gap-2">
                <div>
                  <span className="font-cinzel text-[15px] font-bold text-[#1a3a34]">
                    Rp {item.price.toLocaleString("id-ID")}
                  </span>
                  <span className="text-[11px] text-[#575e5b] block">
                    per {item.unit}
                    {qty > 0 && (
                      <strong className="text-[#1a3a34] ml-1.5">
                        · Rp {(item.price * qty).toLocaleString("id-ID")}
                      </strong>
                    )}
                  </span>
                </div>

                {qty <= 0 ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChangeQuantity(item.id, 1)}
                    className="px-3.5 py-2 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] disabled:opacity-40 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 transition-all active:scale-95 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#c29d59]" />
                    <span>Tambah</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-white border border-[#e8e2d9] shrink-0">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onChangeQuantity(item.id, qty - 1)}
                      aria-label={`Kurangi ${item.name}`}
                      className="w-7 h-7 rounded-lg bg-[#faf8f5] hover:bg-stone-200 flex items-center justify-center text-[#1a3a34] disabled:opacity-40 transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-[13px] font-bold text-[#1a3a34] tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onChangeQuantity(item.id, qty + 1)}
                      aria-label={`Tambah ${item.name}`}
                      className="w-7 h-7 rounded-lg bg-[#1a3a34] hover:bg-[#122a25] flex items-center justify-center text-white disabled:opacity-40 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#c29d59]" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
