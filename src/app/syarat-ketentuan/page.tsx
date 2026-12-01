import React from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { ShieldCheck, FileText, QrCode, RefreshCw, Compass, ArrowLeft } from "lucide-react";

const SECTIONS = [
  {
    icon: FileText,
    title: "1. Pendaftaran & Keamanan Akun Wisatawan",
    items: [
      "Wisatawan wajib mendaftarkan nama lengkap asli, alamat email aktif, dan nomor WhatsApp yang dapat dihubungi untuk pengiriman informasi E-Tiket.",
      "Setiap akun bersifat pribadi. Data pemesanan dan E-Tiket pada Dashboard Wisatawan terisolasi secara privat sesuai identitas akun masing-masing.",
      "Pengguna bertanggung jawab menjaga kerahasiaan kata sandi akun SINDAR TOBA miliknya.",
    ],
  },
  {
    icon: QrCode,
    title: "2. Pembayaran Resmi QRIS & Sistem Escrow SINDAR TOBA",
    items: [
      "Seluruh transaksi resmi di website diproses melalui 1 pintu QRIS Nasional atas nama merchant resmi 'SINDAR TOBA, Service' (NMID: ID1026553447081).",
      "Pembeli wajib mentransfer sesuai nominal tagihan (termasuk 3 digit kode unik) dan mengunggah foto/screenshot bukti pembayaran pada jendela checkout.",
      "Dana pembeli ditampung terlebih dahulu pada sistem Escrow SINDAR TOBA dan baru diteruskan kepada mitra lokal setelah E-Tiket digunakan di lokasi.",
    ],
  },
  {
    icon: ShieldCheck,
    title: "3. Verifikasi Pembayaran & Penggunaan E-Tiket",
    items: [
      "Pesanan baru berstatus 'Menunggu Verifikasi Pembayaran' hingga tim Admin SINDAR TOBA mencocokkan bukti transfer dengan mutasi masuk QRIS.",
      "Setelah pembayaran terverifikasi Lunas, Barcode QR E-Tiket akan aktif di Dashboard Wisatawan dan siap dipindai oleh petugas mitra di lokasi.",
      "Setiap Kode Booking E-Tiket hanya berlaku untuk 1 kali check-in sesuai tanggal kunjungan dan jumlah peserta yang tertera.",
    ],
  },
  {
    icon: RefreshCw,
    title: "4. Penjadwalan Ulang & Pembatalan",
    items: [
      "Permohonan perubahan jadwal kunjungan (reschedule) dapat diajukan maksimal H-1 sebelum tanggal kunjungan melalui layanan WhatsApp resmi SINDAR TOBA.",
      "Apabila terjadi kondisi kahar atau cuaca ekstrem di perairan Kaldera Danau Toba, jadwal kunjungan dapat disesuaikan kembali bersama mitra tanpa biaya tambahan.",
    ],
  },
  {
    icon: Compass,
    title: "5. Etika Berkunjung & Pelestarian Budaya Batak",
    items: [
      "Wisatawan berkomitmen menjaga kebersihan lingkungan Geosite Kaldera Danau Toba serta menghormati adat istiadat masyarakat lokal di setiap Huta dan situs budaya.",
      "Dilarang merusak situs cagar budaya, membuang sampah sembarangan di area danau maupun perbukitan, atau melanggar arahan keselamatan pemandu lokal.",
    ],
  },
];

export default function SyaratKetentuanPage() {
  return (
    <div className="min-h-screen bg-[#faf8f5] flex flex-col justify-between text-[#1a3a34]">
      <Navbar />

      <main className="flex-grow max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div>
          <Link
            href="/daftar"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#575e5b] hover:text-[#1a3a34] transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Pendaftaran</span>
          </Link>

          <div className="bg-white border border-[#e8e2d9] rounded-3xl p-6 sm:p-10 shadow-sm space-y-3">
            <span className="font-cinzel text-[11px] font-bold text-[#c29d59] tracking-[2.5px] uppercase block">
              Ketentuan Resmi Platform
            </span>
            <h1 className="font-newsreader text-3xl sm:text-4xl font-bold text-[#1a3a34] tracking-tight">
              Syarat &amp; Ketentuan Layanan SINDAR TOBA
            </h1>
            <p className="text-xs sm:text-sm text-[#575e5b] leading-relaxed">
              Ketentuan ini mengatur penggunaan layanan pemesanan tiket destinasi, pengalaman
              budaya, dan perlindungan transaksi Escrow bagi seluruh wisatawan serta mitra UMKM
              di ekosistem SINDAR TOBA.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {SECTIONS.map((sec, idx) => {
            const Icon = sec.icon;
            return (
              <section
                key={idx}
                className="bg-white border border-[#e8e2d9] rounded-3xl p-6 sm:p-8 shadow-sm space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#1a3a34] text-[#c29d59] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    {sec.title}
                  </h2>
                </div>

                <ul className="space-y-2.5 pl-1 text-xs sm:text-[13.5px] text-[#2c3531] leading-relaxed">
                  {sec.items.map((point, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#c29d59] mt-2 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="bg-[#1a3a34] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-newsreader text-xl font-semibold">
              Siap Menjelajahi Kaldera Danau Toba?
            </h3>
            <p className="text-xs text-white/75 mt-1">
              Lanjutkan pendaftaran akun untuk memesan E-Tiket resmi SINDAR TOBA.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/daftar"
              className="px-5 py-2.5 rounded-full bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Daftar Akun
            </Link>
            <Link
              href="/bantuan"
              className="px-4 py-2.5 rounded-full border border-white/25 hover:bg-white/10 text-white text-xs font-semibold transition-colors"
            >
              Pusat Bantuan
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
