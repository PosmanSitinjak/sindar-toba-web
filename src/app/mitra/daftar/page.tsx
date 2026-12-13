"use client";

import React, { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerMitraWithSync } from "@/lib/mitra";
import { hashPassword, normalizePhone } from "@/lib/auth";
import {
  Building2,
  MapPin,
  CreditCard,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  Lock,
  Mail,
} from "lucide-react";

export default function PendaftaranMitraPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredSuccess, setRegisteredSuccess] = useState<{
    businessName: string;
    code: string;
    email: string;
  } | null>(null);
  const [agreePact, setAgreePact] = useState(false);
  const [formData, setFormData] = useState({
    businessName: "",
    category: "Homestay & Penginapan Tradisional",
    ownerName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    regency: "Samosir",
    address: "",
    nikKtp: "",
    bankName: "Bank Sumut",
    accountNumber: "",
    accountHolder: "",
    priceStarting: "",
  });

  const categories = [
    "Homestay & Penginapan Tradisional",
    "Pemandu Wisata & Tur Adat",
    "Kriya Tenun Ulos & Ukir Kayu Gorga",
    "Kuliner Khas & Kedai Kopi Lintong",
    "Transportasi Kapal Danau / Rental Mobil",
  ];

  const regencies = [
    "Samosir",
    "Toba",
    "Humbang Hasundutan",
    "Tapanuli Utara",
    "Simalungun",
    "Karo",
    "Dairi",
    "Pakpak Bharat",
  ];

  const handleNext = async () => {
    setErrorMessage(null);

    if (step === 1) {
      if (formData.businessName.trim().length < 3) {
        setErrorMessage("Nama usaha / homestay / komunitas minimal 3 karakter.");
        return;
      }
      if (formData.ownerName.trim().length < 2) {
        setErrorMessage("Nama penanggung jawab / pemilik wajib diisi.");
        return;
      }
      if (normalizePhone(formData.phone).length < 9) {
        setErrorMessage("Nomor WhatsApp operasional minimal 9 digit angka.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        setErrorMessage("Format email usaha tidak valid.");
        return;
      }
      if (formData.password.length < 8) {
        setErrorMessage("Kata sandi akun mitra minimal 8 karakter.");
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setErrorMessage("Konfirmasi kata sandi tidak cocok.");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (formData.nikKtp.replace(/\D/g, "").length < 10) {
        setErrorMessage("NIK KTP (16 digit) atau NIB wajib diisi dengan benar.");
        return;
      }
      if (formData.address.trim().length < 8) {
        setErrorMessage("Alamat lengkap lokasi usaha minimal 8 karakter.");
        return;
      }
      setStep(3);
      return;
    }

    if (formData.accountNumber.replace(/\D/g, "").length < 6) {
      setErrorMessage("Nomor rekening pencairan tidak valid (minimal 6 digit).");
      return;
    }
    if (formData.accountHolder.trim().length < 2) {
      setErrorMessage("Nama pemilik rekening wajib diisi sesuai buku tabungan.");
      return;
    }
    if (!agreePact) {
      setErrorMessage("Anda wajib menyetujui Pakta Integritas Pelayanan Pariwisata.");
      return;
    }

    setIsSubmitting(true);
    try {
      const generatedCode = `MIT-ST-${Math.floor(1000 + Math.random() * 9000)}`;
      const cleanEmail = formData.email.trim().toLowerCase();
      const passwordDigest = await hashPassword(formData.password);

      await registerMitraWithSync({
        code: generatedCode,
        businessName: formData.businessName.trim(),
        owner: formData.ownerName.trim(),
        regency: formData.regency,
        category: formData.category,
        nib: formData.nikKtp.trim(),
        phone: formData.phone.trim(),
        email: cleanEmail,
        bank: formData.bankName,
        accountNumber: formData.accountNumber.trim(),
        accountHolder: formData.accountHolder.trim(),
        passwordDigest,
      });

      setRegisteredSuccess({
        businessName: formData.businessName.trim(),
        code: generatedCode,
        email: cleanEmail,
      });
    } catch {
      setErrorMessage("Gagal mengirim pendaftaran mitra. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5]">
      <Navbar />

      <main className="flex-grow max-w-[1000px] w-full mx-auto px-4 sm:px-8 py-10">
        {/* Header */}
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="font-cinzel text-[11px] font-semibold text-[#c29d59] tracking-[2.5px] uppercase block mb-1">
            Formulir Pendaftaran Resmi
          </span>
          <h1 className="font-newsreader text-3xl sm:text-4xl font-semibold text-[#1a3a34] tracking-tight">
            Registrasi Mitra Usaha Kaldera
          </h1>
          <p className="text-[13px] text-[#575e5b] mt-2">
            Lengkapi data di bawah ini untuk memulai verifikasi akun dan mempublikasikan layanan wisata Anda di platform resmi SINDAR TOBA.
          </p>
        </div>

        {/* Stepper Wizard Indicator */}
        <div className="flex items-center justify-center gap-3 sm:gap-6 mb-10 text-[12px] font-semibold">
          {[
            { num: 1, label: "Profil Usaha", icon: Building2 },
            { num: 2, label: "Wilayah & Legalitas", icon: MapPin },
            { num: 3, label: "Rekening Pencairan", icon: CreditCard },
          ].map((s) => {
            const Icon = s.icon;
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            return (
              <div key={s.num} className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    isDone
                      ? "bg-emerald-600 text-white"
                      : isCurrent
                      ? "bg-[#1a3a34] text-[#c29d59] border-2 border-[#c29d59]"
                      : "bg-[#e8e2d9] text-[#575e5b]"
                  }`}
                >
                  {isDone ? "✓" : s.num}
                </div>
                <span
                  className={`hidden sm:inline ${
                    isCurrent ? "text-[#1a3a34]" : "text-[#575e5b]"
                  }`}
                >
                  {s.label}
                </span>
                {s.num < 3 && <div className="w-8 sm:w-12 h-px bg-[#e8e2d9]" />}
              </div>
            );
          })}
        </div>

        {/* Form Card */}
        <div className="bg-white border border-[#e8e2d9] rounded-3xl p-6 sm:p-10 shadow-sm">
          {registeredSuccess ? (
            <div className="text-center py-6 space-y-5 animate-in fade-in duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-2">
                <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold uppercase tracking-wider inline-block">
                  Menunggu Verifikasi Admin
                </span>
                <h2 className="font-newsreader text-2xl sm:text-3xl font-bold text-[#1a3a34]">
                  Pendaftaran Mitra Terkirim!
                </h2>
                <p className="text-[13px] text-[#575e5b] max-w-md mx-auto leading-relaxed">
                  Pengajuan untuk <strong>{registeredSuccess.businessName}</strong> ({registeredSuccess.email}) telah diterima dan menunggu persetujuan Admin SINDAR TOBA.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] max-w-sm mx-auto space-y-1">
                <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[#575e5b] block">
                  Kode Kemitraan Anda
                </span>
                <span className="font-mono text-lg font-bold text-[#1a3a34]">
                  {registeredSuccess.code}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href="/mitra/login"
                  className="px-6 py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Ke Halaman Masuk Mitra
                </Link>
                <a
                  href={`https://wa.me/6281373517459?text=${encodeURIComponent(
                    `Horas Admin SINDAR TOBA, saya baru mendaftarkan usaha mitra "${registeredSuccess.businessName}" (Kode: ${registeredSuccess.code}). Mohon dibantu proses verifikasinya.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-6 py-3 rounded-full border border-[#c29d59] text-[#1a3a34] hover:bg-amber-50 text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Konfirmasi via WhatsApp Admin
                </a>
              </div>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div className="mb-6 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-[12.5px] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

          {/* STEP 1: Profil Usaha */}
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-newsreader text-2xl font-semibold text-[#1a3a34] pb-3 border-b border-[#e8e2d9]">
                Langkah 1: Identitas & Kategori Usaha
              </h3>

              <div>
                <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Nama Usaha / Homestay / Komunitas Wisata
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Amir Hakim Homestay Hariara Pohan"
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Kategori Layanan
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] font-medium focus:outline-none focus:border-[#1a3a34] cursor-pointer"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Nama Penanggung Jawab / Pemilik
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nama lengkap sesuai KTP"
                    value={formData.ownerName}
                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Nomor WhatsApp Operasional
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="081234567890"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Email Usaha (Untuk Login)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      placeholder="usaha@gmail.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Kata Sandi (Min. 8 Karakter)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Konfirmasi Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="••••••••"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Wilayah & Legalitas */}
          {step === 2 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-newsreader text-2xl font-semibold text-[#1a3a34] pb-3 border-b border-[#e8e2d9]">
                Langkah 2: Lokasi Operasional & Legalitas
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Kabupaten di Kawasan Kaldera
                  </label>
                  <select
                    value={formData.regency}
                    onChange={(e) => setFormData({ ...formData, regency: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] font-medium focus:outline-none focus:border-[#1a3a34] cursor-pointer"
                  >
                    {regencies.map((r) => (
                      <option key={r} value={r}>
                        Kabupaten {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Nomor Induk Kependudukan (NIK KTP)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="16 digit NIK pemilik"
                    value={formData.nikKtp}
                    onChange={(e) => setFormData({ ...formData, nikKtp: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Alamat Lengkap Lokasi Usaha
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Jalan, Desa, Kecamatan, dan patokan lokasi dekat geosite kaldera..."
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 text-[12px] text-amber-900 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Bagi UMKM mikro dan kelompok pengrajin lokal yang belum memiliki NIB (Nomor Induk Berusaha), Anda tetap dapat mendaftar menggunakan NIK KTP penanggung jawab usaha.
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: Rekening Pencairan */}
          {step === 3 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-newsreader text-2xl font-semibold text-[#1a3a34] pb-3 border-b border-[#e8e2d9]">
                Langkah 3: Informasi Rekening Pencairan Dana
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Nama Bank
                  </label>
                  <select
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] font-medium focus:outline-none focus:border-[#1a3a34] cursor-pointer"
                  >
                    <option value="Bank Sumut">Bank Sumut</option>
                    <option value="Bank Mandiri">Bank Mandiri</option>
                    <option value="Bank BRI">Bank BRI</option>
                    <option value="Bank BCA">Bank BCA</option>
                    <option value="Bank BNI">Bank BNI</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                    Nomor Rekening
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 1234567890"
                    value={formData.accountNumber}
                    onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Nama Pemilik Rekening
                </label>
                <input
                  type="text"
                  required
                  placeholder="Harus sesuai dengan nama buku tabungan"
                  value={formData.accountHolder}
                  onChange={(e) => setFormData({ ...formData, accountHolder: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-start gap-2.5 text-[12px] text-[#575e5b] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreePact}
                    onChange={(e) => setAgreePact(e.target.checked)}
                    required
                    className="mt-0.5 rounded text-[#1a3a34]"
                  />
                  <span>
                    Saya menyatakan bahwa data yang saya kirimkan adalah sah dan menyetujui Pakta Integritas Pelayanan Pariwisata Ramah & Berstandar Kaldera Danau Toba.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-8 mt-8 border-t border-[#e8e2d9]">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setStep(step - 1);
                }}
                className="px-5 py-2.5 rounded-full border border-[#e8e2d9] hover:bg-[#faf8f5] text-[12px] font-semibold text-[#1a3a34] flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleNext}
              className="px-7 py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold uppercase tracking-wider transition-colors shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              <span>
                {isSubmitting
                  ? "Mengirim..."
                  : step === 3
                  ? "Kirim Pendaftaran Mitra"
                  : "Lanjutkan"}
              </span>
              <ArrowRight className="w-4 h-4 text-[#c29d59]" />
            </button>
          </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
