import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Instagram, MessageCircle, ShieldCheck } from "lucide-react";
import { SITE_CONFIG } from "@/lib/config";

export default function Footer() {
  return (
    <footer className="w-full bg-[#132a25] text-white pt-14 sm:pt-16 pb-12 px-4 sm:px-6 lg:px-8 border-t border-[#c29d59]/30">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-10 sm:gap-12">
        {/* Top Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 sm:gap-10 pb-10 sm:pb-12 border-b border-white/10">
          {/* Brand Info */}
          <div className="sm:col-span-2 flex flex-col gap-4">
            <Link href="/" className="flex items-center gap-3.5 group">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-1.5 shadow-md flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-105 transition-all">
                <Image
                  src="/logo.png"
                  alt="SINDAR TOBA"
                  width={64}
                  height={64}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-cinzel text-[17px] sm:text-[19px] font-bold text-white tracking-[2.5px] sm:tracking-[3px] group-hover:text-[#c29d59] transition-colors">
                  SINDAR TOBA
                </span>
                <span className="text-[9px] font-medium text-[#c29d59] tracking-[1.5px] uppercase">
                  Dari Toba, Untuk Masa Depan
                </span>
              </div>
            </Link>

            <p className="text-[13px] text-white/75 leading-relaxed max-w-sm">
              Platform kurasi resmi pariwisata berkelas dunia, pelestarian warisan budaya Batak,
              dan pemberdayaan ekonomi UMKM di sekeliling kaldera Danau Toba.
            </p>

            <p className="text-[13px] font-newsreader italic text-[#c29d59]/90 mt-1">
              &ldquo;Dari Toba, Untuk Masa Depan&rdquo;
            </p>

            <div className="flex flex-wrap items-center gap-2.5 mt-1 text-white/85">
              <a
                href={SITE_CONFIG.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/10 hover:bg-[#c29d59] hover:text-[#1a3a34] text-[12px] font-medium transition-all"
                aria-label="Instagram SINDAR TOBA"
              >
                <Instagram className="w-4 h-4 shrink-0" />
                <span>{SITE_CONFIG.instagramHandle}</span>
              </a>
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encodeURIComponent(
                  "Horas Tim SINDAR TOBA, saya ingin bertanya tentang layanan wisata Danau Toba."
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-emerald-800/70 hover:bg-emerald-600 text-white text-[12px] font-medium transition-all"
                aria-label="WhatsApp SINDAR TOBA"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Resmi</span>
              </a>
            </div>
          </div>

          {/* Links Column 1: Eksplorasi */}
          <div>
            <h4 className="font-cinzel text-[12px] sm:text-[13px] font-semibold tracking-wider text-[#c29d59] uppercase mb-4">
              Eksplorasi Kaldera
            </h4>
            <ul className="space-y-2.5 text-[13px] text-white/75">
              <li>
                <Link href="/jelajahi?kategori=destinasi" className="hover:text-white transition-colors block py-0.5">
                  Destinasi Wisata Alam
                </Link>
              </li>
              <li>
                <Link href="/pengalaman" className="hover:text-white transition-colors block py-0.5">
                  Pengalaman Budaya
                </Link>
              </li>
              <li>
                <Link href="/jelajahi?kategori=kuliner" className="hover:text-white transition-colors block py-0.5">
                  Kuliner & Rempah Toba
                </Link>
              </li>
              <li>
                <Link href="/jelajahi?kategori=penginapan" className="hover:text-white transition-colors block py-0.5">
                  Homestay Tradisional
                </Link>
              </li>
              <li>
                <Link href="/jelajahi" className="hover:text-white transition-colors block py-0.5">
                  Peta Sebaran Geosite
                </Link>
              </li>
            </ul>
          </div>

          {/* Links Column 2: Perjalanan */}
          <div>
            <h4 className="font-cinzel text-[12px] sm:text-[13px] font-semibold tracking-wider text-[#c29d59] uppercase mb-4">
              Perjalanan & Adat
            </h4>
            <ul className="space-y-2.5 text-[13px] text-white/75">
              <li>
                <Link href="/rencana-perjalanan" className="hover:text-white transition-colors block py-0.5">
                  Travel Itinerary Planner
                </Link>
              </li>
              <li>
                <Link href="/etika-budaya" className="hover:text-white transition-colors block py-0.5">
                  Etika Berkunjung ke Huta
                </Link>
              </li>
              <li>
                <Link href="/bantuan" className="hover:text-white transition-colors block py-0.5">
                  Pusat Bantuan & FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Links Column 3: Ekosistem Mitra */}
          <div>
            <h4 className="font-cinzel text-[12px] sm:text-[13px] font-semibold tracking-wider text-[#c29d59] uppercase mb-4">
              Ekosistem Mitra
            </h4>
            <ul className="space-y-2.5 text-[13px] text-white/75">
              <li>
                <Link href="/mitra/daftar" className="text-[#c29d59] font-medium hover:underline block py-0.5">
                  Daftar Sebagai Mitra
                </Link>
              </li>
              <li>
                <Link href="/mitra" className="hover:text-white transition-colors block py-0.5">
                  Info Kemitraan UMKM
                </Link>
              </li>
              <li>
                <Link href="/mitra/login" className="hover:text-white transition-colors block py-0.5">
                  Login Mitra Usaha
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-[12px] text-white/60 text-center md:text-left">
          <p>© 2026 SINDAR TOBA. Hak Cipta Dilindungi.</p>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <span className="text-[#c29d59] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#c29d59]" />
              Ekosistem Pariwisata &amp; UMKM Kaldera Danau Toba
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}