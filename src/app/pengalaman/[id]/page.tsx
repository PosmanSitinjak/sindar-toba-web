"use client";

import React, { useState, useEffect, useRef } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PaymentModal from "@/components/checkout/PaymentModal";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Clock,
  Users,
  Star,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  LogIn,
  X,
} from "lucide-react";

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function DetailPengalamanPage({ params }: { params: { id: string } }) {
  const todayIso = getLocalTodayIso();
  const [participants, setParticipants] = useState(1);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const bookingCtaRef = useRef<HTMLDivElement | null>(null);
  const [isPrimaryCtaVisible, setIsPrimaryCtaVisible] = useState(false);

  useEffect(() => {
    const target = bookingCtaRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsPrimaryCtaVisible(entry.isIntersecting),
      { threshold: 0.15 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [params?.id]);

  const experiencesData: { [key: string]: any } = {
    "edukasi-huta-tinggi-dali": {
      title: "Paket Edukasi Dali ni Horbo & Rumah Bolon Desa Huta Tinggi",
      category: "Desa Wisata ADWI",
      location: "Desa Wisata Huta Tinggi, Pangururan, Samosir",
      duration: "Setengah Hari / 2D1N",
      groupSize: "Individu & Rombongan",
      price: 200000,
      rating: 4.9,
      reviews: 39,
      host: "Pengelola Desa Wisata Huta Tinggi",
      phone: "6285270599924",
      image: "/images/curated/huta-tinggi.jpg",
      desc: "Wisata edukasi di Desa Wisata Huta Tinggi (ADWI): memerah susu kerbau, mengolah keju tradisional khas Batak (Dali ni Horbo), dan mengenal kehidupan Rumah Bolon.",
      itinerary: [
        { time: "09:00 - 10:00", title: "Pengenalan Desa Adat Huta Tinggi", desc: "Penyambutan di Rumah Bolon berlatar Gunung Pusuk Buhit dan Danau Toba." },
        { time: "10:00 - 11:30", title: "Praktik Memerah Susu Kerbau & Buat Dali ni Horbo", desc: "Mengikuti proses tradisional pengolahan susu kerbau menjadi keju khas Batak." },
        { time: "11:30 - 12:30", title: "Cicip Sajian Lokal & Dokumentasi", desc: "Menikmati sajian desa dan berkeliling kawasan Huta Tinggi." },
      ],
      includes: [
        "Pendampingan pengelola Desa Wisata Huta Tinggi",
        "Sesi praktik memerah susu & pembuatan Dali ni Horbo",
        "Tur kawasan Rumah Bolon Desa Huta Tinggi",
      ],
    },
    "guide-pusuk-buhit-lorista": {
      title: "Pendakian Gunung Pusuk Buhit bersama Lorista Limbong",
      category: "Tour Guide & Trekking",
      location: "Desa Limbong, Sianjur Mula-Mula, Samosir",
      duration: "1 Hari / Camping",
      groupSize: "Pendaki & Grup",
      price: 150000,
      rating: 4.9,
      reviews: 34,
      host: "Lorista Limbong",
      phone: "6281375016861",
      image: "/images/curated/pusuk-buhit-color.jpg",
      desc: "Jasa pemandu lokal pendakian Gunung Pusuk Buhit (1.972 mdpl), titik bersejarah masyarakat Batak, lengkap dengan opsi sewa tenda, kompor camping, dan motor lokal.",
      itinerary: [
        { time: "05:00 - 06:00", title: "Persiapan di Pos Desa Limbong", desc: "Registrasi pos pendakian (tiket pos Rp 2rb–5rb) & pengecekan alat." },
        { time: "06:00 - 09:30", title: "Pendakian Menuju Puncak Pusuk Buhit", desc: "Trekking bersama pemandu lokal menapaki punggungan kaldera barat." },
        { time: "09:30 - 13:00", title: "Panorama Puncak & Turun Kembali", desc: "Menikmati bentang Pulau Samosir dan Danau Toba dari 1.972 mdpl." },
      ],
      includes: [
        "Jasa pemandu lokal berpengalaman jalur Pusuk Buhit",
        "Koordinasi sewa tenda, kompor, atau motor lokal lewat reservasi web",
        "Penjelasan sejarah budaya kawasan Sianjur Mula-Mula",
      ],
    },
    "kampung-ulos-huta-raja": {
      title: "Workshop & Kunjungan Kampung Ulos Huta Raja",
      category: "Kriya & Tenun",
      location: "Lumban Suhi-Suhi Toruan, Pangururan, Samosir",
      duration: "Kunjungan Fleksibel",
      groupSize: "Semua Pengunjung",
      price: 75000,
      rating: 4.9,
      reviews: 112,
      host: "Pengelola & Penenun Kampung Ulos Huta Raja",
      phone: "6282276826104",
      image: "/images/destinations/tenun-ulos.jpg",
      desc: "Sentra pelestarian tenun gedogan di depan deretan Rumah Bolon asli Samosir dengan ragam motif Ulos Ragidup, Sibolang, dan selendang tenun.",
      itinerary: [
        { time: "Sesi Pagi/Siang", title: "Pengenalan Alat Tenun Gedogan & Rumah Bolon", desc: "Melihat proses penenunan ulos tradisional langsung di halaman rumah adat." },
        { time: "Sesi Praktek", title: "Belajar Merajut & Memilih Kain Ulos", desc: "Berinteraksi langsung dengan penenun lokal Kampung Ulos Huta Raja." },
      ],
      includes: [
        "Edukasi langsung bersama komunitas penenun Huta Raja",
        "Akses pelataran Rumah Bolon tradisional",
        "Opsi pembelian selendang (Rp 75rb–250rb) hingga Ulos adat langsung dari pengrajin",
      ],
    },
    "pravda-boat-danau-toba": {
      title: "Charter Kapal Wisata Danau Toba — Pravda Holidays & Tour",
      category: "Kapal & Watersport",
      location: "Parapat – Batu Gantung – Tomok – Samosir",
      duration: "Half Day / Full Day",
      groupSize: "Kapasitas 20–50 penumpang",
      price: 900000,
      rating: 4.8,
      reviews: 45,
      host: "Pravda Holidays & Tour",
      phone: "6282161553333",
      image: "/images/curated/pravda-holidays.jpg",
      desc: "Charter kapal kayu wisata Danau Toba untuk rombongan dan keluarga: rute Batu Gantung (Rp 900rb–1,4jt), Tomok/Ambarita (Rp 1,6jt–2,3jt), hingga Full Day Samosir.",
      itinerary: [
        { time: "08:30 - 09:30", title: "Keberangkatan dari Dermaga Parapat", desc: "Pelayaran menyusuri tebing Batu Gantung Danau Toba." },
        { time: "09:30 - 13:00", title: "Jelajah Teluk & Desa Wisata Samosir", desc: "Singgah sesuai pilihan rute Tomok, Ambarita, atau keliling perairan Samosir." },
      ],
      includes: [
        "Charter kapal wisata kayu kapasitas 20–50 penumpang",
        "Nahkoda lokal berpengalaman perairan Danau Toba",
        "Jadwal dan rute pelayaran dapat diatur langsung saat pemesanan di SINDAR TOBA",
      ],
    },
    "speedboat-lake-toba-999": {
      title: "Charter Speedboat Privat — Speedboat Lake Toba 999",
      category: "Kapal & Watersport",
      location: "Pelabuhan Parapat – Situmurun – Tomok",
      duration: "Sesuai Rute",
      groupSize: "4–15 penumpang",
      price: 1000000,
      rating: 4.9,
      reviews: 53,
      host: "Speedboat Lake Toba 999 (speedboatlaketoba999.id)",
      phone: "6281373517459",
      image: "/images/curated/speedboat-999.jpg",
      desc: "Sewa speedboat privat di Parapat untuk keluarga dan grup kecil menuju Air Terjun 7 Tingkat Situmurun, Batu Gantung, dan Pulau Samosir.",
      itinerary: [
        { time: "08:30 - 10:30", title: "Pelayaran Cepat ke Air Terjun Situmurun", desc: "Melihat langsung air terjun yang jatuh bermuara ke Danau Toba dari perahu." },
        { time: "10:30 - 13:00", title: "Singgah Batu Gantung & Pesisir Samosir", desc: "Berfoto dan menikmati perairan kaldera dengan kapal privat." },
      ],
      includes: [
        "Unit speedboat privat berkapasitas 4–15 orang",
        "Pelampung keselamatan standar",
        "Tarif bervariasi Rp 1.000.000 – Rp 4.500.000 sesuai rute",
      ],
    },
    "sitalbak-kopi-lintong": {
      title: "Seduh & Cupping Kopi Arabika Lintong — Si Talbak Coffee",
      category: "Agrowisata Kopi",
      location: "Kab. Humbang Hasundutan (±40 mnt dari Silangit)",
      duration: "Kunjungan Fleksibel",
      groupSize: "Individu & Grup",
      price: 35000,
      rating: 4.9,
      reviews: 56,
      host: "Koperasi Kopi Lintong Humbahas",
      phone: "6285297825525",
      image: "/images/destinations/kopi-lintong.jpg",
      desc: "Unit pengolahan hilir & kedai milik Koperasi Kopi Lintong Humbang Hasundutan yang menyediakan seduhan lokal dan kopi kemasan 250g hingga 1 kg.",
      itinerary: [
        { time: "Sesi Kunjungan", title: "Mencicipi Kopi Arabika Lintong", desc: "Seduhan langsung biji kopi dataran tinggi Humbang Hasundutan." },
        { time: "Oleh-oleh", title: "Belanja Kemasan Koperasi Petani", desc: "Pilihan kemasan 250g (Rp 35rb–75rb+) dan 1 kg (Rp 250rb–400rb)." },
      ],
      includes: [
        "Sajian kopi Arabika Lintong asli Humbahas",
        "Pembelian langsung dari koperasi petani lokal",
      ],
    },
    "traveltoba-silangit": {
      title: "Antar-Jemput Bandara Silangit & Tour — Traveltoba",
      category: "Sewa Kendaraan & Transportasi",
      location: "Bandara Silangit – Balige – Parapat – Samosir",
      duration: "Sekali Jalan / Harian",
      groupSize: "Avanza / Innova / Hiace",
      price: 400000,
      rating: 4.9,
      reviews: 62,
      host: "Traveltoba (traveltoba.co.id)",
      phone: "6282287763355",
      image: "/images/curated/traveltoba-real.jpg",
      desc: "Layanan transportasi antar-jemput Bandara Sisingamangaraja XII Silangit, sewa mobil harian + driver lokal, dan paket tour Danau Toba.",
      itinerary: [
        { time: "Sesuai Flight", title: "Penjemputan di Bandara Silangit (DTB)", desc: "Driver lokal menyambut di pintu kedatangan bandara." },
        { time: "Perjalanan", title: "Pengantaran ke Balige / Parapat / Samosir", desc: "Perjalanan aman & nyaman menuju penginapan atau destinasi wisata." },
      ],
      includes: [
        "Armada bersih dengan pengemudi lokal berpengalaman",
        "Koordinasi jadwal penerbangan & tarif langsung via WhatsApp",
      ],
    },
  };

  const expAlias: Record<string, string> = {
    "menenun-ulos": "kampung-ulos-huta-raja",
    "kopi-lintong": "sitalbak-kopi-lintong",
    "perahu-solu": "pravda-boat-danau-toba",
    "kuliner-andaliman": "edukasi-huta-tinggi-dali",
  };

  const routeParams = useParams();
  const rawExpId = (routeParams?.id as string) || params?.id || "edukasi-huta-tinggi-dali";
  const expId = expAlias[rawExpId] || rawExpId;
  const exp = experiencesData[expId] || experiencesData["edukasi-huta-tinggi-dali"];
  const totalCost = exp.price * participants;

  // Payment Gateway & Auth State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAuthRequiredModalOpen, setIsAuthRequiredModalOpen] = useState(false);
  const [authRole, setAuthRole] = useState<"guest" | "user" | "mitra">("guest");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const role = localStorage.getItem("sindar_role") as "user" | "mitra" | null;
      if (role === "user" || role === "mitra") {
        setAuthRole(role);
      }
    }
  }, []);

  const handleBooking = () => {
    if (authRole === "guest") {
      setIsAuthRequiredModalOpen(true);
      return;
    }
    setIsPaymentModalOpen(true);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5]">
      <Navbar />

      <main className="flex-grow max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 lg:pb-12">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6 text-[12px] text-[#575e5b]">
          <nav className="flex items-center gap-1.5 sm:gap-2 truncate">
            <Link href="/" className="hover:text-[#1a3a34]">
              Beranda
            </Link>
            <span>/</span>
            <Link href="/pengalaman" className="hover:text-[#1a3a34]">
              Pengalaman
            </Link>
            <span>/</span>
            <span className="text-[#1a3a34] font-semibold truncate">{exp.title}</span>
          </nav>
        </div>

        {/* Title Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-0.5 rounded-full bg-[#c29d59]/15 border border-[#c29d59]/30 text-[#b8653a] text-[10.5px] font-semibold tracking-wider uppercase">
              {exp.category}
            </span>
            <span className="text-[12px] text-[#575e5b]">• {exp.location}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl md:text-5xl font-newsreader font-normal text-[#1a3a34] tracking-tight mb-3">
            {exp.title}
          </h1>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[12px] sm:text-[13px] text-[#575e5b]">
            <div className="flex items-center gap-1 text-[#1a3a34] font-semibold">
              <Star className="w-4 h-4 fill-[#c29d59] text-[#c29d59]" />
              <span>{exp.rating}</span>
              <span className="text-[#575e5b] font-normal underline ml-1">
                ({exp.reviews} ulasan)
              </span>
            </div>
            <span>•</span>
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
        </div>

        {/* Main Hero Photo */}
        <div className="relative h-[240px] sm:h-[380px] md:h-[460px] rounded-3xl overflow-hidden mb-8 sm:mb-10 shadow-sm bg-slate-100">
          <img src={exp.image} alt={exp.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-4 sm:bottom-6 left-4 sm:left-6 text-white">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#c29d59] block mb-0.5">
              Dipandu Oleh
            </span>
            <h3 className="font-newsreader text-lg sm:text-2xl font-semibold">{exp.host}</h3>
          </div>
        </div>

        {/* Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 sm:gap-10 items-start">
          {/* Left Column: Details & Itinerary */}
          <div className="lg:col-span-2 space-y-6 sm:space-y-8">
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-8 shadow-sm">
              <h2 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34] mb-3">
                Tentang Aktivitas Luhur Ini
              </h2>
              <p className="text-[14px] sm:text-[15px] text-[#2c3531] leading-relaxed mb-6">
                {exp.desc}
              </p>

              {/* Inclusions */}
              <div className="pt-6 border-t border-[#e8e2d9]">
                <h3 className="font-cinzel text-xs font-bold text-[#b8653a] uppercase tracking-wider mb-4">
                  Fasilitas & Manfaat yang Termasuk
                </h3>
                <div className="space-y-2.5">
                  {exp.includes.map((inc: string, idx: number) => (
                    <div key={idx} className="flex items-start gap-2.5 text-[12.5px] sm:text-[13px] text-[#2c3531]">
                      <CheckCircle2 className="w-4 h-4 text-[#c29d59] shrink-0 mt-0.5" />
                      <span>{inc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Schedule Itinerary */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-8 shadow-sm">
              <h2 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34] mb-5 sm:mb-6">
                Rangkaian Jadwal Aktivitas
              </h2>
              <div className="space-y-5 relative pl-6 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#c29d59]/40">
                {exp.itinerary.map((it: any, idx: number) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-[#1a3a34] border-2 border-white flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#c29d59]" />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#b8653a] block">
                      {it.time}
                    </span>
                    <h4 className="font-semibold text-sm sm:text-base text-[#1a3a34] mt-0.5">{it.title}</h4>
                    <p className="text-[12px] sm:text-[13px] text-[#575e5b] mt-0.5 leading-relaxed">{it.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Reservation Box */}
          <div id="booking-box" className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-6 shadow-xl text-[#1a3a34] lg:sticky lg:top-28">
            <div className="pb-4 border-b border-[#e8e2d9]">
              <span className="text-[10.5px] text-[#575e5b] uppercase tracking-wider block">
                Biaya Partisipasi
              </span>
              <span className="font-cinzel text-2xl sm:text-3xl font-bold text-[#1a3a34]">
                Rp {exp.price.toLocaleString("id-ID")}
              </span>
              <span className="text-[12px] text-[#575e5b] font-normal"> /peserta</span>
            </div>

            <div className="space-y-4 my-5">
              <div>
                <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Pilih Tanggal Kegiatan
                </label>
                <input
                  type="date"
                  min={todayIso}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] font-semibold text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Jumlah Peserta
                </label>
                <div className="flex items-center justify-between p-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9]">
                  <button
                    type="button"
                    disabled={participants <= 1}
                    onClick={() => setParticipants(Math.max(1, participants - 1))}
                    aria-label="Kurangi jumlah peserta"
                    className="w-9 h-9 rounded-lg bg-white border border-[#e8e2d9] font-bold text-base hover:bg-stone-100 flex items-center justify-center active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    -
                  </button>
                  <span className="font-semibold text-sm">{participants} Peserta</span>
                  <button
                    onClick={() => setParticipants(participants + 1)}
                    className="w-8 h-8 rounded-lg bg-white border border-[#e8e2d9] font-bold text-base hover:bg-slate-100 flex items-center justify-center active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e8e2d9] flex justify-between items-baseline">
                <span className="text-sm font-bold text-[#1a3a34]">Total Biaya</span>
                <span className="font-cinzel text-xl font-bold text-[#1a3a34]">
                  Rp {totalCost.toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <div ref={bookingCtaRef}>
              {authRole === "guest" ? (
                <button
                  type="button"
                  onClick={handleBooking}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-semibold text-[13px] tracking-wide transition-all shadow-md flex items-center justify-center gap-2 active:scale-[0.99]"
                >
                  <span>Masuk Akun untuk Daftar Sesi</span>
                  <ArrowRight className="w-4 h-4 text-[#c29d59] shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBooking}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-semibold text-[13px] tracking-wide transition-all shadow-md flex items-center justify-center gap-2 active:scale-[0.99]"
                >
                  <span>Daftar Sesi Sekarang</span>
                  <ArrowRight className="w-4 h-4 text-[#c29d59] shrink-0" />
                </button>
              )}
            </div>

            {authRole === "guest" && (
              <p className="text-[11px] text-[#575e5b] text-center mt-2.5">
                Masuk ke akun wisatawan agar E-Tiket sesi resmi otomatis tersimpan di dashboard Anda.
              </p>
            )}

            <div className="mt-4 pt-3 border-t border-[#e8e2d9]/60 text-[11px] text-emerald-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>100% didampingi pemandu lokal terverifikasi SINDAR TOBA</span>
            </div>
          </div>
        </div>

        {/* Mobile Floating Bottom Booking Action Bar */}
        <div
          className={`fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e8e2d9] pt-3 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center justify-between lg:hidden shadow-[0_-8px_24px_rgba(26,58,52,0.08)] transition-all duration-200 ${
            isPrimaryCtaVisible
              ? "translate-y-full opacity-0 pointer-events-none"
              : "translate-y-0 opacity-100"
          }`}
        >
          <div>
            <span className="text-[10.5px] text-[#575e5b] block">Total ({participants} Peserta)</span>
            <span className="font-cinzel text-lg font-bold text-[#1a3a34]">
              Rp {totalCost.toLocaleString("id-ID")}
            </span>
          </div>
          {authRole === "guest" ? (
            <button
              type="button"
              onClick={handleBooking}
              className="px-5 py-2.5 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12.5px] font-semibold tracking-wide shadow-sm flex items-center gap-1.5 active:scale-95"
            >
              <span>Masuk &amp; Pesan</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#c29d59]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleBooking}
              className="px-5 py-2.5 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12.5px] font-semibold tracking-wide shadow-sm flex items-center gap-1.5 active:scale-95"
            >
              <span>Pesan Sekarang</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#c29d59]" />
            </button>
          )}
        </div>

        {/* Auth Required Modal */}
        {isAuthRequiredModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-[#c29d59]/40 relative text-center">
              <button
                type="button"
                onClick={() => setIsAuthRequiredModalOpen(false)}
                className="p-1 rounded-full hover:bg-stone-100 text-stone-500 absolute top-4 right-4"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-14 h-14 rounded-2xl bg-[#1a3a34] text-[#c29d59] mx-auto flex items-center justify-center mb-4 border border-[#c29d59]/40 shadow-sm">
                <LogIn className="w-7 h-7" />
              </div>

              <span className="font-cinzel text-[11px] font-bold text-[#c29d59] uppercase tracking-wider block mb-1">
                Autentikasi Wisatawan
              </span>
              <h3 className="font-newsreader text-2xl font-bold text-[#1a3a34] mb-2">
                Masuk untuk Melanjutkan Pemesanan
              </h3>
              <p className="text-xs text-[#575e5b] leading-relaxed mb-5">
                Untuk menerbitkan E-Tiket berbarcode resmi SINDAR TOBA atas nama Anda serta keamanan dana transaksi, silakan masuk ke akun wisatawan terlebih dahulu.
              </p>

              <div className="space-y-2.5">
                <Link
                  href={`/masuk?redirect=/pengalaman/${params.id}`}
                  className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                >
                  <LogIn className="w-4 h-4 text-[#c29d59]" />
                  <span>Masuk ke Akun Saya</span>
                  <ArrowRight className="w-4 h-4 text-[#c29d59]" />
                </Link>

                <Link
                  href={`/daftar?redirect=/pengalaman/${params.id}`}
                  className="w-full py-2.5 rounded-full border border-[#c29d59] text-[#1a3a34] hover:bg-[#c29d59]/10 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                >
                  <span>Belum Punya Akun? Daftar Baru (1 Menit)</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setIsAuthRequiredModalOpen(false)}
                  className="text-xs text-[#575e5b] hover:text-[#1a3a34] pt-1 block mx-auto"
                >
                  Batal & Kembali
                </button>
              </div>
            </div>
          </div>
        )}

        <PaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          item={{
            id: params.id,
            title: exp.title,
            geositeLabel: exp.category || "Pengalaman Budaya",
            visitDate: selectedDate,
            visitTime: exp.duration || "09:00 WIB",
            visitorsCount: participants,
            visitorsLabel: `${participants} Peserta`,
            addons: ["Termasuk Fasilitas & Pemandu"],
            totalAmount: totalCost,
            location: exp.location,
            organizerName: exp.host || "Mitra Pengalaman Toba",
            organizerPhone: exp.phone || "6281373517459",
          }}
        />
      </main>

      <Footer />
    </div>
  );
}