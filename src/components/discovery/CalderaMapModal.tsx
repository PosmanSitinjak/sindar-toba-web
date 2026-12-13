"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  MapPin,
  X,
  Navigation,
  Compass,
  ExternalLink,
  Star,
  Layers,
  Search,
  Filter,
  ChevronRight,
  Mountain,
  Landmark,
  ShoppingBag,
  Coffee,
  Car,
  Info,
} from "lucide-react";
import { CURATED_BY_ID } from "@/lib/curatedCatalog";

const RealCalderaMap = dynamic(() => import("./RealCalderaMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0d1b18] text-white gap-3 select-none">
      <div className="w-10 h-10 rounded-full border-2 border-[#c29d59] border-t-transparent animate-spin" />
      <span className="text-xs text-white/80 font-medium tracking-wide">
        Memuat Peta Topografi &amp; Satelit Kaldera Danau Toba...
      </span>
    </div>
  ),
});

export interface GeositeItem {
  id: string;
  curatedId: string;
  name: string;
  shortName: string;
  category: "Geosite Alam" | "Warisan Budaya" | "Kriya & Tenun" | "Kuliner & Kopi";
  regency: string;
  subregion: string;
  unescoNumber?: string;
  lat: number;
  lng: number;
  elevation: string;
  rating: number;
  reviews: number;
  image: string;
  description: string;
  highlight: string;
  ticketPrice: string;
  destinasiUrl: string;
}

interface CalderaSiteSpec {
  id: string;
  curatedId: string;
  shortName: string;
  nameOverride?: string;
  category: GeositeItem["category"];
  regency: string;
  unescoNumber?: string;
  lat: number;
  lng: number;
  elevation: string;
  highlight: string;
}

const CALDERA_SITE_SPECS: CalderaSiteSpec[] = [
  {
    id: "sipiso-piso",
    curatedId: "sipiso-piso",
    shortName: "Sipiso-piso",
    category: "Geosite Alam",
    regency: "Karo",
    unescoNumber: "01",
    lat: 2.9163,
    lng: 98.5194,
    elevation: "1.300 mdpl",
    highlight: "Air Terjun 120m Tebing Kaldera Utara Toba",
  },
  {
    id: "vhi-vhi-tongging",
    curatedId: "vhi-vhi-resto-tongging",
    shortName: "Vhi Vhi Tongging",
    category: "Kuliner & Kopi",
    regency: "Karo",
    lat: 2.8935,
    lng: 98.5262,
    elevation: "910 mdpl",
    highlight: "Restoran Terapung Teluk Tongging & Nila Arsik",
  },
  {
    id: "tao-silalahi",
    curatedId: "homestay-silalahi-iii-dairi",
    shortName: "Tao Silalahi",
    nameOverride: "Tao Silalahi & Homestay Desa Silalahi III",
    category: "Geosite Alam",
    regency: "Dairi",
    unescoNumber: "02",
    lat: 2.8012,
    lng: 98.5236,
    elevation: "915 mdpl",
    highlight: "Pesisir Utara Kaldera & Desa Wisata ADWI Dairi",
  },
  {
    id: "poda-coffee-dairi",
    curatedId: "poda-coffee-dairi-chocolate",
    shortName: "Poda Coffee",
    category: "Kuliner & Kopi",
    regency: "Dairi",
    lat: 2.7503,
    lng: 98.3114,
    elevation: "1.060 mdpl",
    highlight: "Roastery Kopi Sidikalang & Cokelat Artisan Dairi",
  },
  {
    id: "bukit-holbung",
    curatedId: "bukit-holbung",
    shortName: "Bukit Holbung",
    category: "Geosite Alam",
    regency: "Samosir",
    unescoNumber: "03",
    lat: 2.5483,
    lng: 98.6186,
    elevation: "1.200 mdpl",
    highlight: "Savana Kaldera 360° & Area Camping",
  },
  {
    id: "bukit-sibea-bea",
    curatedId: "bukit-sibea-bea",
    shortName: "Bukit Sibea-bea",
    category: "Geosite Alam",
    regency: "Samosir",
    unescoNumber: "04",
    lat: 2.5714,
    lng: 98.6321,
    elevation: "1.020 mdpl",
    highlight: "Jalan Berkelok Ikonik & Wisata Religi Kaldera",
  },
  {
    id: "pusuk-buhit",
    curatedId: "guide-pusuk-buhit-lorista",
    shortName: "Pusuk Buhit",
    nameOverride: "Pusuk Buhit & Jalur Budaya Sianjur Mula-Mula",
    category: "Warisan Budaya",
    regency: "Samosir",
    unescoNumber: "05",
    lat: 2.5975,
    lng: 98.6538,
    elevation: "1.972 mdpl",
    highlight: "Puncak Sakral Pusuk Buhit & Pendampingan Pemandu Lokal",
  },
  {
    id: "air-terjun-efrata",
    curatedId: "air-terjun-efrata",
    shortName: "Air Terjun Efrata",
    category: "Geosite Alam",
    regency: "Samosir",
    unescoNumber: "06",
    lat: 2.5892,
    lng: 98.6788,
    elevation: "1.080 mdpl",
    highlight: "Air Terjun Bertirai Lebar di Sosor Dolok Harian",
  },
  {
    id: "tepi-coffee-pangururan",
    curatedId: "tepi-coffee-pangururan",
    shortName: "Tepi Coffee",
    category: "Kuliner & Kopi",
    regency: "Samosir",
    lat: 2.6062,
    lng: 98.6989,
    elevation: "908 mdpl",
    highlight: "Kafe Spesialti & Pastry Dekat Waterfront Pangururan",
  },
  {
    id: "kampung-ulos-huta-raja",
    curatedId: "kampung-ulos-huta-raja",
    shortName: "Ulos Huta Raja",
    category: "Kriya & Tenun",
    regency: "Samosir",
    unescoNumber: "07",
    lat: 2.6347,
    lng: 98.6952,
    elevation: "910 mdpl",
    highlight: "Sentra Tenun Gedogan Ulos & Deretan Rumah Bolon",
  },
  {
    id: "pantai-parbaba",
    curatedId: "boatria-kayak-sup",
    shortName: "Pantai Parbaba",
    nameOverride: "Pantai Pasir Putih Parbaba & Watersport BoatRia",
    category: "Geosite Alam",
    regency: "Samosir",
    unescoNumber: "08",
    lat: 2.6602,
    lng: 98.7165,
    elevation: "905 mdpl",
    highlight: "Pantai Pasir Putih & Aktivitas Kayak / SUP Danau Toba",
  },
  {
    id: "huta-siallagan",
    curatedId: "huta-siallagan",
    shortName: "Huta Siallagan",
    category: "Warisan Budaya",
    regency: "Samosir",
    unescoNumber: "09",
    lat: 2.6792,
    lng: 98.8354,
    elevation: "910 mdpl",
    highlight: "Situs Megalitikum Kursi Batu Persidangan Ambarita",
  },
  {
    id: "desa-tomok",
    curatedId: "desa-tomok",
    shortName: "Desa Tomok",
    category: "Warisan Budaya",
    regency: "Samosir",
    unescoNumber: "10",
    lat: 2.6588,
    lng: 98.8654,
    elevation: "915 mdpl",
    highlight: "Makam Batu Raja Sidabutar & Tari Sigale-gale",
  },
  {
    id: "desa-sigapiton",
    curatedId: "homestay-sigapiton-toba",
    shortName: "Desa Sigapiton",
    category: "Geosite Alam",
    regency: "Simalungun",
    unescoNumber: "11",
    lat: 2.6164,
    lng: 98.9188,
    elevation: "912 mdpl",
    highlight: "Lembah Hijau Kaldera Ajibata & Homestay Warga",
  },
  {
    id: "taman-eden-100",
    curatedId: "taman-eden-100",
    shortName: "Taman Eden 100",
    category: "Geosite Alam",
    regency: "Toba",
    unescoNumber: "12",
    lat: 2.5679,
    lng: 99.0185,
    elevation: "1.150 mdpl",
    highlight: "Hutan Konservasi Flora Endemik & Air Terjun 7 Tingkat",
  },
  {
    id: "pizza-andaliman-balige",
    curatedId: "pizza-andaliman-balige",
    shortName: "Pizza Andaliman",
    category: "Kuliner & Kopi",
    regency: "Toba",
    unescoNumber: "13",
    lat: 2.3338,
    lng: 99.0645,
    elevation: "930 mdpl",
    highlight: "Pionir Kuliner Fusi Rempah Andaliman Khas Balige",
  },
  {
    id: "batikta-balige",
    curatedId: "batikta-balige",
    shortName: "Batikta Balige",
    category: "Kriya & Tenun",
    regency: "Toba",
    lat: 2.3264,
    lng: 99.0488,
    elevation: "935 mdpl",
    highlight: "Batik Motif Gorga Toba & Galeri Oleh-Oleh BOAN",
  },
  {
    id: "geosite-sipinsur",
    curatedId: "geosite-sipinsur",
    shortName: "Geosite Sipinsur",
    category: "Geosite Alam",
    regency: "Humbang Hasundutan",
    unescoNumber: "14",
    lat: 2.2536,
    lng: 98.9102,
    elevation: "1.213 mdpl",
    highlight: "Taman Hutan Pinus Menghadap Pulau Sibandang",
  },
  {
    id: "sitalbak-kopi-lintong",
    curatedId: "sitalbak-kopi-lintong",
    shortName: "Si Talbak Kopi",
    category: "Kuliner & Kopi",
    regency: "Humbang Hasundutan",
    unescoNumber: "15",
    lat: 2.2472,
    lng: 98.8789,
    elevation: "1.400 mdpl",
    highlight: "Koperasi Kopi Arabika Lintong Humbang Hasundutan",
  },
  {
    id: "lembah-bakkara",
    curatedId: "lembah-bakkara",
    shortName: "Lembah Bakkara",
    category: "Warisan Budaya",
    regency: "Humbang Hasundutan",
    unescoNumber: "16",
    lat: 2.2798,
    lng: 98.7981,
    elevation: "930 mdpl",
    highlight: "Lembah Sejarah Baktiraja & Mata Air Aek Sipangolu",
  },
  {
    id: "dame-ulos-tarutung",
    curatedId: "dame-ulos-tarutung",
    shortName: "Dame Ulos",
    category: "Kriya & Tenun",
    regency: "Tapanuli Utara",
    lat: 2.0221,
    lng: 98.9694,
    elevation: "990 mdpl",
    highlight: "Galeri Tenun Tangan Ulos Silindung Binaan KKI BI",
  },
];

function buildGeositesFromCatalog(): GeositeItem[] {
  return CALDERA_SITE_SPECS.map((spec) => {
    const entry = CURATED_BY_ID[spec.curatedId];
    return {
      id: spec.id,
      curatedId: spec.curatedId,
      shortName: spec.shortName,
      name: spec.nameOverride || entry?.title || spec.shortName,
      category: spec.category,
      regency: spec.regency,
      subregion: entry?.subregion || spec.regency,
      unescoNumber: spec.unescoNumber,
      lat: spec.lat,
      lng: spec.lng,
      elevation: spec.elevation,
      rating: entry?.rating ?? 4.8,
      reviews: entry?.reviews ?? 25,
      image: entry?.image || "/images/curated/danau-toba-kaldera.jpg",
      description: entry?.description || spec.highlight,
      highlight: spec.highlight,
      ticketPrice: entry?.priceDisplay || "Lihat detail di web",
      destinasiUrl: `/destinasi/${spec.curatedId}`,
    };
  });
}

export const GEOSITES_DATA: GeositeItem[] = buildGeositesFromCatalog();

export const CALDERA_ROUTES = [
  {
    id: "rute-samosir",
    title: "Jalur Lingkar Samosir: Desa Wisata & Savana Kaldera",
    duration: "1 Hari Penuh (7–8 Jam)",
    badge: "Favorit Wisatawan",
    distance: "128 km",
    theme: "Budaya Megalitikum, Tenun Ulos & Bentang Savana",
    stops: [
      { name: "Desa Tomok & Sidabutar Rental", type: "Sejarah & Sewa Motor" },
      { name: "Huta Siallagan (Ambarita)", type: "Situs Batu Persidangan" },
      { name: "Kampung Ulos Huta Raja", type: "Tenun Gedogan Tradisional" },
      { name: "Bukit Sibea-bea, Efrata & Holbung", type: "Panorama & Sunset Savana" },
    ],
    tips: "Dapat ditempuh dengan motor harian dari Sidabutar Rental (Tomok) atau Annas Rental (Tuktuk), lalu menginap di Hariara Pohan.",
  },
  {
    id: "rute-barat",
    title: "Jalur Kaldera Utara–Barat: Tongging, Silalahi & Samosir",
    duration: "2 Hari 1 Malam",
    badge: "Panorama Spektakuler",
    distance: "185 km",
    theme: "Air Terjun Kaldera, Tao Silalahi & Pendakian",
    stops: [
      { name: "Air Terjun Sipiso-piso & Vhi Vhi Resto", type: "Kaldera Utara Tongging" },
      { name: "Desa Wisata Silalahi III (Tao Silalahi)", type: "Homestay Tepi Danau" },
      { name: "Pusuk Buhit (Guide Lokal Terkurasi)", type: "Trekking & Sejarah Batak" },
      { name: "Lembah Bakkara & Aek Sipangolu", type: "Mata Air & Sejarah Baktiraja" },
    ],
    tips: "Siapkan kendaraan prima untuk jalur berkelok Tongging–Tele dan reservasi pemandu Pusuk Buhit langsung di web SINDAR TOBA.",
  },
  {
    id: "rute-selatan",
    title: "Jalur Selatan: Sipinsur, Kopi Lintong & Balige UMKM",
    duration: "1 Hari (6 Jam)",
    badge: "Kopi, Tenun & Kuliner",
    distance: "95 km",
    theme: "Koperasi Kopi, Hutan Pinus & Pusat Oleh-Oleh",
    stops: [
      { name: "Geosite Sipinsur (Paranginan)", type: "Hutan Pinus & Pulau Sibandang" },
      { name: "Si Talbak Coffee (Lintong Humbahas)", type: "Cupping & Belanja Kopi Arabika" },
      { name: "Desa Wisata Meat (Hasian Homestay)", type: "Pesisir Tenun Ulos" },
      { name: "Pizza Andaliman, Batikta & BOAN Balige", type: "Kuliner & Oleh-Oleh Terkurasi" },
    ],
    tips: "Rute ideal di hari kepulangan menuju Bandara Silangit bersama layanan antar-jemput Traveltoba yang bisa dipesan lewat web.",
  },
];

interface CalderaMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialGeositeId?: string;
}

export default function CalderaMapModal({
  isOpen,
  onClose,
  initialGeositeId,
}: CalderaMapModalProps) {
  const [activeTab, setActiveTab] = useState<"map" | "list" | "routes">("map");
  const [selectedCategory, setSelectedCategory] = useState<string>("Semua");
  const [selectedRegency, setSelectedRegency] = useState<string>("Semua Kabupaten");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedGeosite, setSelectedGeosite] = useState<GeositeItem | null>(() => {
    if (initialGeositeId) {
      return (
        GEOSITES_DATA.find(
          (g) => g.id === initialGeositeId || g.curatedId === initialGeositeId
        ) || GEOSITES_DATA[4]
      );
    }
    return GEOSITES_DATA[4]; // Bukit Holbung default
  });

  const categories = [
    "Semua",
    "Geosite Alam",
    "Warisan Budaya",
    "Kriya & Tenun",
    "Kuliner & Kopi",
  ];

  const regencies = [
    "Semua Kabupaten",
    "Samosir",
    "Toba",
    "Humbang Hasundutan",
    "Simalungun",
    "Karo",
    "Dairi",
    "Tapanuli Utara",
  ];

  const filteredGeosites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GEOSITES_DATA.filter((item) => {
      const matchCategory =
        selectedCategory === "Semua" || item.category === selectedCategory;
      const matchRegency =
        selectedRegency === "Semua Kabupaten" ||
        item.regency.toLowerCase().includes(selectedRegency.toLowerCase());
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.subregion.toLowerCase().includes(q) ||
        item.regency.toLowerCase().includes(q) ||
        item.highlight.toLowerCase().includes(q);
      return matchCategory && matchRegency && matchSearch;
    });
  }, [selectedCategory, selectedRegency, searchQuery]);

  // Keep selectedGeosite synced with active filters
  useEffect(() => {
    if (filteredGeosites.length === 0) {
      setSelectedGeosite(null);
      return;
    }
    if (!selectedGeosite || !filteredGeosites.some((g) => g.id === selectedGeosite.id)) {
      setSelectedGeosite(filteredGeosites[0]);
    }
  }, [filteredGeosites, selectedGeosite]);

  if (!isOpen) return null;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "Geosite Alam":
        return <Mountain className="w-3.5 h-3.5 text-emerald-400" />;
      case "Warisan Budaya":
        return <Landmark className="w-3.5 h-3.5 text-amber-400" />;
      case "Kriya & Tenun":
        return <ShoppingBag className="w-3.5 h-3.5 text-rose-400" />;
      case "Kuliner & Kopi":
        return <Coffee className="w-3.5 h-3.5 text-orange-400" />;
      default:
        return <MapPin className="w-3.5 h-3.5 text-[#c29d59]" />;
    }
  };

  const resetFilters = () => {
    setSelectedCategory("Semua");
    setSelectedRegency("Semua Kabupaten");
    setSearchQuery("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-[#122421] border border-[#c29d59]/30 text-white w-full max-w-6xl h-[92vh] max-h-[880px] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden relative">
        {/* Top Header Bar */}
        <div className="bg-[#1a3a34] border-b border-[#c29d59]/20 px-4 sm:px-6 py-3 sm:py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#c29d59]/15 border border-[#c29d59]/40 flex items-center justify-center text-[#c29d59] shrink-0">
                <Compass className="w-5 h-5 animate-spin-slow" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-newsreader text-base sm:text-xl font-medium text-white tracking-wide whitespace-nowrap">
                    Peta Digital Kaldera Danau Toba
                  </h2>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#c29d59]/20 border border-[#c29d59]/40 text-[#c29d59] uppercase tracking-wider whitespace-nowrap">
                    UNESCO Global Geopark
                  </span>
                </div>
                <p className="text-[11px] sm:text-[12px] text-white/70 truncate">
                  {GEOSITES_DATA.length} Titik Kaldera &amp; Sentra UMKM Terkurasi · 7 Kabupaten Sekeliling Danau
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="lg:hidden w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0"
              title="Tutup Peta"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mode Switch Tabs & Desktop Close */}
          <div className="flex items-center justify-between lg:justify-end gap-2">
            <div className="flex items-center bg-black/40 p-1 rounded-xl border border-white/10 text-[11px] sm:text-[12px] overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab("map")}
                className={`px-3 py-1.5 rounded-lg transition-all font-medium flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "map"
                    ? "bg-[#c29d59] text-[#1a3a34] shadow-sm font-semibold"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>Peta Interaktif</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("list")}
                className={`px-3 py-1.5 rounded-lg transition-all font-medium flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "list"
                    ? "bg-[#c29d59] text-[#1a3a34] shadow-sm font-semibold"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Katalog ({filteredGeosites.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("routes")}
                className={`px-3 py-1.5 rounded-lg transition-all font-medium flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "routes"
                    ? "bg-[#c29d59] text-[#1a3a34] shadow-sm font-semibold"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>Rute Rekomendasi</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="hidden lg:flex w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 items-center justify-center text-white/80 hover:text-white transition-colors shrink-0"
              title="Tutup Peta"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter & Search Ribbon */}
        <div className="bg-[#152e2a] border-b border-white/10 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-white/50 text-[11px] uppercase tracking-wider font-semibold mr-1 flex items-center gap-1 shrink-0">
              <Filter className="w-3 h-3 text-[#c29d59]" /> Filter:
            </span>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? "bg-[#c29d59] text-[#1a3a34] font-semibold shadow-sm"
                    : "bg-white/5 border border-white/10 text-white/80 hover:bg-white/10"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-grow sm:w-52">
              <Search className="w-3.5 h-3.5 text-white/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari geosite atau kabupaten..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-[11.5px] text-white placeholder-white/40 focus:outline-none focus:border-[#c29d59]"
              />
            </div>

            <select
              value={selectedRegency}
              onChange={(e) => setSelectedRegency(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-[11.5px] text-white focus:outline-none focus:border-[#c29d59] cursor-pointer"
            >
              {regencies.map((r) => (
                <option key={r} value={r} className="bg-[#122421] text-white">
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 relative overflow-hidden bg-[#0d1b18]">
          {activeTab === "map" && (
            <div className="w-full h-full relative flex flex-col md:flex-row overflow-hidden">
              {/* Real GIS Interactive Map Canvas */}
              <div className="flex-1 min-h-[260px] h-full relative overflow-hidden">
                <RealCalderaMap
                  geosites={filteredGeosites}
                  selectedGeosite={selectedGeosite}
                  onSelectGeosite={(site) => setSelectedGeosite(site)}
                />
              </div>

              {/* Selected Geosite Interactive Detail Panel */}
              {selectedGeosite ? (
                <div className="w-full md:w-80 lg:w-96 bg-[#152e2a] border-t md:border-t-0 md:border-l border-[#c29d59]/30 p-4 sm:p-5 flex flex-col justify-between overflow-y-auto shrink-0 z-20 shadow-2xl max-h-[46vh] md:max-h-full">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#c29d59]/20 border border-[#c29d59]/50 text-[#c29d59] uppercase tracking-wider flex items-center gap-1">
                        {getCategoryIcon(selectedGeosite.category)}
                        {selectedGeosite.category}
                      </span>
                      {selectedGeosite.unescoNumber && (
                        <span className="text-[10px] font-semibold text-white/60 tracking-wider">
                          UNESCO #{selectedGeosite.unescoNumber}
                        </span>
                      )}
                    </div>

                    <div className="relative h-32 sm:h-36 w-full rounded-xl overflow-hidden mb-3 border border-white/10 bg-black/30">
                      <img
                        src={selectedGeosite.image}
                        alt={selectedGeosite.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-sm text-white text-[11px]">
                        <Star className="w-3 h-3 fill-[#c29d59] text-[#c29d59]" />
                        <span className="font-semibold">{selectedGeosite.rating}</span>
                        <span className="text-white/65 text-[10px]">
                          ({selectedGeosite.reviews} ulasan)
                        </span>
                      </div>
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#1a3a34]/85 backdrop-blur-sm text-[#c29d59] text-[10.5px] font-medium border border-[#c29d59]/30">
                        {selectedGeosite.elevation}
                      </div>
                    </div>

                    <h3 className="font-newsreader text-lg font-medium text-white mb-1 leading-snug">
                      {selectedGeosite.name}
                    </h3>
                    <div className="flex items-center gap-1 text-[11.5px] text-[#c29d59] mb-2.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{selectedGeosite.subregion}</span>
                    </div>

                    <div className="bg-black/30 border border-white/10 rounded-xl p-2.5 mb-2.5 text-[11.5px]">
                      <span className="text-[#c29d59] font-semibold block text-[10px] uppercase tracking-wider mb-0.5">
                        Keunikan Geologis &amp; Budaya:
                      </span>
                      <p className="text-white/90 leading-relaxed font-medium">
                        {selectedGeosite.highlight}
                      </p>
                    </div>

                    <p className="text-[12px] text-white/75 leading-relaxed mb-3 line-clamp-3">
                      {selectedGeosite.description}
                    </p>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] mb-3">
                      <div>
                        <span className="text-white/50 block text-[9.5px] uppercase">
                          Koordinat GPS
                        </span>
                        <span className="font-mono text-white/90">
                          {selectedGeosite.lat.toFixed(4)}°, {selectedGeosite.lng.toFixed(4)}°
                        </span>
                      </div>
                      <div>
                        <span className="text-white/50 block text-[9.5px] uppercase">
                          Retribusi / Tarif
                        </span>
                        <span className="font-semibold text-[#c29d59] line-clamp-1">
                          {selectedGeosite.ticketPrice}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                    <Link
                      href={selectedGeosite.destinasiUrl}
                      onClick={onClose}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] font-semibold text-[12px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-md active:scale-95 text-center"
                    >
                      <span>Lihat Halaman Destinasi</span>
                      <ChevronRight className="w-4 h-4" />
                    </Link>

                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedGeosite.lat},${selectedGeosite.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[11.5px] font-medium transition-colors flex items-center justify-center gap-2 border border-white/15"
                    >
                      <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Buka Rute Navigasi Google Maps</span>
                      <ExternalLink className="w-3 h-3 text-white/50" />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="w-full md:w-80 lg:w-96 bg-[#152e2a] border-t md:border-t-0 md:border-l border-[#c29d59]/30 p-6 flex flex-col items-center justify-center text-center gap-3">
                  <p className="text-sm text-white/80">
                    Tidak ada titik kaldera yang cocok dengan filter pencarian Anda.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 rounded-xl bg-[#c29d59] text-[#1a3a34] text-xs font-bold uppercase tracking-wider"
                  >
                    Reset Filter
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === "list" && (
            <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
              <div className="max-w-5xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <h3 className="font-newsreader text-xl font-normal text-white">
                    Daftar Geosite &amp; Sentra UMKM Terkurasi ({filteredGeosites.length})
                  </h3>
                  <span className="text-[12px] text-white/60">
                    Data tersinkron langsung dengan katalog resmi SINDAR TOBA
                  </span>
                </div>

                {filteredGeosites.length === 0 ? (
                  <div className="bg-[#152e2a] border border-white/10 rounded-2xl p-8 text-center">
                    <p className="text-sm text-white/80 mb-3">
                      Tidak ditemukan titik lokasi untuk filter yang dipilih.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-4 py-2 rounded-xl bg-[#c29d59] text-[#1a3a34] text-xs font-bold uppercase tracking-wider"
                    >
                      Tampilkan Semua ({GEOSITES_DATA.length})
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredGeosites.map((site) => (
                      <div
                        key={site.id}
                        className="bg-[#152e2a] border border-white/10 hover:border-[#c29d59] rounded-2xl p-4 flex flex-col justify-between transition-all group"
                      >
                        <div>
                          <div className="relative h-32 w-full rounded-xl overflow-hidden mb-3 bg-black/40">
                            <img
                              src={site.image}
                              alt={site.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-[#1a3a34]/90 text-[#c29d59] border border-[#c29d59]/40 uppercase">
                              {site.category}
                            </span>
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-mono">
                              {site.elevation}
                            </span>
                          </div>

                          <h4 className="font-newsreader text-base font-semibold text-white mb-1 group-hover:text-[#c29d59] transition-colors">
                            {site.name}
                          </h4>
                          <div className="flex items-center gap-1 text-[11px] text-[#c29d59] mb-2">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>{site.subregion}</span>
                          </div>

                          <p className="text-[11.5px] text-white/70 line-clamp-2 leading-relaxed mb-3">
                            {site.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#c29d59] leading-snug">
                            {site.ticketPrice}
                          </span>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedGeosite(site);
                                setActiveTab("map");
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10.5px] font-medium transition-colors"
                              title="Lihat di Peta"
                            >
                              Peta
                            </button>
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                              title="Navigasi Google Maps"
                            >
                              <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                            </a>

                            <Link
                              href={site.destinasiUrl}
                              onClick={onClose}
                              className="px-3 py-1.5 rounded-lg bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] font-semibold text-[11px] uppercase tracking-wider transition-colors"
                            >
                              Detail
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "routes" && (
            <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
              <div className="max-w-4xl mx-auto">
                <div className="mb-6 text-center sm:text-left">
                  <span className="text-[11px] font-semibold text-[#c29d59] tracking-widest uppercase block mb-1">
                    Itinerary Resmi Kaldera
                  </span>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-normal text-white">
                    3 Rute Perjalanan Tematik Mengelilingi Danau Toba
                  </h3>
                  <p className="text-[12.5px] text-white/70 mt-1">
                    Rute kurasi tim SINDAR TOBA dan pemandu lokal untuk eksplorasi darat dan kawasan Danau Toba.
                  </p>
                </div>

                <div className="space-y-6">
                  {CALDERA_ROUTES.map((route, idx) => (
                    <div
                      key={route.id}
                      className="bg-[#152e2a] border border-[#c29d59]/30 rounded-2xl p-5 sm:p-6 shadow-lg"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#c29d59] text-[#1a3a34] uppercase tracking-wider">
                              Rute #{idx + 1} • {route.badge}
                            </span>
                            <span className="text-[11px] text-white/60">
                              {route.distance}
                            </span>
                          </div>
                          <h4 className="font-newsreader text-lg sm:text-xl font-medium text-white">
                            {route.title}
                          </h4>
                          <span className="text-[12px] text-[#c29d59] block mt-0.5">
                            Tema: {route.theme}
                          </span>
                        </div>

                        <div className="px-3.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-center shrink-0">
                          <span className="text-[10px] text-white/60 uppercase block">Durasi</span>
                          <span className="text-[13px] font-semibold text-white">
                            {route.duration}
                          </span>
                        </div>
                      </div>

                      <div className="bg-black/30 rounded-xl p-4 border border-white/10 mb-4">
                        <span className="text-[11px] font-semibold text-white/80 uppercase tracking-wider block mb-3">
                          Titik Singgah Utama:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                          {route.stops.map((stop, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex items-start gap-2.5 text-[12px] bg-white/5 p-2.5 rounded-lg border border-white/10"
                            >
                              <div className="w-5 h-5 rounded-full bg-[#c29d59] text-[#1a3a34] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                {sIdx + 1}
                              </div>
                              <div>
                                <span className="font-medium text-white block leading-tight">
                                  {stop.name}
                                </span>
                                <span className="text-[10.5px] text-white/60 leading-tight block mt-0.5">
                                  {stop.type}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-white/10 text-[11.5px]">
                        <div className="flex items-center gap-2 text-white/70">
                          <Info className="w-4 h-4 text-[#c29d59] shrink-0" />
                          <span>
                            <strong>Tips Perjalanan:</strong> {route.tips}
                          </span>
                        </div>

                        <Link
                          href="/rencana-perjalanan"
                          onClick={onClose}
                          className="px-4 py-2 rounded-xl bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] font-semibold text-[11px] uppercase tracking-wider transition-colors shrink-0 flex items-center gap-1.5"
                        >
                          <span>Susun di Rencana Perjalanan</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
