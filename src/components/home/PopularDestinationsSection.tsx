"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star, MapPin, ArrowRight, Compass } from "lucide-react";
import { fetchDestinations, Destination, parseDestinationMeta } from "@/lib/destinations";

export default function PopularDestinationsSection() {
  const [activeTab, setActiveTab] = useState("Semua");
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const filterTabs = [
    "Semua",
    "Pulau Samosir",
    "Parapat & Toba",
    "Balige",
    "Humbang Hasundutan",
  ];

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchDestinations();
        if (active) {
          setDestinations(data.filter((d) => d.status !== "Nonaktif"));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const matchesTab = (d: Destination, tab: string) => {
    if (tab === "Semua") return true;
    const loc = `${d.regency} ${d.subregion}`.toLowerCase();
    if (tab === "Pulau Samosir") return loc.includes("samosir");
    if (tab === "Balige") return loc.includes("balige");
    if (tab === "Parapat & Toba") {
      return loc.includes("parapat") || loc.includes("toba") || loc.includes("karo");
    }
    if (tab === "Humbang Hasundutan") return loc.includes("humbang") || loc.includes("dairi");
    return true;
  };

  // Pada tab "Semua", prioritaskan destinasi & ikon kurasi yang sudah memiliki foto terverifikasi
  const filteredDestinations = destinations
    .filter((d) => matchesTab(d, activeTab))
    .sort((a, b) => {
      const ma = parseDestinationMeta(a.tags, a.image);
      const mb = parseDestinationMeta(b.tags, b.image);
      const score = (m: ReturnType<typeof parseDestinationMeta>, item: Destination) =>
        (m.photoStatus === "verified" ? 20 : m.photoStatus === "location_only" ? 10 : 0) +
        (item.category === "Geosite Alam" || item.category === "Warisan Budaya" ? 5 : 0);
      return score(mb, b) - score(ma, a);
    })
    .slice(0, 6);

  return (
    <section className="w-full bg-[#f8f6f2] border-b border-[#e8e2d9] py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-8 sm:gap-10">
        {/* Header and Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
          <div>
            <span className="font-cinzel text-[11px] font-semibold text-[#c29d59] tracking-[2px] sm:tracking-[2.75px] uppercase">
              Pilihan Populer
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-newsreader text-[#1a3a34] mt-1.5 tracking-tight">
              Destinasi Ikonik Paling Dicari
            </h2>
            <p className="text-[13px] sm:text-[14px] text-[#575e5b] font-normal leading-relaxed mt-1">
              Jelajahi titik-titik legendaris kaldera yang telah dikurasi oleh para penjelajah lokal.
            </p>
          </div>

          {/* Horizontal scrollable Filter Pills on mobile */}
          <div className="flex items-center gap-1.5 bg-[#f2ede5] border border-[#e8e2d9] p-1.5 rounded-full overflow-x-auto no-scrollbar max-w-full">
            {filterTabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 sm:px-4 py-1.5 rounded-full text-[11.5px] sm:text-[12px] font-semibold whitespace-nowrap transition-all ${
                  activeTab === tab
                    ? "bg-[#1a3a34] text-white shadow-sm"
                    : "text-[#575e5b] hover:text-[#1a3a34]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Listing Grid or Loading/Empty State */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white rounded-2xl border border-[#e8e2d9] overflow-hidden animate-pulse"
              >
                <div className="h-52 sm:h-60 bg-[#e8e2d9]/60" />
                <div className="p-5 sm:p-6 space-y-3">
                  <div className="h-3 w-24 bg-[#e8e2d9] rounded" />
                  <div className="h-5 w-3/4 bg-[#e8e2d9] rounded" />
                  <div className="h-4 w-full bg-[#e8e2d9]/70 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDestinations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-[#e8e2d9] p-8 sm:p-12 text-center">
            <Compass className="w-9 h-9 text-[#c29d59] mx-auto mb-3" />
            <h3 className="font-newsreader text-xl font-semibold text-[#1a3a34] mb-1">
              {destinations.length === 0
                ? "Belum Ada Destinasi Tersedia"
                : `Belum Ada Destinasi di Wilayah ${activeTab}`}
            </h3>
            <p className="text-[13px] text-[#575e5b] max-w-md mx-auto">
              {destinations.length === 0
                ? "Daftar destinasi dan mitra resmi sedang diperbarui oleh pengelola SINDAR TOBA."
                : "Pilih wilayah lain di atas atau jelajahi seluruh daftar destinasi yang tersedia."}
            </p>
            {activeTab !== "Semua" && destinations.length > 0 && (
              <button
                onClick={() => setActiveTab("Semua")}
                className="mt-4 px-5 py-2 rounded-full bg-[#1a3a34] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#122a25] transition-colors"
              >
                Tampilkan Semua Wilayah
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredDestinations.map((item) => {
              const meta = parseDestinationMeta(item.tags, item.image);
              return (
              <div
                key={item.id}
                className="group bg-white rounded-2xl border border-[#e8e2d9] overflow-hidden flex flex-col justify-between hover:border-[#c29d59] hover:shadow-xl transition-all duration-300"
              >
                {/* Image & Badges */}
                <div className="relative h-52 sm:h-60 w-full overflow-hidden bg-slate-100">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />

                  {/* Top Badge */}
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/95 text-[#1a3a34] shadow-sm">
                      {meta.displayTags[0] || item.category}
                    </span>
                    {meta.photoStatus === "needs_verification" && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-amber-600 text-white shadow-sm">
                        Perlu Verifikasi Foto
                      </span>
                    )}
                    {meta.photoStatus === "location_only" && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-slate-700/90 text-white shadow-sm">
                        Foto Kawasan
                      </span>
                    )}
                    {meta.halalStatus === "halal" && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-emerald-600 text-white shadow-sm">
                        Halal
                      </span>
                    )}
                    {meta.halalStatus === "non_halal" && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-rose-700 text-white shadow-sm">
                        Non-Halal
                      </span>
                    )}
                  </div>

                  {/* Rating Badge */}
                  <div className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-medium">
                    <Star className="w-3 h-3 fill-[#c29d59] text-[#c29d59]" />
                    <span>{item.rating}</span>
                    <span className="text-white/60 text-[10px]">({item.reviews})</span>
                  </div>

                  {/* Region Tag */}
                  <div className="absolute bottom-3 left-3 flex items-center gap-1 text-white/95 text-[11.5px] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#c29d59]" />
                    <span>{item.subregion}</span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 sm:p-6 flex flex-col flex-grow justify-between">
                  <div>
                    <span className="text-[10px] font-bold tracking-[1.5px] uppercase text-[#b8653a]">
                      {item.category}
                    </span>
                    <h3 className="text-lg sm:text-[20px] font-semibold font-newsreader text-[#1a3a34] mt-1 mb-2 leading-snug group-hover:text-[#b8653a] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-[13px] text-[#575e5b] line-clamp-2 leading-relaxed mb-4">
                      {item.description}
                    </p>
                  </div>

                  {/* Card Footer: Price & CTA */}
                  <div className="pt-3.5 border-t border-[#e8e2d9]/60 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-[#575e5b] uppercase tracking-wider block">
                        {meta.bookingMode === "info_only"
                          ? "Estimasi Tiket"
                          : meta.bookingMode === "umkm_wa"
                          ? "Harga Produk"
                          : "Tiket Masuk"}
                      </span>
                      <span className="text-[14px] sm:text-[15px] font-bold text-[#1a3a34]">
                        {item.priceDisplay
                          ? item.priceDisplay
                          : item.price === "Free"
                          ? "Gratis"
                          : item.price === "Konfirmasi"
                          ? "Konfirmasi"
                          : `Rp ${item.price}`}
                        {!item.priceDisplay && (
                          <span className="text-[11px] font-normal text-[#575e5b]"> /{item.priceUnit || "org"}</span>
                        )}
                      </span>
                    </div>

                    <Link
                      href={`/destinasi/${item.id}`}
                      className="px-4 py-2 rounded-full bg-[#faf8f5] hover:bg-[#1a3a34] text-[#1a3a34] hover:text-white border border-[#e8e2d9] hover:border-[#1a3a34] text-[11.5px] font-semibold tracking-wider uppercase transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                    >
                      <span>Detail</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}

        {/* View All CTA */}
        <div className="text-center pt-2">
          <Link
            href="/jelajahi"
            className="inline-flex items-center gap-2 px-6 sm:px-7 py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold tracking-[1px] uppercase shadow-md transition-all active:scale-95"
          >
            <span>Jelajahi Destinasi Kaldera Lainnya</span>
            <ArrowRight className="w-4 h-4 text-[#c29d59]" />
          </Link>
        </div>
      </div>
    </section>
  );
}