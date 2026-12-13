"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  Lock,
  Clock,
  X,
  RefreshCw,
  AlertCircle,
  MessageCircle,
  User,
  Phone,
  Mail,
  Download,
  LogIn,
  HelpCircle,
  Upload,
  Image as ImageIcon,
  Receipt,
  Tag,
  Star,
  Sparkles,
} from "lucide-react";
import OfficialQrisCard from "./OfficialQrisCard";
import { generateQrDataUrl } from "@/lib/qris";
import { SITE_CONFIG, evaluatePromoCode } from "@/lib/config";
import { fetchMitraProfileOverridesWithSync } from "@/lib/mitra";
import {
  ACQUISITION_CHANNELS,
  AcquisitionChannel,
  FEEDBACK_CATEGORIES,
  FeedbackCategory,
  captureAcquisitionChannelFromUrl,
  countCustomerOrders,
  generateCustomerCode,
  submitFeedbackWithSync,
} from "@/lib/analytics";
import { openPrintableReceipt } from "@/lib/receipt";
import {
  compressProofImage,
  packTicketAddons,
  toSafeIsoDate,
  unpackTicketAddons,
} from "@/lib/ticketMeta";

export type PaymentChannel = "qris";

export interface CheckoutItem {
  id: string;
  title: string;
  geositeLabel: string;
  visitDate: string;
  visitTime: string;
  visitorsCount: number;
  visitorsLabel: string;
  addons: string[];
  totalAmount: number;
  location: string;
  organizerName: string;
  organizerPhone: string;
  mitraCode?: string;
}

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: CheckoutItem;
}

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

function loadMidtransSnapScript(clientKey: string, isProduction: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.snap) {
      resolve(true);
      return;
    }
    const scriptId = "midtrans-snap-script";
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.snap)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = isProduction
      ? "https://app.midtrans.com/snap/snap.js"
      : "https://app.sandbox.midtrans.com/snap/snap.js";
    script.setAttribute("data-client-key", clientKey);
    script.onload = () => resolve(Boolean(window.snap));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PaymentModal({ isOpen, onClose, item }: PaymentModalProps) {
  const [step, setStep] = useState<"method" | "pay" | "success">("method");
  const [isInitializing, setIsInitializing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Traveler identity (prefilled from session if logged in)
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [acquisitionChannel, setAcquisitionChannel] =
    useState<AcquisitionChannel>("Website Langsung");

  // Promo & repeat buyer states
  const [isRepeatBuyer, setIsRepeatBuyer] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoFeedback, setPromoFeedback] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);

  // Mitra custom QRIS support (uploaded from Mitra Dashboard)
  const [mitraQrisUrl, setMitraQrisUrl] = useState<string | null>(null);
  const [selectedQrisSource, setSelectedQrisSource] = useState<"platform" | "mitra">("platform");

  // Post-transaction quick feedback states
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [fbRating, setFbRating] = useState(5);
  const [fbCategory, setFbCategory] =
    useState<FeedbackCategory>("Alur Pemesanan & UI");
  const [fbComment, setFbComment] = useState("");
  const [fbRecommend, setFbRecommend] = useState(true);
  const [isSubmittingFb, setIsSubmittingFb] = useState(false);
  const [fbSubmitted, setFbSubmitted] = useState(false);

  // Payment session details
  const [bookingCode, setBookingCode] = useState("");
  const [finalAmount, setFinalAmount] = useState(item.totalAmount);
  const [paymentRefInput, setPaymentRefInput] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState<string>("");
  const [proofFileName, setProofFileName] = useState<string>("");
  const [secondsLeft, setSecondsLeft] = useState(900); // 15 minutes
  const [issuedTicket, setIssuedTicket] = useState<any | null>(null);
  const [ticketQrUrl, setTicketQrUrl] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const discountedSubtotal = Math.max(0, item.totalAmount - discountAmount);

  useEffect(() => {
    if (!isOpen) return;
    setStep("method");
    setErrorMessage(null);
    setPaymentRefInput("");
    setProofDataUrl("");
    setProofFileName("");
    setIssuedTicket(null);
    setTicketQrUrl("");
    setSecondsLeft(900);
    setPromoInput("");
    setAppliedPromoCode("");
    setDiscountAmount(0);
    setPromoFeedback(null);
    setShowFeedbackForm(false);
    setFbRating(5);
    setFbCategory("Alur Pemesanan & UI");
    setFbComment("");
    setFbRecommend(true);
    setFbSubmitted(false);
    setSelectedQrisSource("platform");
    setMitraQrisUrl(null);

    if (typeof window !== "undefined") {
      const role = localStorage.getItem("sindar_role");
      const name = localStorage.getItem("sindar_user_name") || "";
      const email = localStorage.getItem("sindar_user_email") || "";
      const phone = localStorage.getItem("sindar_user_phone") || "";
      setIsLoggedIn(role === "user");
      setCustomerName(name);
      setCustomerEmail(email);
      setCustomerPhone(phone === "-" ? "" : phone);
      setAcquisitionChannel(captureAcquisitionChannelFromUrl());

      if (item.mitraCode) {
        const localQris = localStorage.getItem(`sindar_mitra_qris_${item.mitraCode}`);
        if (localQris) {
          setMitraQrisUrl(localQris);
        }
        fetchMitraProfileOverridesWithSync(item.mitraCode)
          .then((ovr) => {
            if (ovr?.qrisImage) {
              setMitraQrisUrl(ovr.qrisImage);
            }
          })
          .catch(() => {});
      }
    }
  }, [isOpen, item.mitraCode]);

  // Detect repeat buyer status from localStorage & Supabase
  useEffect(() => {
    if (!isOpen) return;
    const identifier = customerEmail.trim() || customerPhone.trim();
    if (!identifier) {
      setIsRepeatBuyer(false);
      return;
    }

    const localCount = countCustomerOrders(identifier);
    if (localCount > 0) {
      setIsRepeatBuyer(true);
      return;
    }

    let cancelled = false;
    if (isSupabaseConfigured && supabase) {
      const targetCode = generateCustomerCode(identifier);
      const cleanEmail = customerEmail.trim().toLowerCase();
      const cleanPhoneDigits = customerPhone.replace(/\D/g, "");

      supabase
        .from("tickets")
        .select("addons, status")
        .order("created_at", { ascending: false })
        .limit(100)
        .then(({ data, error }) => {
          if (cancelled || error || !Array.isArray(data)) return;
          const hasPriorOrder = data.some((row: any) => {
            if ((row.status || "").toLowerCase().includes("ditolak")) return false;
            const { meta } = unpackTicketAddons(row.addons);
            if (meta.customerCode && meta.customerCode === targetCode) return true;
            if (
              cleanEmail &&
              meta.customerEmail &&
              meta.customerEmail.trim().toLowerCase() === cleanEmail
            ) {
              return true;
            }
            if (
              cleanPhoneDigits.length >= 8 &&
              meta.customerPhone &&
              meta.customerPhone.replace(/\D/g, "") === cleanPhoneDigits
            ) {
              return true;
            }
            return false;
          });
          setIsRepeatBuyer(hasPriorOrder);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, customerEmail, customerPhone]);

  useEffect(() => {
    if (!isOpen || step !== "pay") return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, step]);

  if (!isOpen) return null;

  const handleApplyPromo = (codeOverride?: string) => {
    const codeToTry = (codeOverride ?? promoInput).trim().toUpperCase();
    if (codeOverride) setPromoInput(codeToTry);
    const res = evaluatePromoCode(codeToTry, item.totalAmount, isRepeatBuyer);
    setPromoFeedback({ valid: res.valid, message: res.message });
    if (res.valid) {
      setAppliedPromoCode(res.rule?.code || codeToTry);
      setDiscountAmount(res.discount);
    } else {
      setAppliedPromoCode("");
      setDiscountAmount(0);
    }
  };

  const handleClearPromo = () => {
    setPromoInput("");
    setAppliedPromoCode("");
    setDiscountAmount(0);
    setPromoFeedback(null);
  };

  const handleSubmitQuickFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issuedTicket) return;
    setIsSubmittingFb(true);
    try {
      await submitFeedbackWithSync({
        bookingCode: issuedTicket.bookingCode,
        customerCode: issuedTicket.customerCode,
        customerName: issuedTicket.customerName || customerName.trim() || "Wisatawan",
        product: issuedTicket.destination,
        rating: fbRating,
        category: fbCategory,
        comment:
          fbComment.trim() ||
          `Rating ${fbRating}/5 pada kategori ${fbCategory}`,
        wouldRecommend: fbRecommend,
      });
      setFbSubmitted(true);
    } finally {
      setIsSubmittingFb(false);
    }
  };

  const formatCountdown = (sec: number) => {
    const mins = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const secs = (sec % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Mohon pilih file gambar (JPG, PNG, atau WEBP) untuk bukti pembayaran.");
      return;
    }
    setErrorMessage(null);
    setIsUploadingProof(true);
    try {
      const compressedDataUrl = await compressProofImage(file, 1080, 0.78);
      // Upload compressed image directly to Supabase Storage via /api/upload/proof
      const blobRes = await fetch(compressedDataUrl);
      const blob = await blobRes.blob();
      const uploadForm = new FormData();
      uploadForm.append("file", new File([blob], file.name || "proof.jpg", { type: "image/jpeg" }));
      uploadForm.append("bookingCode", bookingCode || "ST-PROOF");

      const uploadHttp = await fetch("/api/upload/proof", {
        method: "POST",
        body: uploadForm,
      });
      const uploadJson = await uploadHttp.json().catch(() => null);

      if (uploadHttp.ok && uploadJson?.ok && uploadJson?.publicUrl) {
        setProofDataUrl(uploadJson.publicUrl);
        setProofFileName(file.name);
      } else {
        // Fallback ke dataURL terkompresi ringan apabila bucket Storage belum siap
        const lightweight = await compressProofImage(file, 600, 0.62);
        setProofDataUrl(lightweight);
        setProofFileName(file.name);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Gagal memproses foto bukti pembayaran.");
    } finally {
      setIsUploadingProof(false);
    }
  };

  const persistBooking = async (params: {
    code: string;
    paidAmount: number;
    status: string;
    escrowStatus: string;
    referenceNote: string;
    proofImage?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const ticketId = `TKT-${Date.now().toString().slice(-6)}`;
    const channelLabel =
      selectedQrisSource === "mitra" && mitraQrisUrl
        ? `QRIS Mitra (${item.organizerName})`
        : "QRIS Resmi SINDAR TOBA";
    const identifier = customerEmail.trim() || customerPhone.trim() || customerName.trim();
    const customerCode = generateCustomerCode(identifier);

    const metaPayload = {
      customerCode,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim() || undefined,
      customerPhone: customerPhone.trim(),
      paymentChannel: channelLabel,
      paymentRef: params.referenceNote,
      proofDataUrl: params.proofImage || undefined,
      acquisitionChannel,
      grossAmount: item.totalAmount,
      discountAmount,
      promoCode: appliedPromoCode || undefined,
      isRepeatBuyer,
      visitDateDisplay: item.visitDate,
      purchasedAt: nowIso,
    };

    const newTicket = {
      id: ticketId,
      bookingCode: params.code,
      customerCode,
      destination: item.title,
      geosite: item.geositeLabel,
      date: item.visitDate,
      time: item.visitTime,
      visitors: item.visitorsLabel,
      visitorsCount: item.visitorsCount,
      addons: item.addons,
      grossAmount: item.totalAmount,
      discountAmount,
      promoCode: appliedPromoCode || undefined,
      isRepeatBuyer,
      totalPaidNumeric: params.paidAmount,
      totalPaid: `Rp ${params.paidAmount.toLocaleString("id-ID")}`,
      status: params.status,
      location: item.location,
      organizerPhone: item.organizerPhone,
      organizerName: item.organizerName,
      paymentChannel: channelLabel,
      paymentReference: params.referenceNote,
      proofDataUrl: params.proofImage || "",
      acquisitionChannel,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      purchasedAt: nowIso,
    };

    const newTrx = {
      trxId: `TRX-${params.code}`,
      bookingCode: params.code,
      dateISO: nowIso,
      dateFormatted: new Date(nowIso).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      time:
        new Date(nowIso).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB",
      customerCode,
      traveler: customerName.trim() || "Wisatawan",
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      item: `${item.visitorsCount}x ${item.title}${
        item.addons.length > 0 ? " + " + item.addons[0] : ""
      }`,
      quantity: item.visitorsCount,
      grossAmount: item.totalAmount,
      discountAmount,
      netAmount: params.paidAmount,
      promoCode: appliedPromoCode || undefined,
      isRepeatBuyer,
      amount: `Rp ${params.paidAmount.toLocaleString("id-ID")}`,
      channel: channelLabel,
      acquisitionChannel,
      escrowStatus: params.escrowStatus,
      referenceNote: params.referenceNote,
      proofDataUrl: params.proofImage || "",
    };

    if (isSupabaseConfigured && supabase) {
      let accessToken: string | null = null;
      let authUserId: string | null = null;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.user?.id) {
          authUserId = sessionData.session.user.id;
          accessToken = sessionData.session.access_token || null;
        }
      } catch {
        authUserId = null;
        accessToken = null;
      }

      const packedAddons = packTicketAddons(item.addons, metaPayload);
      const safeVisitDate = toSafeIsoDate(item.visitDate);

      let persistedViaServer = false;
      try {
        const ticketRes = await fetch("/api/tickets", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            id: ticketId,
            destinationId: item.id,
            bookingCode: params.code,
            destinationName: item.title,
            geositeLabel: item.geositeLabel,
            visitDate: safeVisitDate,
            visitTime: item.visitTime,
            visitors: item.visitorsCount,
            addons: packedAddons,
            totalPaid: params.paidAmount,
            status: params.status,
            location: item.location,
            organizerName: item.organizerName,
            organizerPhone: item.organizerPhone,
          }),
        });
        const ticketJson = await ticketRes.json().catch(() => null);
        if (ticketRes.ok && ticketJson?.ok) {
          persistedViaServer = true;
        } else if (ticketRes.status !== 503) {
          throw new Error(
            ticketJson?.error || "Gagal menyimpan data transaksi ke server."
          );
        }
      } catch (serverErr: any) {
        if (
          serverErr instanceof Error &&
          !String(serverErr.message).toLowerCase().includes("fetch")
        ) {
          setErrorMessage(serverErr.message);
          return false;
        }
      }

      if (!persistedViaServer) {
        try {
          const baseRow = {
            id: ticketId,
            user_id: authUserId,
            booking_code: params.code,
            destination_name: item.title,
            geosite_label: item.geositeLabel,
            visit_date: safeVisitDate,
            visit_time: item.visitTime,
            visitors: item.visitorsCount,
            addons: packedAddons,
            total_paid: params.paidAmount,
            status: params.status,
            location: item.location,
            organizer_name: item.organizerName,
            organizer_phone: item.organizerPhone,
          };

          const { error: firstErr } = await supabase.from("tickets").insert({
            ...baseRow,
            destination_id: item.id,
          });

          // Fallback if item.id is an experience or itinerary not in destinations table
          if (firstErr) {
            const { error: secondErr } = await supabase.from("tickets").insert({
              ...baseRow,
              destination_id: null,
            });
            if (secondErr) {
              setErrorMessage(
                `Gagal mencatat tiket ke database: ${secondErr.message}. Silakan coba lagi.`
              );
              return false;
            }
          }
        } catch (err: any) {
          console.error("Supabase ticket insert error:", err);
          setErrorMessage("Koneksi ke database bermasalah. Tiket belum tercatat, silakan coba lagi.");
          return false;
        }
      }
    }

    if (typeof window !== "undefined") {
      try {
        const storedTkt = JSON.parse(
          localStorage.getItem("sindar_purchased_tickets") || "[]"
        );
        localStorage.setItem(
          "sindar_purchased_tickets",
          JSON.stringify([newTicket, ...storedTkt])
        );

        const storedTrx = JSON.parse(
          localStorage.getItem("sindar_transactions") || "[]"
        );
        localStorage.setItem(
          "sindar_transactions",
          JSON.stringify([newTrx, ...storedTrx])
        );
      } catch (err) {
        console.error("LocalStorage write error:", err);
      }
    }

    if (params.status.toLowerCase().includes("lunas")) {
      generateQrDataUrl(newTicket.bookingCode, 240).then((url) => {
        setTicketQrUrl(url);
      });
    } else {
      setTicketQrUrl("");
    }

    setIssuedTicket(newTicket);
    setStep("success");
    return true;
  };

  const handleProceedToPayment = async () => {
    setErrorMessage(null);
    if (!isLoggedIn) {
      setErrorMessage(
        "Anda harus masuk atau mendaftar akun terlebih dahulu untuk melanjutkan ke pembayaran tiket resmi."
      );
      return;
    }
    if (!customerName.trim() || customerPhone.replace(/\D/g, "").length < 9) {
      setErrorMessage(
        "Mohon lengkapi nama pemesan dan nomor WhatsApp aktif (minimal 9 digit) untuk pengiriman E-Tiket."
      );
      return;
    }

    setIsInitializing(true);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const newBookingCode = `ST-${new Date().getFullYear()}-${randomSuffix}`;
    setBookingCode(newBookingCode);

    if (discountedSubtotal <= 0) {
      try {
        await persistBooking({
          code: newBookingCode,
          paidAmount: 0,
          status: "Lunas (Reservasi Web Terkonfirmasi)",
          escrowStatus: "Reservasi Tanpa Pembayaran Awal",
          referenceNote: `WEB-RESERVASI-${newBookingCode}`,
        });
      } finally {
        setIsInitializing(false);
      }
      return;
    }

    try {
      const res = await fetch("/api/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: newBookingCode,
          grossAmount: item.totalAmount,
          amount: Math.max(1000, discountedSubtotal),
          promoCode: appliedPromoCode || undefined,
          isRepeatBuyer,
          itemTitle: item.title,
          quantity: item.visitorsCount,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim() || undefined,
          customerPhone: customerPhone.trim(),
          paymentMethod: "qris",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(
          data?.error || "Gagal memulai sesi pembayaran. Silakan coba lagi."
        );
        setIsInitializing(false);
        return;
      }

      if (data.mode === "midtrans" && data.token && data.clientKey) {
        const loaded = await loadMidtransSnapScript(
          data.clientKey,
          Boolean(data.isProduction)
        );
        if (loaded && window.snap) {
          setIsInitializing(false);
          window.snap.pay(data.token, {
            onSuccess: async () => {
              await persistBooking({
                code: newBookingCode,
                paidAmount: discountedSubtotal,
                status: "Lunas (Siap Digunakan)",
                escrowStatus: "Tertahan di Escrow SINDAR TOBA",
                referenceNote: `MIDTRANS-${newBookingCode}`,
              });
            },
            onPending: async () => {
              await persistBooking({
                code: newBookingCode,
                paidAmount: discountedSubtotal,
                status: "Menunggu Verifikasi Pembayaran",
                escrowStatus: "Menunggu Penyelesaian Gateway",
                referenceNote: `PENDING-${newBookingCode}`,
              });
            },
            onError: () => {
              setErrorMessage(
                "Pembayaran gagal diproses oleh gateway. Silakan coba lagi."
              );
            },
            onClose: () => {
              setErrorMessage(
                "Jendela pembayaran ditutup sebelum transaksi selesai."
              );
            },
          });
          return;
        }
        if (data.redirectUrl) {
          window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
        }
      }

      setFinalAmount(data.finalAmount || discountedSubtotal);
      setSecondsLeft(900);
      setStep("pay");
    } catch (err) {
      console.error("Payment init error:", err);
      setErrorMessage(
        "Tidak dapat terhubung ke layanan checkout. Periksa koneksi Anda."
      );
    } finally {
      setIsInitializing(false);
    }
  };

  const handleSubmitPaymentProof = async () => {
    setErrorMessage(null);
    if (!proofDataUrl) {
      setErrorMessage(
        "Mohon unggah foto/screenshot bukti pembayaran QRIS terlebih dahulu agar Admin dapat memverifikasi pesanan Anda."
      );
      return;
    }
    if (paymentRefInput.trim().length < 3) {
      setErrorMessage(
        "Mohon tuliskan nama pengirim dan aplikasi pembayar (contoh: BCA a.n. Budi / GoPay Rina)."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await persistBooking({
        code: bookingCode,
        paidAmount: finalAmount,
        status: "Menunggu Verifikasi Pembayaran",
        escrowStatus: "Menunggu Verifikasi Admin",
        referenceNote: paymentRefInput.trim(),
        proofImage: proofDataUrl,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const adminWhatsappNumber =
    SITE_CONFIG.whatsappNumber || item.organizerPhone || "6281373517459";

  const whatsappConfirmUrl = issuedTicket
    ? `https://wa.me/${adminWhatsappNumber}?text=${encodeURIComponent(
        `Horas Admin SINDAR TOBA, saya telah melakukan pembayaran QRIS & mengunggah bukti bayar di website:\n\n` +
          `Kode Booking: ${issuedTicket.bookingCode}\n` +
          `Kode Pelanggan: ${issuedTicket.customerCode}\n` +
          `Nama Pemesan: ${customerName.trim()}\n` +
          `Layanan: ${item.title}\n` +
          `Jadwal: ${item.visitDate} (${item.visitorsLabel})\n` +
          `Nominal Transfer: ${issuedTicket.totalPaid}\n` +
          `Pengirim / Ref: ${issuedTicket.paymentReference}\n\n` +
          `Mohon verifikasi pembayaran saya agar E-Tiket aktif. Terima kasih!`
      )}`
    : "#";

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-[#faf8f5] rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl border border-[#c29d59]/50 overflow-hidden text-[#1a3a34] max-h-[92vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#e8e2d9] mb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#1a3a34] text-[#c29d59] font-cinzel font-bold text-[11px] flex items-center justify-center border border-[#c29d59]">
              ST
            </div>
            <div>
              <span className="font-cinzel text-xs font-bold text-[#1a3a34] tracking-wider block">
                CHECKOUT PEMBAYARAN SINDAR TOBA
              </span>
              <span className="text-[9.5px] text-[#575e5b] uppercase tracking-wider">
                Escrow Resmi SINDAR TOBA • Verifikasi Aman
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-stone-200 text-stone-500 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Steps */}
        <div className="grid grid-cols-3 gap-2 mb-5 text-[10px] sm:text-[11px] font-semibold text-center uppercase tracking-wider">
          <div
            className={`pb-1.5 border-b-2 transition-all ${
              step === "method"
                ? "border-[#1a3a34] text-[#1a3a34] font-bold"
                : "border-emerald-700 text-emerald-800"
            }`}
          >
            1. Data Pemesan
          </div>
          <div
            className={`pb-1.5 border-b-2 transition-all ${
              step === "pay"
                ? "border-[#1a3a34] text-[#1a3a34] font-bold"
                : step === "success"
                ? "border-emerald-700 text-emerald-800"
                : "border-stone-300 text-stone-400"
            }`}
          >
            2. Scan &amp; Bukti
          </div>
          <div
            className={`pb-1.5 border-b-2 transition-all ${
              step === "success"
                ? "border-emerald-700 text-emerald-800 font-bold"
                : "border-stone-300 text-stone-400"
            }`}
          >
            3. Status Tiket
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* STEP 1: DATA PEMESAN & METODE PEMBAYARAN */}
        {step === "method" && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-white border border-[#e8e2d9] space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#1a3a34] gap-2">
                <span>{item.title}</span>
                <span className="shrink-0">
                  Rp {item.totalAmount.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between text-[#575e5b] text-[11px]">
                <span>
                  {item.visitDate} • {item.visitorsLabel}
                </span>
                <span>{item.geositeLabel}</span>
              </div>
              {item.addons.length > 0 && (
                <ul className="pt-1.5 mt-1 border-t border-[#e8e2d9]/60 space-y-0.5 text-[11px] text-[#575e5b]">
                  {item.addons.map((entry, idx) => (
                    <li key={idx} className="truncate">
                      • {entry}
                    </li>
                  ))}
                </ul>
              )}
              {discountAmount > 0 && (
                <div className="pt-1.5 mt-1 border-t border-[#e8e2d9]/70 flex justify-between text-[11.5px] font-semibold text-emerald-700">
                  <span>Diskon Promo ({appliedPromoCode}):</span>
                  <span>- Rp {discountAmount.toLocaleString("id-ID")}</span>
                </div>
              )}
            </div>

            {/* Kode Promo & Insentif Pelanggan Setia */}
            <div className="p-3.5 rounded-2xl bg-white border border-[#e8e2d9] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#b8653a]" />
                  <span>Kode Promo / Diskon</span>
                </label>
                {isRepeatBuyer && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-[#c29d59]/60 text-[10px] font-bold text-[#b8653a]">
                    <Sparkles className="w-3 h-3" />
                    Repeat Buyer
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder={
                    isRepeatBuyer ? "Pakai REPEAT15 (Diskon 15%)" : "Contoh: TOBA10 / WELCOME5K"
                  }
                  className="flex-1 px-3 py-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs font-mono uppercase text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
                {appliedPromoCode ? (
                  <button
                    type="button"
                    onClick={handleClearPromo}
                    className="px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-[11px] font-bold"
                  >
                    Hapus
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleApplyPromo()}
                    className="px-4 py-2 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-bold uppercase tracking-wider"
                  >
                    Terapkan
                  </button>
                )}
              </div>

              {/* Quick Promo Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                <span className="text-[#575e5b]">Tersedia:</span>
                {isRepeatBuyer && (
                  <button
                    type="button"
                    onClick={() => handleApplyPromo("REPEAT15")}
                    className="px-2 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-[#c29d59] text-[#b8653a] font-mono font-bold transition-colors"
                  >
                    REPEAT15 (-15%)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleApplyPromo("TOBA10")}
                  className="px-2 py-0.5 rounded-full bg-[#faf8f5] hover:bg-stone-100 border border-[#e8e2d9] text-[#1a3a34] font-mono font-semibold transition-colors"
                >
                  TOBA10 (-10%)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPromo("WELCOME5K")}
                  className="px-2 py-0.5 rounded-full bg-[#faf8f5] hover:bg-stone-100 border border-[#e8e2d9] text-[#1a3a34] font-mono font-semibold transition-colors"
                >
                  WELCOME5K (-5rb)
                </button>
              </div>

              {promoFeedback && (
                <p
                  className={`text-[11px] font-medium ${
                    promoFeedback.valid ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {promoFeedback.message}
                </p>
              )}
            </div>

            {/* Data Pemesan */}
            <div className="p-3.5 rounded-2xl bg-white border border-[#e8e2d9] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b]">
                  Data Pemesan E-Tiket
                </span>
                {!isLoggedIn ? (
                  <Link
                    href={`/masuk?redirect=${
                      typeof window !== "undefined"
                        ? window.location.pathname
                        : "/dashboard"
                    }`}
                    className="text-[11px] font-semibold text-[#b8653a] hover:underline flex items-center gap-1"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Masuk Akun</span>
                  </Link>
                ) : (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Akun Terverifikasi
                  </span>
                )}
              </div>

              {!isLoggedIn && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center justify-between">
                  <span>Anda belum masuk ke akun wisatawan.</span>
                  <Link
                    href={`/masuk?redirect=${
                      typeof window !== "undefined"
                        ? window.location.pathname
                        : "/dashboard"
                    }`}
                    className="font-bold underline text-amber-950 ml-2"
                  >
                    Masuk Sekarang →
                  </Link>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-[#575e5b] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Nama Lengkap *"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-[#575e5b] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    placeholder="No. WhatsApp Aktif *"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                  />
                </div>
              </div>

              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-[#575e5b] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="Email Akun (untuk sinkronisasi tiket)"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
              </div>

              <div>
                <label className="text-[10.5px] font-semibold text-[#575e5b] block mb-1">
                  Mengetahui SINDAR TOBA dari mana?
                </label>
                <select
                  value={acquisitionChannel}
                  onChange={(e) =>
                    setAcquisitionChannel(e.target.value as AcquisitionChannel)
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                >
                  {ACQUISITION_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Metode Pembayaran Resmi: 1 QRIS SINDAR TOBA */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block mb-2">
                Kanal Pembayaran Resmi:
              </label>

              <div className="p-3.5 rounded-2xl border-2 bg-white border-[#1a3a34] shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center font-bold text-xs border border-red-200 shrink-0">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-xs text-[#1a3a34]">
                        QRIS Resmi SINDAR TOBA
                      </span>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        NMID: ID1026553447081
                      </span>
                    </div>
                    <span className="text-[10.5px] text-[#575e5b] block mt-0.5">
                      Mendukung BCA, Mandiri, BRI, BNI, Bank Sumut, GoPay, DANA, OVO &amp; ShopeePay
                    </span>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-900 flex items-start gap-2.5 text-[11px] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-semibold">
                  Jaminan Keamanan Escrow SINDAR TOBA:
                </strong>
                Pembayaran masuk ke rekening merchant resmi{" "}
                <strong>SINDAR TOBA</strong> dan baru diteruskan ke mitra setelah
                E-Tiket Anda digunakan di lokasi.
              </div>
            </div>

            {!isLoggedIn ? (
              <Link
                href={`/masuk?redirect=${
                  typeof window !== "undefined"
                    ? window.location.pathname
                    : "/dashboard"
                }`}
                className="w-full py-3.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
              >
                <LogIn className="w-4 h-4 text-[#c29d59]" />
                <span>Masuk Akun untuk Melanjutkan Pembayaran</span>
                <ArrowRight className="w-4 h-4 text-[#c29d59]" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleProceedToPayment}
                disabled={isInitializing}
                className="w-full py-3.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
              >
                {isInitializing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Menyiapkan Tagihan QRIS...</span>
                  </>
                ) : (
                  <>
                    <span>
                      Tampilkan QRIS Pembayaran (Rp{" "}
                      {discountedSubtotal.toLocaleString("id-ID")})
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#c29d59]" />
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* STEP 2: SCAN QRIS RESMI & UNGGAH BUKTI PEMBAYARAN */}
        {step === "pay" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep("method")}
                className="text-xs text-[#575e5b] hover:text-[#1a3a34] flex items-center gap-1 font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <div className="flex items-center gap-1 text-[11px] text-amber-700 font-mono font-bold bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                <Clock className="w-3 h-3 text-amber-600" />
                <span>Batas Waktu: {formatCountdown(secondsLeft)}</span>
              </div>
            </div>

            <div className="px-3.5 py-2 rounded-xl bg-white border border-[#e8e2d9] flex items-center justify-between text-xs">
              <span className="text-[#575e5b]">Kode Booking Pesanan:</span>
              <span className="font-mono font-bold text-[#b8653a]">{bookingCode}</span>
            </div>

            {mitraQrisUrl && (
              <div className="p-2 rounded-2xl bg-white border border-[#e8e2d9] space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#575e5b] block px-1">
                  Pilih QRIS Pembayaran:
                </span>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSelectedQrisSource("platform")}
                    className={`py-2 px-2.5 rounded-xl border transition-all ${
                      selectedQrisSource === "platform"
                        ? "bg-[#1a3a34] text-white border-[#1a3a34]"
                        : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9]"
                    }`}
                  >
                    QRIS Escrow SINDAR TOBA
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedQrisSource("mitra")}
                    className={`py-2 px-2.5 rounded-xl border truncate transition-all ${
                      selectedQrisSource === "mitra"
                        ? "bg-[#1a3a34] text-[#c29d59] border-[#1a3a34]"
                        : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9]"
                    }`}
                  >
                    QRIS Mitra ({item.organizerName})
                  </button>
                </div>
              </div>
            )}

            <OfficialQrisCard
              amount={finalAmount}
              bookingCode={bookingCode}
              customQrisImage={selectedQrisSource === "mitra" ? mitraQrisUrl : null}
              merchantName={selectedQrisSource === "mitra" ? item.organizerName : undefined}
            />

            {/* Upload Bukti Bayar & Referensi Pengirim */}
            <div className="p-4 rounded-3xl bg-white border border-[#e8e2d9] shadow-sm space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1a3a34]">
                  Konfirmasi &amp; Bukti Pembayaran
                </span>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  Wajib Diisi
                </span>
              </div>

              {/* Upload Screenshot Field */}
              <div>
                <label className="text-[11px] font-semibold text-[#575e5b] block mb-1.5">
                  1. Unggah Screenshot Bukti Bayar QRIS *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleProofFileChange}
                  className="hidden"
                />

                {proofDataUrl ? (
                  <div className="p-3 rounded-2xl bg-[#faf8f5] border border-emerald-300 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={proofDataUrl}
                        alt="Pratinjau Bukti Bayar"
                        className="w-14 h-14 rounded-xl object-cover border border-[#e8e2d9] shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Bukti Siap Dikirim
                        </span>
                        <span className="text-[11px] text-[#575e5b] block truncate">
                          {proofFileName || "screenshot-qris.jpg"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#e8e2d9] text-[11px] font-semibold text-[#1a3a34] hover:bg-stone-50 shrink-0"
                    >
                      Ganti Foto
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingProof}
                    className="w-full p-4 rounded-2xl border-2 border-dashed border-[#c29d59]/60 hover:border-[#1a3a34] bg-[#faf8f5] hover:bg-stone-100/70 transition-all flex flex-col items-center justify-center gap-1.5 text-center"
                  >
                    {isUploadingProof ? (
                      <>
                        <RefreshCw className="w-5 h-5 text-[#c29d59] animate-spin" />
                        <span className="text-xs font-semibold text-[#1a3a34]">
                          Memproses gambar bukti bayar...
                        </span>
                      </>
                    ) : (
                      <>
                        <div className="w-9 h-9 rounded-full bg-white border border-[#e8e2d9] flex items-center justify-center text-[#b8653a] shadow-sm">
                          <Upload className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-[#1a3a34]">
                          Pilih Foto / Screenshot Bukti Transfer
                        </span>
                        <span className="text-[10.5px] text-[#575e5b]">
                          Format JPG, PNG, atau WEBP dari m-banking / e-wallet Anda
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Sender & Reference Field */}
              <div>
                <label className="text-[11px] font-semibold text-[#575e5b] block mb-1">
                  2. Nama Pengirim &amp; Aplikasi Pembayar / RRN *
                </label>
                <input
                  type="text"
                  placeholder="Contoh: BCA a.n. Budi Siregar / GoPay 0019283"
                  value={paymentRefInput}
                  onChange={(e) => setPaymentRefInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                />
              </div>

              <button
                type="button"
                onClick={handleSubmitPaymentProof}
                disabled={isSubmitting || isUploadingProof}
                className="w-full py-3.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Mengirim Bukti Pembayaran...</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-4 h-4 text-emerald-200" />
                    <span>Kirim Bukti Bayar &amp; Ajukan Verifikasi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: PESANAN TERCATAT & MENUNGGU VERIFIKASI / E-TIKET */}
        {step === "success" && issuedTicket && (
          <div className="space-y-4 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center border-2 border-emerald-300 shadow-md">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest block mb-0.5">
                {issuedTicket.status.includes("Lunas")
                  ? "Transaksi Terverifikasi Lunas"
                  : "Bukti Pembayaran Diterima"}
              </span>
              <h3 className="font-newsreader text-2xl font-bold text-[#1a3a34]">
                {issuedTicket.status.includes("Lunas")
                  ? "E-Tiket Anda Sudah Aktif!"
                  : "Menunggu Verifikasi Admin"}
              </h3>
              <p className="text-xs text-[#575e5b] mt-1 leading-relaxed">
                {issuedTicket.status.includes("Lunas")
                  ? "E-Tiket resmi Anda sudah aktif dan siap dipindai oleh mitra di lokasi."
                  : "Pesanan & bukti transfer Anda telah tersimpan. Tim Admin SINDAR TOBA akan mengecek mutasi QRIS dan mengaktifkan QR E-Tiket Anda."}
              </p>
            </div>

            <div className="p-4 rounded-3xl bg-white border border-[#e8e2d9] shadow-sm text-left space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#e8e2d9] gap-2">
                <div>
                  <span className="text-[9.5px] text-[#575e5b] uppercase tracking-wider block">
                    Kode Booking
                  </span>
                  <span className="font-mono text-sm font-bold text-[#b8653a]">
                    {issuedTicket.bookingCode}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    issuedTicket.status.includes("Lunas")
                      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {issuedTicket.status}
                </span>
              </div>

              <div className="text-xs space-y-1">
                <div className="font-semibold text-sm text-[#1a3a34]">
                  {issuedTicket.destination}
                </div>
                <div className="text-[#575e5b] text-[11.5px]">
                  Pemesan: <strong>{issuedTicket.customerName}</strong> (
                  <span className="font-mono">{issuedTicket.customerCode}</span>)
                </div>
                <div className="text-[#575e5b] text-[11.5px]">
                  Jadwal: <strong>{issuedTicket.date}</strong> ({issuedTicket.visitors})
                </div>
                {issuedTicket.addons?.length > 0 && (
                  <div className="text-[#575e5b] text-[11px]">
                    Layanan: {issuedTicket.addons.join(", ")}
                  </div>
                )}
                <div className="text-[#1a3a34] font-bold text-xs pt-1">
                  Nominal Bayar: {issuedTicket.totalPaid} ({issuedTicket.paymentChannel})
                </div>
                <div className="text-[#575e5b] text-[11px]">
                  Ref Pengirim: {issuedTicket.paymentReference}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] flex items-center justify-between text-[11px]">
                <span className="text-[#575e5b]">Perlindungan Dana:</span>
                <span className="font-bold text-emerald-800 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-700" /> Escrow Resmi SINDAR TOBA
                </span>
              </div>
            </div>

            {/* Scannable QR Ticket if Lunas, or Locked Notice while Pending */}
            {issuedTicket.status.includes("Lunas") && ticketQrUrl ? (
              <div className="p-4 bg-white rounded-3xl border border-[#e8e2d9] shadow-sm text-center space-y-2">
                <span className="text-[10px] font-bold text-[#c29d59] uppercase tracking-wider block font-cinzel">
                  Barcode E-Tiket Resmi SINDAR TOBA
                </span>
                <div className="w-44 h-44 mx-auto p-2 bg-white rounded-2xl border-2 border-[#1a3a34] flex items-center justify-center shadow-inner">
                  <img
                    src={ticketQrUrl}
                    alt={`Barcode E-Tiket ${issuedTicket.bookingCode}`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="font-mono text-xs font-bold text-[#1a3a34] block">
                  {issuedTicket.bookingCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const link = document.createElement("a");
                    link.download = `E-Tiket-${issuedTicket.bookingCode}.png`;
                    link.href = ticketQrUrl;
                    link.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-[#e8e2d9] hover:bg-stone-50 text-xs font-semibold text-[#1a3a34] shadow-sm active:scale-95 transition-all"
                >
                  <Download className="w-3.5 h-3.5 text-[#c29d59]" />
                  <span>Unduh Barcode Tiket</span>
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs text-left flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">Barcode QR Gerbang Menunggu Aktivasi</strong>
                  <span>
                    Barcode check-in lokasi akan otomatis aktif di menu{" "}
                    <strong>Dashboard Saya</strong> segera setelah Admin memverifikasi
                    mutasi pembayaran Anda.
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2">
              {!issuedTicket.status.includes("Lunas") && (
                <a
                  href={whatsappConfirmUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Beritahu Admin via WhatsApp (Verifikasi Cepat)</span>
                </a>
              )}

              <button
                type="button"
                onClick={() =>
                  openPrintableReceipt({
                    bookingCode: issuedTicket.bookingCode,
                    customerCode: issuedTicket.customerCode,
                    customerName: issuedTicket.customerName,
                    customerEmail: issuedTicket.customerEmail,
                    customerPhone: issuedTicket.customerPhone,
                    destination: issuedTicket.destination,
                    visitDate: issuedTicket.date,
                    visitors: issuedTicket.visitors,
                    addons: issuedTicket.addons,
                    grossAmount: issuedTicket.grossAmount,
                    discountAmount: issuedTicket.discountAmount,
                    promoCode: issuedTicket.promoCode,
                    totalPaid: issuedTicket.totalPaid,
                    paymentChannel: issuedTicket.paymentChannel,
                    acquisitionChannel: issuedTicket.acquisitionChannel,
                    status: issuedTicket.status,
                    purchasedAt: issuedTicket.purchasedAt,
                    qrDataUrl: ticketQrUrl || undefined,
                  })
                }
                className="w-full py-2.5 rounded-full bg-white border border-[#1a3a34] hover:bg-stone-50 text-[#1a3a34] font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
              >
                <Receipt className="w-4 h-4 text-[#c29d59]" />
                <span>Cetak / Simpan Bukti Pemesanan (PDF)</span>
              </button>

              {/* Post-Transaction Feedback Form */}
              <div className="text-left p-3.5 rounded-2xl bg-white border border-[#e8e2d9] space-y-2.5">
                {fbSubmitted ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-800 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Terima kasih! Masukan Anda tersimpan untuk peningkatan layanan SINDAR TOBA.
                    </span>
                  </div>
                ) : !showFeedbackForm ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11.5px]">
                      <strong className="text-[#1a3a34] block">
                        Bagaimana pengalaman pemesanan Anda?
                      </strong>
                      <span className="text-[#575e5b] text-[10.5px]">
                        Bantu kami meningkatkan SINDAR TOBA (15 detik)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFeedbackForm(true)}
                      className="px-3 py-1.5 rounded-full bg-[#faf8f5] hover:bg-stone-100 border border-[#c29d59] text-[11px] font-bold text-[#1a3a34] shrink-0 flex items-center gap-1"
                    >
                      <Star className="w-3.5 h-3.5 text-[#c29d59]" />
                      <span>Beri Masukan</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitQuickFeedback} className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#1a3a34]">
                        Form Kepuasan Pelanggan
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFbRating(star)}
                            className="p-0.5"
                            aria-label={`Beri ${star} bintang`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= fbRating
                                  ? "fill-[#c29d59] text-[#c29d59]"
                                  : "text-stone-300"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <select
                      value={fbCategory}
                      onChange={(e) =>
                        setFbCategory(e.target.value as FeedbackCategory)
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[11.5px] text-[#1a3a34]"
                    >
                      {FEEDBACK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          Topik: {cat}
                        </option>
                      ))}
                    </select>

                    <textarea
                      rows={2}
                      value={fbComment}
                      onChange={(e) => setFbComment(e.target.value)}
                      placeholder="Apa yang paling membantu atau masih membingungkan saat memesan?"
                      className="w-full px-3 py-2 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-[11.5px] text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                    />

                    <label className="flex items-center gap-2 text-[11px] text-[#575e5b] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fbRecommend}
                        onChange={(e) => setFbRecommend(e.target.checked)}
                        className="accent-[#1a3a34]"
                      />
                      <span>Saya bersedia merekomendasikan SINDAR TOBA ke teman</span>
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowFeedbackForm(false)}
                        className="px-3 py-1.5 rounded-full text-[11px] text-[#575e5b] hover:bg-stone-100"
                      >
                        Nanti
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingFb}
                        className="px-4 py-1.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-bold uppercase tracking-wider"
                      >
                        {isSubmittingFb ? "Menyimpan..." : "Kirim Feedback"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <Link
                href={isLoggedIn ? "/dashboard" : "/masuk"}
                className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
              >
                <span>Lihat Status Tiket di Dashboard Saya</span>
                <ArrowRight className="w-4 h-4 text-[#c29d59]" />
              </Link>

              <Link
                href="/bantuan"
                className="w-full py-2.5 rounded-full border border-[#e8e2d9] hover:bg-stone-50 text-[#575e5b] hover:text-[#1a3a34] font-semibold text-xs transition-all flex items-center justify-center gap-1.5"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#c29d59]" />
                <span>Pusat Bantuan &amp; Layanan Wisatawan</span>
              </Link>

              <button
                type="button"
                onClick={onClose}
                className="text-xs text-[#575e5b] hover:text-[#1a3a34] pt-1 block mx-auto"
              >
                Selesai &amp; Tutup Jendela Ini
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
