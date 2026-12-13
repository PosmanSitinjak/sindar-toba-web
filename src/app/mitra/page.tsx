"use client";

import React, { useEffect, useMemo, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import { ArrowRight, MapPin, ShieldCheck, ShoppingBag } from "lucide-react";
import { CURATED_BY_ID, CURATED_CATALOG } from "@/lib/curatedCatalog";
import { Destination, fetchDestinations } from "@/lib/destinations";
import { getPartnerCatalog, inferBookingKind } from "@/lib/partnerCatalog";

type DirectoryFilter =
  | "Semua"
  | "UMKM"
  | "Restoran & Kuliner"
  | "Rental & Transportasi"
  | "Tempat Wisata"
  | "Homestay";

export default function MitraPage() {
  const [selectedFilter, setSelectedFilter] = useState<DirectoryFilter>("Semua");
  const [dynamicDestinations, setDynamicDestinations] = useState<Destination[] | null>(null);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      try {
        const list = await fetchDestinations();
        if (active && Array.isArray(list) && list.length > 0) {
          setDynamicDestinations(list.filter((d) => d.status !== "Nonaktif"));
        }
      } catch {
        // Ignore network errors, fallback to curated
      }
    };
    sync();
    window.addEventListener("sindar_mitra_listing_status_changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      active = false;
      window.removeEventListener("sindar_mitra_listing_status_changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const filterTabs: DirectoryFilter[] = [
    "Semua",
    "UMKM",
    "Restoran & Kuliner",
    "Rental & Transportasi",
    "Tempat Wisata",
    "Homestay",
  ];

  const enrichedPartners = useMemo(() => {
    if (dynamicDestinations && dynamicDestinations.length > 0) {
      return dynamicDestinations.map((dest) => {
        const curated = CURATED_BY_ID[dest.id];
        const numericPrice =
          parseInt(String(dest.price || "").replace(/\D/g, ""), 10) || 0;
        const catalog = getPartnerCatalog({
          id: dest.id,
          title: dest.title,
          prdGroup: curated?.prdGroup,
          category: dest.category,
          basePrice: numericPrice,
          priceUnit: dest.priceUnit,
          highlights: dest.facilities,
          description: dest.description,
          tags: dest.tags,
        });
        return {
          entry: {
            id: dest.id,
            title: dest.title,
            category: dest.category,
            prdGroup: curated?.prdGroup || "",
            subregion: dest.subregion,
            image: dest.image,
            priceDisplay:
              dest.priceDisplay ||
              (numericPrice > 0
                ? `Rp ${numericPrice.toLocaleString("id-ID")} / ${dest.priceUnit}`
                : "Gratis / Konfirmasi"),
          },
          catalog,
        };
      });
    }

    return CURATED_CATALOG.map((entry) => {
      const catalog = getPartnerCatalog({
        id: entry.id,
        title: entry.title,
        prdGroup: entry.prdGroup,
        category: entry.category,
        basePrice: entry.price,
        priceUnit: entry.priceUnit,
        highlights: entry.facilities,
        description: entry.description,
        halalStatus: entry.halalStatus,
      });
      return { entry, catalog };
    });
  }, [dynamicDestinations]);

  const filteredPartners = useMemo(() => {
    if (selectedFilter === "Semua") return enrichedPartners;
    return enrichedPartners.filter(({ entry, catalog }) => {
      const kind = inferBookingKind({
        id: entry.id,
        prdGroup: entry.prdGroup,
        category: entry.category,
        title: entry.title,
      });
      if (selectedFilter === "UMKM") return kind === "umkm";
      if (selectedFilter === "Restoran & Kuliner") return kind === "kuliner";
      if (selectedFilter === "Rental & Transportasi") {
        return (
          catalog.meta.kind === "rental_mobil" ||
          catalog.meta.kind === "rental_motor" ||
          kind === "aktivitas"
        );
      }
      if (selectedFilter === "Tempat Wisata") return kind === "wisata";
      if (selectedFilter === "Homestay") return kind === "homestay";
      return true;
    });
  }, [enrichedPartners, selectedFilter]);

  const steps = [
    {
      step: "01",
      title: "Isi Formulir Pendaftaran",
      desc: "Lengkapi data usaha, legalitas (NIB/KTP), dan informasi rekening bank untuk pencairan.",
    },
    {
      step: "02",
      title: "Verifikasi Kurasi SINDAR TOBA",
      desc: "Tim kurasi memvalidasi kelayakan layanan, transparansi harga, dan standar kenyamanan tamu.",
    },
    {
      step: "03",
      title: "Terbitkan Listing Layanan",
      desc: "Pasang foto properti, atur kuota tiket harian, dan terima reservasi wisatawan secara otomatis.",
    },
    {
      step: "04",
      title: "Terima Pembayaran Langsung",
      desc: "Hasil penjualan ditransfer ke rekening bank Anda dengan rincian pembukuan transparan.",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5]">
      <Navbar />

      <main className="flex-grow">
        {/* Hero Section */}
        <section className="bg-[#1a3a34] text-white pt-12 pb-16 sm:pt-16 sm:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#c29d59]/30 relative overflow-hidden">
          <div className="max-w-[1280px] mx-auto relative z-10 flex flex-col items-center text-center">
            <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#c29d59] tracking-[2px] sm:tracking-[2.75px] uppercase mb-2 sm:mb-3">
              Portal Ekosistem Kemitraan
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-newsreader font-normal text-white max-w-3xl leading-tight mb-3 sm:mb-4">
              Bermitra Bersama SINDAR TOBA
            </h1>
            <p className="text-white/80 text-[13px] sm:text-[15px] max-w-2xl leading-relaxed mb-6 sm:mb-8 px-2">
              Wadah resmi pelaku pariwisata kaldera Danau Toba untuk menjangkau wisatawan berkualitas,
              meningkatkan omzet usaha, dan menjaga kelestarian warisan budaya Batak.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto px-4">
              <Link
                href="/mitra/daftar"
                className="px-7 py-3 rounded-full bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] font-semibold text-[12.5px] uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95 text-center"
              >
                <span>Daftar Sebagai Mitra</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/mitra/login"
                className="px-6 py-3 rounded-full border border-white/30 hover:border-white text-white font-medium text-[12.5px] uppercase tracking-wider transition-colors text-center"
              >
                Login Akun Mitra
              </Link>
            </div>
          </div>
        </section>

        {/* 4 Steps How It Works */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
            <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#b8653a] tracking-widest uppercase block mb-1">
              Alur Mudah & Transparan
            </span>
            <h2 className="font-newsreader text-2xl sm:text-3xl font-semibold text-[#1a3a34]">
              4 Langkah Menjadi Mitra Resmi Kaldera
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {steps.map((st, idx) => (
              <div
                key={idx}
                className="bg-white border border-[#e8e2d9] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <span className="font-cinzel text-2xl sm:text-3xl font-bold text-[#c29d59] block mb-2 sm:mb-3">
                    {st.step}
                  </span>
                  <h3 className="font-newsreader text-lg sm:text-xl font-semibold text-[#1a3a34] mb-2 leading-snug">
                    {st.title}
                  </h3>
                  <p className="text-[12.5px] sm:text-[13px] text-[#575e5b] leading-relaxed">
                    {st.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Verification Standards Banner */}
          <div className="mt-12 sm:mt-16 bg-[#f2ede5] border border-[#e8e2d9] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#e8e2d9] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6 text-[#c29d59]" />
              </div>
              <div>
                <h4 className="font-newsreader text-lg sm:text-xl font-semibold text-[#1a3a34]">
                  Standar Mutu Layanan SINDAR TOBA
                </h4>
                <p className="text-[12.5px] sm:text-[13px] text-[#575e5b] mt-0.5">
                  Setiap mitra mendapatkan lencana resmi & pendampingan tata kelola pariwisata berstandar nasional.
                </p>
              </div>
            </div>

            <Link
              href="/mitra/daftar"
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#1a3a34] text-white font-semibold text-[12px] uppercase tracking-wider transition-colors shrink-0 text-center"
            >
              Mulai Pendaftaran Gratis
            </Link>
          </div>
        </section>

        {/* Direktori & Katalog Usaha Mitra Terkurasi */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
          <div className="flex flex-col gap-5 mb-8">
            <div>
              <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#b8653a] tracking-widest uppercase block mb-1">
                Katalog Langsung Tiap Mitra
              </span>
              <h2 className="font-newsreader text-2xl sm:text-3xl font-semibold text-[#1a3a34]">
                Jelajahi Katalog &amp; Pesan Sesuai Jenis Usaha
              </h2>
              <p className="text-[13px] text-[#575e5b] mt-1 max-w-2xl">
                Pilih mitra untuk melihat daftar produk UMKM, menu restoran, armada rental mobil/motor, hingga tiket wisata resmi.
              </p>
            </div>

            <div className="flex items-center sm:flex-wrap gap-1.5 bg-[#f2ede5] border border-[#e8e2d9] p-1.5 rounded-full sm:rounded-2xl overflow-x-auto no-scrollbar max-w-full self-start">
              {filterTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSelectedFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all ${
                    selectedFilter === tab
                      ? "bg-[#1a3a34] text-white shadow-sm"
                      : "text-[#575e5b] hover:text-[#1a3a34]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredPartners.map(({ entry, catalog }) => (
              <div
                key={entry.id}
                className="bg-white border border-[#e8e2d9] hover:border-[#c29d59] rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-stone-100 overflow-hidden">
                    <img
                      src={entry.image}
                      alt={entry.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[#1a3a34] text-[10px] font-bold uppercase tracking-wider shadow-sm">
                      {entry.category}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#1a3a34]/90 text-[#c29d59] text-[10px] font-bold uppercase tracking-wider">
                      {catalog.items.length} Pilihan
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#575e5b]">
                      <MapPin className="w-3.5 h-3.5 text-[#c29d59] shrink-0" />
                      <span className="truncate">{entry.subregion}</span>
                    </div>
                    <h3 className="font-newsreader text-lg font-semibold text-[#1a3a34] leading-snug line-clamp-2">
                      {entry.title}
                    </h3>
                    <div className="bg-[#faf8f5] border border-[#e8e2d9]/70 rounded-xl p-2.5 space-y-1 text-[11.5px] text-[#575e5b]">
                      {catalog.items.slice(0, 2).map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-[#2c3531]">{it.name}</span>
                          <span className="font-semibold text-[#1a3a34] shrink-0">
                            {it.price > 0
                              ? `Rp ${it.price.toLocaleString("id-ID")}`
                              : "Gratis"}
                          </span>
                        </div>
                      ))}
                      {catalog.items.length > 2 && (
                        <span className="text-[10.5px] text-[#b8653a] font-semibold block pt-0.5">
                          +{catalog.items.length - 2} pilihan lainnya di halaman detail
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-[#e8e2d9]/60 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-[#575e5b] block">Tarif</span>
                    <span className="text-[12.5px] font-bold text-[#1a3a34]">
                      {entry.priceDisplay}
                    </span>
                  </div>

                  <Link
                    href={`/destinasi/${entry.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-semibold uppercase tracking-wider transition-colors shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#c29d59]" />
                    <span>Katalog &amp; Pesan</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}