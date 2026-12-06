import React from "react";
import Link from "next/link";
import { ShoppingBag, ShieldCheck } from "lucide-react";

export default function CulinarySection() {
  const products = [
    {
      id: "sitalbak-kopi-lintong",
      name: "Si Talbak Coffee — Kopi Arabika Lintong (250g – 1kg)",
      category: "UMKM & Kopi Lokal",
      producer: "Koperasi Kopi Lintong Humbang Hasundutan",
      price: "Rp 35.000 – Rp 400.000",
      image: "/images/destinations/kopi-lintong.jpg",
      photoVerified: true,
      notes: "Kopi Arabika Lintong kemasan 250g–1kg & kedai cupping (±40 mnt dari Silangit)",
      href: "/destinasi/sitalbak-kopi-lintong",
    },
    {
      id: "kampung-ulos-huta-raja",
      name: "Kain Tenun Gedogan Kampung Ulos Huta Raja",
      category: "Sentra Tenun Ulos",
      producer: "Penenun Lokal Lumban Suhi-Suhi Toruan, Samosir",
      price: "Rp 75.000 – jutaan",
      image: "/images/destinations/tenun-ulos.jpg",
      photoVerified: true,
      notes: "Selendang & Ulos adat (Ragidup, Sibolang) ditenun langsung di pelataran Rumah Bolon",
      href: "/destinasi/kampung-ulos-huta-raja",
    },
    {
      id: "batikta-balige",
      name: "Busana Etnik Gorga & Ulos — Batikta Balige",
      category: "Fashion Etnik Batak",
      producer: "Batikta Balige (Jl. Lintas Sumatera KM 2, Toba)",
      price: "Rp 150.000 – Rp 500.000+",
      image: "/images/curated/batikta-balige.jpg",
      photoVerified: true,
      notes: "Batik motif Gorga, jaket, & kemeja etnik khas Toba satu kawasan dengan BOAN",
      href: "/destinasi/batikta-balige",
    },
    {
      id: "pizza-andaliman-balige",
      name: "Pizza Andaliman Khas Batak — Balige",
      category: "Kuliner Ikonik (Halal)",
      producer: "Pizza Andaliman (Jl. Tarutung KM 1, Balige)",
      price: "Rp 35.000 – Rp 65.000",
      image: "/images/placeholders/needs-verification.svg",
      photoVerified: false,
      notes: "Pizza tipis fusi rempah andaliman khas Batak · Foto asli menantikan unggahan mitra",
      href: "/destinasi/pizza-andaliman-balige",
    },
  ];

  return (
    <section className="w-full bg-[#f8f6f2] border-b border-[#e8e2d9] py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-8 sm:gap-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
          <div className="max-w-2xl">
            <span className="font-cinzel text-[11px] font-semibold text-[#c29d59] tracking-[2px] sm:tracking-[2.75px] uppercase">
              UMKM & Kuliner Lokal Terkurasi
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-newsreader text-[#1a3a34] mt-1.5 tracking-tight">
              Karya Pengrajin & Cita Rasa Asli Danau Toba
            </h2>
            <p className="text-[13px] sm:text-[14px] text-[#575e5b] font-normal leading-relaxed mt-1">
              Terhubung langsung dengan koperasi petani, kelompok penenun ulos, dan pelaku UMKM pangan lokal di 8 kabupaten lingkar Danau Toba.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11.5px] sm:text-[12px] text-[#1a3a34] bg-white px-3.5 py-1.5 rounded-full border border-[#e8e2d9] shadow-sm self-start md:self-end">
            <ShieldCheck className="w-4 h-4 text-[#c29d59] shrink-0" />
            <span className="font-medium">Data Terkurasi Riset Lapangan SINDAR TOBA</span>
          </div>
        </div>

        {/* Product Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {products.map((item) => (
            <div
              key={item.id}
              className="group bg-white rounded-2xl border border-[#e8e2d9] overflow-hidden flex flex-col justify-between hover:border-[#b8653a] hover:shadow-xl transition-all duration-300"
            >
              <div className="relative h-52 sm:h-56 w-full bg-[#f2ede5] overflow-hidden">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/95 text-[#1a3a34] shadow-sm">
                    {item.category}
                  </span>
                  {!item.photoVerified && (
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-amber-600 text-white shadow-sm">
                      Perlu Verifikasi Foto
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-5 flex flex-col flex-grow justify-between">
                <div>
                  <span className="text-[11px] text-[#575e5b] block mb-1">
                    {item.producer}
                  </span>
                  <h3 className="font-newsreader text-base sm:text-[18px] font-semibold text-[#1a3a34] mb-1.5 leading-snug group-hover:text-[#b8653a] transition-colors line-clamp-2">
                    {item.name}
                  </h3>
                  <p className="text-[11px] text-[#575e5b] bg-[#faf8f5] p-2 rounded-lg border border-[#e8e2d9]/60 mb-3 leading-relaxed">
                    {item.notes}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#e8e2d9]/60 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-[#575e5b] block">Kisaran Harga</span>
                    <span className="text-[13.5px] sm:text-[14px] font-bold text-[#1a3a34]">
                      {item.price}
                    </span>
                  </div>

                  <Link
                    href={item.href}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a3a34] hover:bg-[#b8653a] text-white text-[11px] font-semibold tracking-wider uppercase transition-colors active:scale-95 shadow-sm shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Detail</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
