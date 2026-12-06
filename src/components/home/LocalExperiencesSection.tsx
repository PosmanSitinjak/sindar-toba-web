import React from "react";
import Link from "next/link";
import { Clock, Users, ArrowRight } from "lucide-react";

export default function LocalExperiencesSection() {
  const experiences = [
    {
      id: "edukasi-huta-tinggi-dali",
      title: "Edukasi Susu Kerbau & Keju Dali ni Horbo Huta Tinggi",
      location: "Desa Wisata Huta Tinggi, Samosir",
      duration: "Setengah Hari / Menginap",
      groupSize: "Grup & Keluarga",
      price: "200.000",
      image: "/images/curated/huta-tinggi.jpg",
      category: "Desa Wisata ADWI",
      desc: "Memerah susu kerbau, mengolah keju tradisional Dali ni Horbo, dan mengenal kehidupan Rumah Bolon di Huta Tinggi (WA: 0852-7059-9924).",
    },
    {
      id: "guide-pusuk-buhit-lorista",
      title: "Pendakian Gunung Pusuk Buhit bersama Guide Lorista Limbong",
      location: "Sianjur Mula-Mula, Samosir",
      duration: "1 Hari / Camping",
      groupSize: "Pendaki & Grup",
      price: "Cek Paket WA",
      image: "/images/curated/pusuk-buhit-color.jpg",
      category: "Tour Guide & Trekking",
      desc: "Pemandu lokal resmi mendaki puncak suci Pusuk Buhit (1.972 mdpl) termasuk opsi sewa tenda, kompor, & motor lokal (WA: 0813-7501-6861).",
    },
    {
      id: "kampung-ulos-huta-raja",
      title: "Belajar Tenun Ulos Gedogan di Kampung Huta Raja",
      location: "Lumban Suhi-Suhi Toruan, Samosir",
      duration: "Kunjungan Fleksibel",
      groupSize: "Semua Pengunjung",
      price: "75.000",
      image: "/images/destinations/tenun-ulos.jpg",
      category: "Kriya & Tenun",
      desc: "Menyaksikan langsung proses menenun Ulos Ragidup dan Sibolang di depan Rumah Bolon bersama para penenun lokal (WA: 0822-7682-6104).",
    },
    {
      id: "pravda-boat-danau-toba",
      title: "Charter Kapal Wisata Danau Toba — Pravda Holidays",
      location: "Parapat – Batu Gantung – Samosir",
      duration: "Half Day / Full Day",
      groupSize: "20–50 penumpang",
      price: "900.000",
      image: "/images/curated/pravda-holidays.jpg",
      category: "Kapal Wisata",
      desc: "Sewa kapal kayu wisata rute Batu Gantung, Tomok/Ambarita, hingga keliling Samosir bersama operator resmi Pravda Holidays (WA: 0821-6155-3333).",
    },
  ];

  return (
    <section className="w-full bg-[#faf8f5] border-b border-[#e8e2d9] py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-8 sm:gap-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="font-cinzel text-[11px] font-semibold text-[#b8653a] tracking-[2px] sm:tracking-[2.75px] uppercase">
              Pengalaman Otentik
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-newsreader text-[#1a3a34] mt-1.5 tracking-tight">
              Selami Kehidupan Luhur Masyarakat Batak
            </h2>
            <p className="text-[13px] sm:text-[14px] text-[#575e5b] font-normal leading-relaxed mt-1">
              Bukan sekadar melihat, namun ikut merasakan denyut tradisi para penenun, tetua adat, dan petani kaldera.
            </p>
          </div>

          <Link
            href="/pengalaman"
            className="group inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1a3a34] uppercase tracking-[1px] border-b border-[#1a3a34]/30 hover:border-[#1a3a34] transition-colors self-start sm:self-end pb-0.5"
          >
            <span>Lihat Semua Pengalaman</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Experiences Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {experiences.map((exp) => (
            <div
              key={exp.id}
              className="group bg-white rounded-2xl border border-[#e8e2d9] overflow-hidden flex flex-col justify-between hover:border-[#c29d59] hover:shadow-xl transition-all duration-300"
            >
              <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                <img
                  src={exp.image}
                  alt={exp.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/95 text-[#1a3a34]">
                  {exp.category}
                </span>
                <span className="absolute bottom-2.5 left-3 text-[11px] text-white/95 font-medium">
                  {exp.location}
                </span>
              </div>

              <div className="p-4 sm:p-5 flex flex-col flex-grow justify-between">
                <div>
                  <h3 className="font-newsreader text-base sm:text-[18px] font-semibold text-[#1a3a34] mb-1.5 leading-snug group-hover:text-[#b8653a] transition-colors line-clamp-2">
                    {exp.title}
                  </h3>
                  <p className="text-[12px] text-[#575e5b] line-clamp-2 leading-relaxed mb-3">
                    {exp.desc}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-[#575e5b] mb-3 pb-3 border-b border-[#e8e2d9]/60">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#c29d59]" />
                      {exp.duration}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#c29d59]" />
                      {exp.groupSize}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-[#575e5b] block">Mulai dari</span>
                    <span className="text-[14px] sm:text-[15px] font-bold text-[#1a3a34]">
                      {exp.price.startsWith("Cek") ? exp.price : `Rp ${exp.price}`}
                    </span>
                  </div>

                  <Link
                    href={`/destinasi/${exp.id}`}
                    className="px-3.5 py-1.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-semibold tracking-wider uppercase transition-colors active:scale-95 shadow-sm"
                  >
                    Detail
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