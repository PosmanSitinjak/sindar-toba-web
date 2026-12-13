"use client";

import React, { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import { CURATED_BY_ID } from "@/lib/curatedCatalog";
import {
  Clock,
  Users,
  MapPin,
  Star,
  CheckCircle2,
  Calendar,
  ArrowRight,
} from "lucide-react";

export default function PengalamanPage() {
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  const categories = [
    "Semua",
    "Desa Wisata ADWI",
    "Tour Guide & Trekking",
    "Kriya & Tenun",
    "Kapal & Watersport",
    "Sewa Kendaraan & Kopi",
  ];

  const experiences = [
    {
      id: "edukasi-huta-tinggi-dali",
      title: "Paket Edukasi Dali ni Horbo & Rumah Bolon Desa Huta Tinggi",
      category: "Desa Wisata ADWI",
      location: "Desa Wisata Huta Tinggi, Pangururan, Samosir",
      duration: "Setengah Hari / 2D1N",
      groupSize: "Individu & Rombongan",
      price: "Rp 200.000 – Rp 300.000",
      image: "/images/curated/huta-tinggi.jpg",
      desc: "Wisata edukasi memerah susu kerbau, mengolah keju tradisional Batak (Dali ni Horbo), dan mengenal budaya Rumah Bolon (WA: 0852-7059-9924).",
      highlights: [
        "Praktek memerah susu kerbau & membuat Dali ni Horbo",
        "Tur edukasi Rumah Bolon bersama pengelola ADWI",
        "Opsi menginap di Homestay Rumah Bolon Huta Tinggi",
      ],
    },
    {
      id: "guide-pusuk-buhit-lorista",
      title: "Pendakian Gunung Pusuk Buhit bersama Guide Lokal Lorista Limbong",
      category: "Tour Guide & Trekking",
      location: "Desa Limbong, Sianjur Mula-Mula, Samosir",
      duration: "1 Hari / Camping",
      groupSize: "Pendaki & Grup",
      price: "Pos Rp 2rb–5rb (Tarif Paket Verifikasi)",
      image: "/images/curated/pusuk-buhit-color.jpg",
      desc: "Pemandu lokal pendakian Gunung Pusuk Buhit (1.972 mdpl) sekaligus penyedia sewa tenda, kompor camping, dan motor lokal.",
      highlights: [
        "Didampingi pemandu lokal resmi kawasan Pusuk Buhit",
        "Tersedia sewa tenda, kompor, & motor jalur pendakian",
        "Pemesanan dan penjadwalan resmi lewat web SINDAR TOBA",
      ],
    },
    {
      id: "kampung-ulos-huta-raja",
      title: "Workshop Menenun Ulos Gedogan di Kampung Ulos Huta Raja",
      category: "Kriya & Tenun",
      location: "Lumban Suhi-Suhi Toruan, Pangururan, Samosir",
      duration: "Kunjungan Fleksibel",
      groupSize: "Semua Pengunjung",
      price: "Rp 75.000 – jutaan",
      image: "/images/destinations/tenun-ulos.jpg",
      desc: "Menyaksikan langsung proses menenun Ulos Ragidup, Sibolang, dan selendang di depan Rumah Bolon bersama para penenun lokal (WA: 0822-7682-6104).",
      highlights: [
        "Belajar teknik tenun gedogan langsung dengan penenun",
        "Berfoto di deretan Rumah Bolon asli Samosir",
        "Belanja selendang & Ulos adat langsung dari pengrajin",
      ],
    },
    {
      id: "pravda-boat-danau-toba",
      title: "Charter Kapal Wisata Danau Toba — Pravda Holidays & Tour",
      category: "Kapal & Watersport",
      location: "Parapat – Batu Gantung – Tomok – Samosir",
      duration: "Half Day / Full Day",
      groupSize: "20–50 penumpang",
      price: "Rp 900.000 – Rp 9.000.000",
      image: "/images/curated/pravda-holidays.jpg",
      desc: "Sewa kapal kayu wisata rute Batu Gantung (Rp 900rb–1,4jt), Tomok/Ambarita (Rp 1,6jt–2,3jt), hingga keliling Samosir Full Day (WA: 0821-6155-3333).",
      highlights: [
        "Kapal wisata kayu kapasitas 20–50 penumpang",
        "Tersedia opsi rute Batu Gantung, Tomok, & Full Samosir",
        "Dioperasikan resmi oleh Pravda Holidays & Tour",
      ],
    },
    {
      id: "speedboat-lake-toba-999",
      title: "Charter Speedboat Privat — Speedboat Lake Toba 999",
      category: "Kapal & Watersport",
      location: "Pelabuhan Parapat – Situmurun – Tomok",
      duration: "Sesuai Rute",
      groupSize: "4–15 penumpang",
      price: "Rp 1.000.000 – Rp 4.500.000",
      image: "/images/curated/speedboat-999.jpg",
      desc: "Charter speedboat privat kapasitas keluarga atau grup kecil (4–15 orang) ke Air Terjun Situmurun, Batu Gantung, dan Tomok (speedboatlaketoba999.id).",
      highlights: [
        "Armada speedboat privat nyaman untuk 4–15 orang",
        "Akses langsung menuju Air Terjun Situmurun & Batu Gantung",
        "Termasuk pelampung keselamatan & nahkoda berpengalaman",
      ],
    },
    {
      id: "sitalbak-kopi-lintong",
      title: "Cupping & Belanja Kopi Arabika Lintong — Si Talbak Coffee",
      category: "Sewa Kendaraan & Kopi",
      location: "Kab. Humbang Hasundutan (±40 mnt dari Silangit)",
      duration: "Kunjungan Fleksibel",
      groupSize: "Semua Pengunjung",
      price: "Rp 35.000 – Rp 400.000",
      image: "/images/destinations/kopi-lintong.jpg",
      desc: "Kedai seduh dan unit pengolahan kopi Arabika Lintong milik Koperasi Kopi Lintong Humbahas (WA: 0852-9782-5525).",
      highlights: [
        "Kopi Arabika Lintong kemasan 250g (Rp 35rb–75rb+) & 1 kg",
        "Sesi cupping kopi langsung di koperasi petani Humbahas",
        "Mudah diakses dalam perjalanan dari Bandara Silangit",
      ],
    },
    {
      id: "traveltoba-silangit",
      title: "Antar-Jemput Bandara Silangit & Tour — Traveltoba",
      category: "Sewa Kendaraan & Kopi",
      location: "Bandara Silangit – Balige – Samosir",
      duration: "Harian / Sekali Jalan",
      groupSize: "Armada Avanza/Innova/Hiace",
      price: "Mulai Rp 400.000/hari",
      image: "/images/curated/traveltoba-real.jpg",
      desc: "Layanan antar-jemput Bandara Sisingamangaraja XII Silangit dan sewa mobil bersama pengemudi lokal terpercaya.",
      highlights: [
        "Penjemputan tepat waktu sesuai jadwal penerbangan Silangit",
        "Armada terawat lengkap dengan driver lokal Danau Toba",
        "Rute fleksibel menuju Balige, Parapat, maupun Samosir",
      ],
    },
  ];

  const filtered =
    selectedCategory === "Semua"
      ? experiences
      : experiences.filter((e) => e.category === selectedCategory);

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5]">
      <Navbar />

      <main className="flex-grow">
        {/* Hero Header */}
        <section className="bg-[#1a3a34] text-white pt-12 pb-16 sm:pt-16 sm:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#c29d59]/30 relative overflow-hidden">
          <div className="max-w-[1280px] mx-auto relative z-10 flex flex-col items-center text-center">
            <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#c29d59] tracking-[2px] sm:tracking-[2.75px] uppercase mb-2 sm:mb-3">
              Kurasi Pengalaman Luhur
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-newsreader font-normal text-white max-w-3xl leading-tight mb-3 sm:mb-4">
              Pengalaman Budaya & Aktivitas Otentik
            </h1>
            <p className="text-white/80 text-[13px] sm:text-[15px] max-w-2xl leading-relaxed px-2">
              Bukan sekadar berkunjung, namun melebur langsung bersama tetua adat, maestro penenun ulos,
              dan petani kaldera untuk membawa pulang kenangan hidup yang mendalam.
            </p>
          </div>
        </section>

        {/* Category Filter Pills (Mobile Scrollable) */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-7 relative z-20">
          <div className="bg-white border border-[#e8e2d9] rounded-2xl p-2 sm:p-2.5 shadow-md flex sm:flex-wrap items-center justify-start sm:justify-center gap-2 overflow-x-auto sm:overflow-visible no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 sm:px-5 py-2 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? "bg-[#1a3a34] text-white shadow-sm"
                    : "text-[#575e5b] hover:text-[#1a3a34] hover:bg-[#faf8f5]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Experiences Listing */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="space-y-6 sm:space-y-8">
            {filtered.map((exp) => (
              <div
                key={exp.id}
                className="bg-white border border-[#e8e2d9] hover:border-[#c29d59] rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col lg:flex-row"
              >
                {/* Left/Top: Image */}
                <div className="relative w-full lg:w-[42%] h-56 sm:h-72 lg:h-auto min-h-[240px] overflow-hidden bg-slate-100 shrink-0">
                  <img
                    src={exp.image}
                    alt={exp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3.5 left-3.5 flex gap-2">
                    <span className="px-3 py-1 rounded-full bg-white/95 backdrop-blur-md text-[#1a3a34] text-[10px] font-bold uppercase tracking-wider shadow-sm">
                      {exp.category}
                    </span>
                  </div>
                  <div className="absolute bottom-3.5 left-3.5 flex items-center gap-1.5 text-white text-[11.5px] font-medium bg-black/60 backdrop-blur-md px-3 py-1 rounded-full">
                    <MapPin className="w-3.5 h-3.5 text-[#c29d59]" />
                    <span>{exp.location}</span>
                  </div>
                </div>

                {/* Right/Bottom: Content & Inclusions */}
                <div className="p-5 sm:p-7 lg:p-8 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-3 sm:gap-4 text-[11.5px] sm:text-[12px] text-[#575e5b]">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#c29d59]" />
                          {exp.duration}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#c29d59]" />
                          {exp.groupSize}
                        </span>
                      </div>

                      {CURATED_BY_ID[exp.id]?.photoStatus === "location_only" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-slate-800 text-[10.5px] font-semibold">
                          <CheckCircle2 className="w-3 h-3 text-[#c29d59]" />
                          Foto Kawasan · Mitra Terkurasi
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-semibold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                          Foto &amp; Data Terverifikasi
                        </span>
                      )}
                    </div>

                    <Link href={`/destinasi/${exp.id}`}>
                      <h2 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34] mb-2 sm:mb-3 hover:text-[#b8653a] transition-colors leading-snug">
                        {exp.title}
                      </h2>
                    </Link>

                    <p className="text-[13px] sm:text-[14px] text-[#575e5b] leading-relaxed mb-4 sm:mb-5">
                      {exp.desc}
                    </p>

                    <div className="bg-[#faf8f5] p-3.5 sm:p-4 rounded-2xl border border-[#e8e2d9]/60 mb-5">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#b8653a] block mb-2">
                        Fasilitas & Manfaat Termasuk:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] text-[#2c3531]">
                        {exp.highlights.map((item, idx) => (
                          <span key={idx} className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#c29d59] shrink-0" />
                            <span className="truncate">{item}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Booking Bar */}
                  <div className="pt-4 border-t border-[#e8e2d9] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
                    <div>
                      <span className="text-[10px] text-[#575e5b] block">Kisaran Tarif / Paket:</span>
                      <span className="text-lg sm:text-xl font-bold font-cinzel text-[#1a3a34]">
                        {exp.price}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Link
                        href={`/destinasi/${exp.id}`}
                        className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm active:scale-95 text-center"
                      >
                        <Calendar className="w-4 h-4 text-[#c29d59]" />
                        <span>Lihat Detail & Pesan</span>
                      </Link>
                    </div>
                  </div>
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