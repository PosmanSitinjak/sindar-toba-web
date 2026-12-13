"use client";

import React from "react";
import { Plus, Trash2, Sparkles } from "lucide-react";
import {
  PartnerBookingKind,
  PartnerCatalogItem,
  createCatalogItemDraft,
  inferBookingKind,
} from "@/lib/partnerCatalog";

interface CatalogItemsEditorProps {
  category: string;
  title?: string;
  items: PartnerCatalogItem[];
  onChange: (nextItems: PartnerCatalogItem[]) => void;
}

function getKindEditorMeta(kind: PartnerBookingKind) {
  switch (kind) {
    case "umkm":
      return {
        heading: "Katalog Produk UMKM",
        addLabel: "Tambah Produk",
        namePlaceholder: "Contoh: Kopi Arabika Lintong 250g / Ulos Sibolang",
        unitPresets: ["kemasan", "pcs", "lembar", "bungkus", "botol", "paket"],
      };
    case "kuliner":
      return {
        heading: "Daftar Menu Makanan & Minuman",
        addLabel: "Tambah Menu",
        namePlaceholder: "Contoh: Pizza Andaliman Loyang / Es Markisa Toba",
        unitPresets: ["porsi", "loyang", "gelas", "cup", "paket"],
      };
    case "rental_mobil":
      return {
        heading: "Daftar Jenis Mobil & Layanan Sewa",
        addLabel: "Tambah Armada / Rute",
        namePlaceholder: "Contoh: Toyota Innova Reborn + Driver Lokal",
        unitPresets: ["hari", "rute", "unit"],
      };
    case "rental_motor":
      return {
        heading: "Daftar Jenis Motor / Sepeda",
        addLabel: "Tambah Unit Sewa",
        namePlaceholder: "Contoh: Motor Matic Standard + 2 Helm",
        unitPresets: ["hari", "jam", "unit"],
      };
    case "wisata":
      return {
        heading: "Pilihan Tiket Masuk & Paket Wisata",
        addLabel: "Tambah Tiket / Paket",
        namePlaceholder: "Contoh: Tiket Masuk Mobil + Penumpang / Paket Camping",
        unitPresets: ["orang", "unit", "paket", "kunjungan"],
      };
    case "homestay":
      return {
        heading: "Pilihan Kamar & Paket Menginap",
        addLabel: "Tambah Tipe Kamar",
        namePlaceholder: "Contoh: Kamar Keluarga View Danau + Sarapan",
        unitPresets: ["malam", "kamar/malam", "orang/malam", "paket/malam"],
      };
    case "aktivitas":
    default:
      return {
        heading: "Pilihan Paket Aktivitas / Tur / Kapal",
        addLabel: "Tambah Paket",
        namePlaceholder: "Contoh: Charter Kapal Rute Tomok (20-50 Orang)",
        unitPresets: ["paket", "charter", "rute", "jam", "orang"],
      };
  }
}

export default function CatalogItemsEditor({
  category,
  title,
  items,
  onChange,
}: CatalogItemsEditorProps) {
  const kind = inferBookingKind({ category, title });
  const editorMeta = getKindEditorMeta(kind);

  const handleAddItem = () => {
    const draft = createCatalogItemDraft(kind, items.length + 1);
    onChange([...items, draft]);
  };

  const handleUpdate = (
    idx: number,
    patch: Partial<PartnerCatalogItem>
  ) => {
    const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange(next);
  };

  const handleRemove = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-3.5 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#b8653a] flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#c29d59]" />
            <span>{editorMeta.heading}</span>
          </span>
          <p className="text-[11px] text-[#575e5b] mt-0.5">
            Pembeli dapat memilih langsung item di bawah ini pada halaman detail.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddItem}
          className="px-3 py-1.5 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-[#c29d59]" />
          <span>{editorMeta.addLabel}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="p-3 rounded-xl bg-white border border-dashed border-[#e8e2d9] text-[11px] text-[#575e5b] text-center">
          Belum ada item katalog tambahan. Jika dibiarkan kosong, pembeli akan memesan menggunakan tarif utama tunggal di atas, atau klik{" "}
          <strong className="text-[#1a3a34]">{editorMeta.addLabel}</strong> untuk menambah beberapa variasi.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="p-3 rounded-xl bg-white border border-[#e8e2d9] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#575e5b]">
                  Pilihan #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="text-[11px] text-red-600 hover:bg-red-50 px-2 py-0.5 rounded-lg inline-flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              </div>

              <div>
                <input
                  type="text"
                  required
                  placeholder={editorMeta.namePlaceholder}
                  value={item.name}
                  onChange={(e) => handleUpdate(idx, { name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#e8e2d9] bg-[#faf8f5] text-xs font-medium text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[#575e5b] mb-0.5">
                    Harga (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={item.price}
                    onChange={(e) =>
                      handleUpdate(idx, {
                        price: Math.max(0, parseInt(e.target.value || "0", 10) || 0),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e8e2d9] bg-[#faf8f5] text-xs font-semibold text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-[#575e5b] mb-0.5">
                    Satuan
                  </label>
                  <select
                    value={
                      editorMeta.unitPresets.includes(item.unit)
                        ? item.unit
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        handleUpdate(idx, { unit: e.target.value });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e8e2d9] bg-[#faf8f5] text-xs text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  >
                    {editorMeta.unitPresets.map((u) => (
                      <option key={u} value={u}>
                        /{u}
                      </option>
                    ))}
                    {!editorMeta.unitPresets.includes(item.unit) && (
                      <option value="__custom__">/{item.unit || "item"}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-[#575e5b] mb-0.5">
                    Label (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Mis: Terlaris / Halal"
                    value={item.tag || ""}
                    onChange={(e) => handleUpdate(idx, { tag: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e8e2d9] bg-[#faf8f5] text-xs text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Keterangan singkat produk / armada / paket..."
                  value={item.description || ""}
                  onChange={(e) =>
                    handleUpdate(idx, { description: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e8e2d9] bg-[#faf8f5] text-[11.5px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                />

                <label className="flex items-center gap-2 text-[11px] text-[#575e5b] cursor-pointer select-none px-1">
                  <input
                    type="checkbox"
                    checked={Boolean(item.supportsDuration)}
                    onChange={(e) =>
                      handleUpdate(idx, {
                        supportsDuration: e.target.checked,
                        durationLabel:
                          item.durationLabel ||
                          (kind === "homestay"
                            ? "Malam"
                            : item.unit === "jam"
                            ? "Jam"
                            : "Hari"),
                      })
                    }
                    className="rounded text-[#1a3a34]"
                  />
                  <span>Hitung durasi sewa/menginap ({item.durationLabel || (kind === "homestay" ? "Malam" : "Hari")})</span>
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
