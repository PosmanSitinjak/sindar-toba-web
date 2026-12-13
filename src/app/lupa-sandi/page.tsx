"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Mail,
  Lock,
  CheckCircle2,
  KeyRound,
  ArrowRight,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { resetTravelerPassword } from "@/lib/auth";
import { resetMitraPassword } from "@/lib/mitra";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export default function LupaSandiPage() {
  const [accountType, setAccountType] = useState<"user" | "mitra">("user");
  const [step, setStep] = useState<"request" | "verify" | "recovery_link" | "success">("request");
  const [identifier, setIdentifier] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [deliveredVia, setDeliveredVia] = useState<string | null>(null);
  const [showManualOtpForm, setShowManualOtpForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));

    const role = (params.get("role") || "").toLowerCase().trim();
    if (role === "mitra") {
      setAccountType("mitra");
    }

    // Tangkap pesan error bila link reset email sudah kedaluwarsa / tidak valid
    const urlErrorDesc =
      params.get("error_description") || hashParams.get("error_description");
    const urlErrorCode = params.get("error_code") || hashParams.get("error_code");
    if (urlErrorDesc || urlErrorCode) {
      setErrorMessage(
        urlErrorCode === "otp_expired" || (urlErrorDesc || "").toLowerCase().includes("expired")
          ? "Tautan pemulihan kata sandi sudah kedaluwarsa atau pernah digunakan. Silakan minta tautan baru."
          : decodeURIComponent(urlErrorDesc || "Tautan pemulihan tidak valid. Silakan minta tautan baru.")
      );
      window.history.replaceState(null, "", "/lupa-sandi");
      return;
    }

    const isRecoveryHash =
      hashParams.get("type") === "recovery" && Boolean(hashParams.get("access_token"));
    const pkceCode = params.get("code");

    if (!isSupabaseConfigured || !supabase) return;

    const activateRecoverySession = (email?: string | null) => {
      setAccountType("user");
      if (email) {
        setRecoveryEmail(email);
        setIdentifier(email);
      }
      setErrorMessage(null);
      setInfoMessage("Tautan pemulihan dari email terverifikasi! Silakan buat kata sandi baru Anda.");
      setStep("recovery_link");
    };

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (isRecoveryHash && session?.user)) {
        activateRecoverySession(session?.user?.email);
      }
    });

    if (pkceCode) {
      supabase.auth
        .exchangeCodeForSession(pkceCode)
        .then(({ data, error }) => {
          if (error) {
            setErrorMessage(
              "Tautan pemulihan sudah kedaluwarsa atau tidak valid. Silakan kirim ulang permintaan reset sandi."
            );
          } else if (data?.session) {
            activateRecoverySession(data.session.user?.email);
          }
          window.history.replaceState(null, "", "/lupa-sandi");
        })
        .catch(() => {});
    } else if (isRecoveryHash) {
      const accessToken = hashParams.get("access_token") || "";
      const refreshToken = hashParams.get("refresh_token") || "";
      supabase.auth
        .getSession()
        .then(async ({ data }) => {
          if (data?.session?.user) {
            activateRecoverySession(data.session.user.email);
            window.history.replaceState(null, "", "/lupa-sandi");
            return;
          }
          if (accessToken && refreshToken) {
            const { data: setData, error: setErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!setErr && setData?.session?.user) {
              activateRecoverySession(setData.session.user.email);
              window.history.replaceState(null, "", "/lupa-sandi");
            }
          }
        })
        .catch(() => {});
    }

    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  const loginPath = accountType === "mitra" ? "/mitra/login" : "/masuk";

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setDeliveredVia(null);
    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage(
        accountType === "mitra"
          ? "Silakan masukkan email usaha, nomor WhatsApp, atau kode mitra Anda."
          : "Silakan masukkan email atau nomor WhatsApp Anda."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          accountType,
          identifier: cleanId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setErrorMessage(data?.error || "Gagal mengirim permintaan pemulihan sandi.");
        return;
      }
      setDeliveredVia(data.deliveredVia || null);
      if (data.deliveredVia === "supabase_email") {
        setShowManualOtpForm(false);
        setOtpCode("");
        setInfoMessage(
          `Tautan Reset Kata Sandi telah dikirim ke email ${data.maskedTarget || cleanId}. Buka kotak masuk atau folder Spam Anda lalu klik tautan di email tersebut (halaman ini akan otomatis membuka form kata sandi baru).`
        );
      } else {
        setShowManualOtpForm(true);
        setInfoMessage(data.message || "Kode OTP verifikasi telah diproses di server.");
      }
      setStep("verify");
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server OTP. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMessage("Silakan masukkan kode OTP verifikasi 6 digit angka.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok. Harap periksa kembali.");
      return;
    }

    setIsSubmitting(true);
    try {
      const verifyRes = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          accountType,
          identifier: identifier.trim(),
          otpCode: otpCode.trim(),
          newPassword,
        }),
      });
      const verifyData = await verifyRes.json();

      if (!verifyRes.ok || !verifyData?.ok) {
        setErrorMessage(verifyData?.error || "Kode OTP tidak valid atau kedaluwarsa.");
        return;
      }

      const targetId =
        verifyData.resolvedEmail || verifyData.resolvedCode || identifier.trim();
      const res =
        accountType === "mitra"
          ? await resetMitraPassword({ identifier: targetId, newPassword })
          : await resetTravelerPassword({ identifier: targetId, newPassword });

      if (!res.ok) {
        setErrorMessage(res.error || "Gagal menyinkronkan kata sandi lokal.");
        return;
      }

      setErrorMessage(null);
      setInfoMessage(null);
      setStep("success");
    } catch {
      setErrorMessage("Gagal memverifikasi OTP ke server. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecoveryLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (newPassword.length < 8) {
      setErrorMessage("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok. Harap periksa kembali.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await resetTravelerPassword({
        identifier: recoveryEmail || identifier.trim() || "wisatawan",
        newPassword,
        requireRemoteUpdate: true,
      });

      if (!res.ok) {
        setErrorMessage(res.error || "Gagal memperbarui kata sandi.");
        return;
      }

      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut().catch(() => {});
      }

      setErrorMessage(null);
      setInfoMessage(null);
      setStep("success");
    } catch {
      setErrorMessage("Gagal memperbarui kata sandi ke server. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf8f5] flex flex-col justify-between py-6 text-[#1a3a34]">
      {/* Top Header Bar */}
      <header className="px-6 max-w-[1280px] w-full mx-auto flex items-center justify-between">
        <Link
          href={loginPath}
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#1a3a34] hover:text-[#b8653a] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>
            {accountType === "mitra"
              ? "Kembali ke Login Mitra"
              : "Kembali ke Halaman Masuk"}
          </span>
        </Link>
      </header>

      {/* Main Recovery Form */}
      <main className="flex-grow flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white border border-[#e8e2d9] rounded-3xl p-8 sm:p-10 shadow-[0px_20px_45px_-15px_rgba(26,58,52,0.12)]">
          {/* Logo Brand */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 flex items-center justify-center">
            <Image
              src="/logo.png"
              alt="SINDAR TOBA"
              width={80}
              height={80}
              className="w-full h-full object-contain"
            />
          </div>

          {/* Account Type Switcher */}
          {step === "request" && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#faf8f5] border border-[#e8e2d9] mb-5">
              <button
                type="button"
                onClick={() => {
                  setAccountType("user");
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                className={`py-1.5 rounded-full text-[11.5px] font-semibold transition-all ${
                  accountType === "user"
                    ? "bg-[#1a3a34] text-white shadow-sm"
                    : "text-[#575e5b] hover:text-[#1a3a34]"
                }`}
              >
                Akun Wisatawan
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccountType("mitra");
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                className={`py-1.5 rounded-full text-[11.5px] font-semibold transition-all ${
                  accountType === "mitra"
                    ? "bg-[#1a3a34] text-[#c29d59] shadow-sm"
                    : "text-[#575e5b] hover:text-[#1a3a34]"
                }`}
              >
                Akun Mitra Usaha
              </button>
            </div>
          )}

          {/* Error / Info Banner */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {errorMessage}
            </div>
          )}
          {infoMessage && (
            <div
              className={`mb-5 p-3 rounded-xl text-xs font-medium border flex items-start gap-2 ${
                deliveredVia === "challenge_only"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
            >
              {deliveredVia === "challenge_only" && (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{infoMessage}</span>
            </div>
          )}

          {/* STEP 1: Masukkan Email, WhatsApp, atau Kode Mitra */}
          {step === "request" && (
            <div>
              <div className="text-center mb-6">
                <span className="font-cinzel text-[11px] font-semibold text-[#c29d59] tracking-[2.5px] uppercase block mb-1">
                  {accountType === "mitra" ? "Keamanan Portal Mitra" : "Keamanan Akun"}
                </span>
                <h1 className="font-newsreader text-2xl sm:text-3xl font-semibold text-[#1a3a34] tracking-tight">
                  {accountType === "mitra" ? "Reset Sandi Mitra" : "Lupa Kata Sandi?"}
                </h1>
                <p className="text-[12.5px] sm:text-[13px] text-[#575e5b] mt-2 leading-relaxed">
                  {accountType === "mitra"
                    ? "Masukkan email usaha, nomor WhatsApp, atau kode mitra (MIT-...) terdaftar untuk menerima kode OTP verifikasi."
                    : "Masukkan alamat email terdaftar Anda (atau nomor WhatsApp) untuk menerima tautan / kode OTP pemulihan kata sandi."}
                </p>
              </div>

              <form onSubmit={handleRequestReset} className="space-y-4">
                <div>
                  <label className="text-[11px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1">
                    {accountType === "mitra"
                      ? "Email Usaha, WhatsApp, atau Kode Mitra"
                      : "Email atau Nomor WhatsApp Terdaftar"}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder={
                        accountType === "mitra"
                          ? "contoh.sindartoba@gmail.com / MIT-KUL-01"
                          : "contoh@gmail.com / 0812..."
                      }
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 mt-4 active:scale-95 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 text-[#c29d59] animate-spin" />
                      <span>Mengirim Permintaan Pemulihan...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4 text-[#c29d59]" />
                      <span>Kirim Tautan / Kode Pemulihan</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* STEP 2A: Verifikasi lewat Tautan Email (Recovery Session) */}
          {step === "recovery_link" && (
            <div>
              <div className="text-center mb-6">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h2 className="font-newsreader text-2xl font-semibold text-[#1a3a34]">
                  Atur Kata Sandi Baru
                </h2>
                {recoveryEmail && (
                  <p className="text-[12px] text-[#575e5b] mt-1">
                    Akun terverifikasi:{" "}
                    <strong className="text-[#1a3a34]">{recoveryEmail}</strong>
                  </p>
                )}
              </div>

              <form onSubmit={handleRecoveryLinkSubmit} className="space-y-4">
                <div>
                  <label className="text-[11.5px] font-bold text-[#1f2937] uppercase tracking-wider block mb-1">
                    Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      placeholder="Minimal 8 karakter"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] font-bold text-[#1f2937] uppercase tracking-wider block mb-1">
                    Konfirmasi Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      placeholder="Ulangi kata sandi baru"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 mt-4 active:scale-95 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 text-[#c29d59] animate-spin" />
                      <span>Menyimpan Kata Sandi Baru...</span>
                    </>
                  ) : (
                    <span>Simpan Kata Sandi Baru</span>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* STEP 2B: Verifikasi OTP 6 Digit & Atur Sandi Baru */}
          {step === "verify" && (
            <div>
              <div className="text-center mb-5">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h2 className="font-newsreader text-2xl font-semibold text-[#1a3a34]">
                  {deliveredVia === "supabase_email"
                    ? "Cek Email & Klik Tautan Reset"
                    : "Verifikasi Kode OTP"}
                </h2>
                <p className="text-[12px] text-[#575e5b] mt-1">
                  Target pemulihan akun {accountType === "mitra" ? "Mitra" : "Wisatawan"}:{" "}
                  <strong className="text-[#1a3a34]">{identifier}</strong>.
                </p>
              </div>

              {deliveredVia === "supabase_email" && (
                <div className="mb-5 p-4 rounded-2xl bg-[#faf8f5] border border-[#c29d59]/60 text-[12px] text-[#1a3a34] leading-relaxed space-y-2.5">
                  <strong className="block text-[13px]">Langkah Selanjutnya:</strong>
                  <ol className="list-decimal list-inside space-y-1.5 text-[#2c3531]">
                    <li>
                      Buka email terbaru dari <strong>Supabase Auth</strong> (<em>&ldquo;Reset your password&rdquo;</em>) di kotak masuk atau folder <em>Spam</em>.
                    </li>
                    <li>
                      Klik atau tap tautan biru <strong>Reset password</strong> di dalam email tersebut.
                    </li>
                    <li>
                      Anda akan otomatis masuk ke halaman <strong>Atur Kata Sandi Baru</strong> tanpa perlu memasukkan kode OTP.
                    </li>
                  </ol>
                  <p className="text-[11px] text-[#575e5b] pt-1 border-t border-[#e8e2d9]">
                    Tips: Jika Anda membuka Gmail di HP namun ingin mengganti sandi di laptop, tekan &amp; tahan tautan <strong>Reset password</strong> → Salin URL → buka di browser laptop Anda.
                  </p>
                  {!showManualOtpForm && (
                    <button
                      type="button"
                      onClick={() => setShowManualOtpForm(true)}
                      className="text-[11px] font-semibold text-[#b8653a] hover:underline pt-1 block"
                    >
                      Email Anda berisi kode 6 digit OTP? Klik di sini untuk input manual
                    </button>
                  )}
                </div>
              )}

              {showManualOtpForm ? (
                <form onSubmit={handleVerifyReset} className="space-y-4">
                  <div>
                    <label className="text-[11.5px] font-bold text-[#1f2937] uppercase tracking-wider block mb-1">
                      Kode OTP Verifikasi (6 Digit)
                    </label>
                    <input
                      type="text"
                      name="otpCode"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={6}
                      placeholder="Contoh: 123456"
                      value={otpCode}
                      onChange={(e) => {
                        setOtpCode(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[15px] font-mono tracking-widest text-center text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-[#1f2937] uppercase tracking-wider block mb-1">
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        name="newPassword"
                        autoComplete="new-password"
                        required
                        placeholder="Minimal 8 karakter"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11.5px] font-bold text-[#1f2937] uppercase tracking-wider block mb-1">
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        name="confirmNewPassword"
                        autoComplete="new-password"
                        required
                        placeholder="Ulangi kata sandi baru"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 mt-4 active:scale-95 disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 text-[#c29d59] animate-spin" />
                        <span>Menyimpan Kata Sandi...</span>
                      </>
                    ) : (
                      <span>Simpan Kata Sandi Baru</span>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("request");
                        setErrorMessage(null);
                        setInfoMessage(null);
                        setDeliveredVia(null);
                        setShowManualOtpForm(false);
                      }}
                      className="text-xs text-[#575e5b] hover:text-[#1a3a34] underline"
                    >
                      Ganti email/nomor atau kirim ulang tautan/kode
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("request");
                      setErrorMessage(null);
                      setInfoMessage(null);
                      setDeliveredVia(null);
                      setShowManualOtpForm(false);
                    }}
                    className="text-xs text-[#575e5b] hover:text-[#1a3a34] underline"
                  >
                    Belum menerima email? Ganti email atau kirim ulang tautan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Sukses */}
          {step === "success" && (
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4 border border-emerald-300">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="font-newsreader text-2xl font-bold text-[#1a3a34] mb-2">
                Kata Sandi Diperbarui!
              </h2>
              <p className="text-[13px] text-[#575e5b] leading-relaxed mb-6">
                Kata sandi baru akun {accountType === "mitra" ? "mitra " : ""}Anda telah aktif. Anda kini dapat masuk kembali ke SINDAR TOBA.
              </p>
              <div className="space-y-3">
                <Link
                  href={loginPath}
                  className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[12px] font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <span>
                    {accountType === "mitra"
                      ? "Masuk Portal Mitra"
                      : "Masuk dengan Kata Sandi Baru"}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#c29d59]" />
                </Link>
              </div>
            </div>
          )}

          {/* Footer note */}
          <div className="mt-8 pt-5 border-t border-[#e8e2d9] text-center">
            <p className="text-[12px] text-[#575e5b]">
              Ingat kata sandi Anda?{" "}
              <Link href={loginPath} className="font-semibold text-[#1a3a34] hover:text-[#b8653a]">
                Masuk di sini
              </Link>
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-[11px] text-[#575e5b]">
        © 2026 SINDAR TOBA • Ekosistem Pariwisata &amp; UMKM Kaldera Danau Toba
      </footer>
    </div>
  );
}
