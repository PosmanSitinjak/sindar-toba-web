"use client";

import React, { useState, useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import CalderaMapModal from "@/components/discovery/CalderaMapModal";
import { fetchDestinations, Destination, parseDestinationMeta } from "@/lib/destinations";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  Search,
  MapPin,
  Star,
  ArrowRight,
  Map as MapIcon,
  MessageCircle,
  Database,
  Compass,
} from "lucide-react";

export default function JelajahiPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [selectedRegency, setSelectedRegency] = useState("Semua Kabupaten");
  const [sortBy, setSortBy] = useState("popular");
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [listings, setListings] = useState<Destination[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const qParam = (params.get("q") || "").trim();
      if (qParam) setSearchQuery(qParam);

      const kat = (params.get("kategori") || params.get("category") || "").toLowerCase().trim();
      if (kat === "destinasi") {
        setSelectedCategory("Destinasi Alam & Budaya");
      } else if (
        kat === "alam" ||
        kat.includes("geosite") ||
        kat.includes("wisata alam")
      ) {
        setSelectedCategory("Geosite Alam");
      } else if (kat === "budaya" || kat.includes("warisan")) {
        setSelectedCategory("Warisan Budaya");
      } else if (kat === "kuliner" || (kat.includes("kuliner") && !kat.includes("kriya"))) {
        setSelectedCategory("Kuliner Khas");
      } else if (kat === "kriya" || kat === "tenun" || kat.includes("ulos") || kat.includes("umkm")) {
        setSelectedCategory("UMKM & Kriya");
      } else if (kat === "penginapan" || kat === "homestay" || kat.includes("villa")) {
        setSelectedCategory("Homestay & Villa");
      } else if (
        kat === "paket-tur" ||
        kat.includes("aktivitas") ||
        kat.includes("kapal") ||
        kat.includes("rental") ||
        kat.includes("guide") ||
        kat.includes("transportasi") ||
        kat.includes("perahu") ||
        kat.includes("solu")
      ) {
        setSelectedCategory("Aktivitas & Transportasi");
      }

      const reg = (params.get("region") || "").toLowerCase().trim();
      if (reg && !reg.includes("semua")) {
        if (reg.includes("samosir")) setSelectedRegency("Samosir");
        else if (reg.includes("parapat") || reg.includes("simalungun")) setSelectedRegency("Simalungun (Parapat)");
        else if (reg.includes("balige") || reg.includes("tarabunga") || reg.includes("toba")) setSelectedRegency("Toba (Balige)");
        else if (reg.includes("tongging") || reg.includes("sipiso") || reg.includes("karo")) setSelectedRegency("Karo (Tongging)");
        else if (reg.includes("humbang") || reg.includes("bakkara") || reg.includes("lintong")) setSelectedRegency("Humbang Hasundutan");
        else if (reg.includes("dairi") || reg.includes("silalahi")) setSelectedRegency("Dairi");
        else if (reg.includes("tapanuli") || reg.includes("silangit") || reg.includes("tarutung")) setSelectedRegency("Tapanuli Utara");
        else if (reg.includes("pakpak")) setSelectedRegency("Pakpak Bharat");
      }
    }

    const loadDestinations = async () => {
      try {
        const data = await fetchDestinations();
        setListings(Array.isArray(data) ? data : []);
      } finally {
        setIsLoading(false);
      }
    };
    loadDestinations();
    window.addEventListener("sindar_mitra_listing_status_changed", loadDestinations);
    window.addEventListener("storage", loadDestinations);
    return () => {
      window.removeEventListener("sindar_mitra_listing_status_changed", loadDestinations);
      window.removeEventListener("storage", loadDestinations);
    };
  }, []);

  const categories = [
    "Semua",
    "Geosite Alam",
    "Warisan Budaya",
    "Homestay & Villa",
    "UMKM & Kriya",
    "Kuliner Khas",
    "Aktivitas & Transportasi",
  ];

  const regencies = [
    "Semua Kabupaten",
    "Samosir",
    "Toba (Balige)",
    "Humbang Hasundutan",
    "Tapanuli Utara",
    "Simalungun (Parapat)",
    "Karo (Tongging)",
    "Dairi",
    "Pakpak Bharat",
  ];

  const displayedCategories =
    selectedCategory === "Destinasi Alam & Budaya"
      ? ["Semua", "Destinasi Alam & Budaya", ...categories.slice(1)]
      : categories;

  const parsePriceNumber = (priceStr: string) => {
    if (!priceStr || priceStr.toLowerCase() === "free" || priceStr.toLowerCase() === "gratis" || priceStr.toLowerCase() === "konfirmasi") {
      return 0;
    }
    return parseInt(priceStr.replace(/\D/g, ""), 10) || 0;
  };

  const filteredListings = listings
    .filter((item) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.subregion.toLowerCase().includes(q) ||
        (item.address || "").toLowerCase().includes(q) ||
        (item.ownerOrManager || "").toLowerCase().includes(q) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(q));
      const matchCategory =
        selectedCategory === "Semua" ||
        item.category === selectedCategory ||
        (selectedCategory === "Destinasi Alam & Budaya" &&
          (item.category === "Geosite Alam" || item.category === "Warisan Budaya")) ||
        (selectedCategory === "Homestay & Villa" &&
          item.category.toLowerCase().includes("homestay")) ||
        (selectedCategory === "UMKM & Kriya" &&
          (item.category === "Kriya & Tenun" || item.category === "UMKM & Kriya"));
      const matchRegency =
        selectedRegency === "Semua Kabupaten" ||
        item.regency
          .toLowerCase()
          .includes(
            selectedRegency
              .toLowerCase()
              .replace(" (balige)", "")
              .replace(" (parapat)", "")
              .replace(" (tongging)", "")
          );
      return matchSearch && matchCategory && matchRegency;
    })
    .sort((a, b) => {
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "price-asc") return parsePriceNumber(a.price) - parsePriceNumber(b.price);
      if (sortBy === "price-desc") return parsePriceNumber(b.price) - parsePriceNumber(a.price);
      return (b.reviews || 0) - (a.reviews || 0);
    });

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5]">
      <Navbar />

      <main className="flex-grow">
        {/* Page Hero Header */}
        <section className="bg-[#1a3a34] text-white pt-12 pb-16 sm:pt-16 sm:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#c29d59]/30 relative overflow-hidden">
          <div className="max-w-[1280px] mx-auto relative z-10 flex flex-col items-center text-center">
            <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#c29d59] tracking-[2px] sm:tracking-[2.75px] uppercase mb-2 sm:mb-3">
              Direktori Resmi Geopark Kaldera
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-newsreader font-normal text-white max-w-3xl leading-tight mb-3 sm:mb-4">
              Jelajahi Wisata & Produk UMKM Danau Toba
            </h1>
            <p className="text-white/80 text-[13px] sm:text-[15px] max-w-2xl leading-relaxed px-2">
              Temukan keajaiban alam tersembunyi, cagar budaya leluhur Batak, ragam kuliner andaliman,
              hingga kriya tenun otentik langsung dari tangan pengrajin lokal.
            </p>
          </div>
        </section>

        {/* Filter & Search Bar Toolbar */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 relative z-20">
          <div className="bg-white border border-[#e8e2d9] rounded-2xl p-3 sm:p-4 shadow-lg flex flex-col md:flex-row items-stretch md:items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-grow min-w-0">
              <Search className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari destinasi, kuliner, tenun, atau nama desa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
              />
            </div>

            {/* Regency Filter */}
            <div className="w-full md:w-56 shrink-0">
              <select
                value={selectedRegency}
                onChange={(e) => setSelectedRegency(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] font-medium focus:outline-none focus:border-[#1a3a34] cursor-pointer"
              >
                {regencies.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort by */}
            <div className="w-full md:w-44 shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] font-medium focus:outline-none focus:border-[#1a3a34] cursor-pointer"
              >
                <option value="popular">Paling Populer</option>
                <option value="rating">Rating Tertinggi</option>
                <option value="price-asc">Harga Terendah</option>
                <option value="price-desc">Harga Tertinggi</option>
              </select>
            </div>
          </div>

          {/* Category Tabs (Horizontal Scrollable) */}
          <div className="flex items-center gap-2 overflow-x-auto py-5 no-scrollbar">
            {displayedCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 sm:px-5 py-2 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? "bg-[#1a3a34] text-white shadow-sm"
                    : "bg-white text-[#575e5b] border border-[#e8e2d9] hover:border-[#1a3a34] hover:text-[#1a3a34]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Listing Grid */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 text-[12.5px] sm:text-[13px] text-[#575e5b]">
            <span>
              Menampilkan <strong className="text-[#1a3a34]">{filteredListings.length}</strong> hasil kurasi resmi
            </span>
            <button
              onClick={() => setIsMapModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1a3a34] hover:bg-[#122421] text-[#c29d59] hover:text-white text-[11.5px] font-semibold transition-all shadow-sm active:scale-95 shrink-0"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#c29d59]" />
              <span>Buka Mode Peta Kaldera</span>
            </button>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl border border-[#e8e2d9] overflow-hidden animate-pulse"
                >
                  <div className="h-52 sm:h-60 bg-[#e8e2d9]/60" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-3/4 bg-[#e8e2d9] rounded" />
                    <div className="h-4 w-full bg-[#e8e2d9]/70 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-[#e8e2d9] p-10 sm:p-14 text-center">
              <Compass className="w-10 h-10 text-[#c29d59] mx-auto mb-3" />
              <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34] mb-1.5">
                {listings.length === 0
                  ? "Belum Ada Destinasi Terdaftar"
                  : "Tidak Ada Destinasi yang Sesuai Filter"}
              </h3>
              <p className="text-[13px] text-[#575e5b] max-w-md mx-auto">
                {listings.length === 0
                  ? "Saat ini daftar destinasi wisata & layanan mitra sedang diperbarui oleh pengelola SINDAR TOBA."
                  : "Coba ubah kata kunci pencarian, kategori, atau pilihan kabupaten untuk melihat hasil lainnya."}
              </p>
              {(searchQuery || selectedCategory !== "Semua" || selectedRegency !== "Semua Kabupaten") && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("Semua");
                    setSelectedRegency("Semua Kabupaten");
                  }}
                  className="mt-4 px-5 py-2 rounded-full bg-[#1a3a34] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#122a25] transition-colors"
                >
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {filteredListings.map((item) => {
                const meta = parseDestinationMeta(item.tags, item.image);
                return (
                <div
                  key={item.id}
                  className="group bg-white rounded-2xl border border-[#e8e2d9] overflow-hidden flex flex-col justify-between hover:border-[#c29d59] hover:shadow-xl transition-all duration-300"
                >
                  <div className="relative h-52 sm:h-60 w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                    <div className="absolute top-3 left-3 right-24 flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/95 text-[#1a3a34] shadow-sm">
                        {item.category}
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
                      {item.status === "Nonaktif" ? (
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-amber-500 text-white shadow-sm">
                          Tutup Sementara
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-[#1a3a34]/90 text-[#c29d59] shadow-sm">
                          Pesan via Web
                        </span>
                      )}
                    </div>

                    <div className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-medium">
                      <Star className="w-3 h-3 fill-[#c29d59] text-[#c29d59]" />
                      <span>{item.rating}</span>
                      <span className="text-white/60 text-[10px]">({item.reviews})</span>
                    </div>

                    <div className="absolute bottom-3 left-3 flex items-center gap-1 text-white/95 text-[11.5px] font-medium">
                      <MapPin className="w-3.5 h-3.5 text-[#c29d59]" />
                      <span>{item.subregion}</span>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col flex-grow justify-between">
                    <div>
                      <h3 className="text-lg sm:text-[20px] font-semibold font-newsreader text-[#1a3a34] mb-2 leading-snug group-hover:text-[#b8653a] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-[13px] text-[#575e5b] line-clamp-2 leading-relaxed mb-4">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap gap-1.5 mb-5">
                        {meta.displayTags.map((tag, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-0.5 rounded-full bg-[#faf8f5] border border-[#e8e2d9] text-[10.5px] font-medium text-[#575e5b]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-[#e8e2d9]/60 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-[#575e5b] uppercase tracking-wider block">
                          {item.status === "Nonaktif" ? (
                            <span className="text-amber-700 font-bold">Nonaktif (Tutup)</span>
                          ) : (
                            "Mulai dari"
                          )}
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
                            <span className="text-[11px] font-normal text-[#575e5b]"> /{item.priceUnit}</span>
                          )}
                        </span>
                      </div>

                      <Link
                        href={`/destinasi/${item.id}`}
                        className="px-4 py-2 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11.5px] font-semibold tracking-wider uppercase transition-colors flex items-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <span>Lihat Detail</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {/* Interactive Discovery Map Preview Banner */}
          <div className="mt-12 sm:mt-16 bg-[#1a3a34] text-white rounded-3xl p-6 sm:p-10 lg:p-12 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8 shadow-xl">
            <div className="max-w-xl z-10 text-center md:text-left">
              <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#c29d59] tracking-widest uppercase block mb-1.5">
                Peta Kaldera Interaktif
              </span>
              <h3 className="font-newsreader text-xl sm:text-2xl md:text-3xl font-normal leading-snug mb-2 sm:mb-3">
                Jelajahi Sebaran Geosite & Sentra UMKM di Sekeliling Danau
              </h3>
              <p className="text-white/80 text-[13px] sm:text-[14px] leading-relaxed mb-6">
                Buka peta digital interaktif dengan titik koordinat terkurasi SINDAR TOBA untuk merencanakan rute pelayaran atau berkendara lingkar kaldera.
              </p>
              <button
                onClick={() => setIsMapModalOpen(true)}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] font-semibold text-[12px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md active:scale-95"
              >
                <MapIcon className="w-4 h-4" />
                <span>Buka Mode Peta Interaktif</span>
              </button>
            </div>

            <div
              onClick={() => setIsMapModalOpen(true)}
              className="w-full md:w-72 h-44 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-4 flex flex-col justify-center items-center text-center shrink-0 cursor-pointer hover:bg-white/15 transition-all group"
            >
              <MapPin className="w-8 h-8 text-[#c29d59] mb-2 animate-bounce group-hover:scale-110 transition-transform" />
              <span className="font-cinzel text-base font-semibold">16 Geosite UNESCO</span>
              <span className="text-[11.5px] text-white/70 mt-0.5">8 Kabupaten Kawasan Danau Toba</span>
              <span className="mt-2 text-[10px] text-[#c29d59] font-semibold uppercase tracking-wider group-hover:underline">
                Klik untuk Membuka Peta →
              </span>
            </div>
          </div>

          {/* Curated Concierge CTA Banner */}
          <div className="mt-6 sm:mt-8 bg-[#faf8f5] border border-[#e8e2d9] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 sm:gap-6 shadow-sm">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600/10 border border-emerald-600/30 flex items-center justify-center shrink-0">
                <MessageCircle className="w-6 h-6 text-emerald-700" />
              </div>
              <div>
                <h4 className="font-newsreader text-lg sm:text-xl font-semibold text-[#1a3a34]">
                  Butuh Rekomendasi Rute Khusus?
                </h4>
                <p className="text-[12.5px] sm:text-[13px] text-[#575e5b] mt-0.5">
                  Konsultasikan liburan Anda langsung bersama Tim Concierge Lokal SINDAR TOBA via WhatsApp.
                </p>
              </div>
            </div>

            <a
              href="https://wa.me/6281373517459?text=Halo%20Sindar%20Toba,%20saya%20ingin%20konsultasi%20wisata"
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-[12px] uppercase tracking-wider transition-colors shrink-0 shadow-sm flex items-center justify-center gap-2 active:scale-95 text-center"
            >
              <span>Chat WhatsApp Concierge</span>
            </a>
          </div>
        </section>
      </main>

      {/* Interactive Caldera Discovery Map Modal */}
      <CalderaMapModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
      />

      <Footer />
    </div>
  );
}