"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import {
  QrCode,
  Camera,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowLeft,
  Sparkles,
  RefreshCw,
  Lock,
  Unlock,
  Users,
  Calendar,
  MapPin,
  X,
  Check,
  Search,
  ExternalLink,
  Building2,
  Upload,
  LogOut,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { isTicketOwnedByMitra, logoutMitraSession } from "@/lib/mitra";
import { unpackTicketAddons } from "@/lib/ticketMeta";

export default function MitraScanPage() {
  const router = useRouter();
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [bookingCodeInput, setBookingCodeInput] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    success: boolean;
    reason?: "already_used" | "not_found" | "unverified" | "wrong_mitra";
    ticket?: any;
    message: string;
  } | null>(null);

  const [currentMitra, setCurrentMitra] = useState({
    name: "Mitra Resmi SINDAR TOBA",
    code: "-",
    category: "Homestay & Penginapan",
    owner: "Pengelola Usaha",
  });

  const [ownedListingIds, setOwnedListingIds] = useState<Set<string>>(new Set());
  const [isAdminScanner, setIsAdminScanner] = useState(false);
  const [waitingTickets, setWaitingTickets] = useState<any[]>([]);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanHint, setScanHint] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrUploadRef = useRef<HTMLInputElement | null>(null);
  const scanLockRef = useRef(false);

  // Guard scanner: wajib login sebagai Mitra atau Admin SINDAR TOBA
  useEffect(() => {
    let active = true;
    (async () => {
      if (typeof window === "undefined") return;

      const role = localStorage.getItem("sindar_role");
      const stored = localStorage.getItem("sindar_current_mitra");

      if (role === "mitra" && stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.name && parsed.code) {
            try {
              const sessionCheck = await fetch("/api/auth/session");
              if (sessionCheck.status === 401) {
                logoutMitraSession();
                if (active) router.replace("/mitra/login");
                return;
              }
            } catch {
              // Ignore transient network errors
            }
            if (active) {
              setCurrentMitra(parsed);
              setIsAdminScanner(false);
              setIsAuthChecked(true);
            }
            return;
          }
        } catch {
          // Fall through to server session check
        }
      }

      try {
        const res = await fetch("/api/auth/session");
        if (res.ok) {
          const data = await res.json();
          if (data?.authenticated && data?.session?.role === "admin") {
            if (active) {
              setIsAdminScanner(true);
              setCurrentMitra({
                name: data.session.name || "Tim Operasional Admin SINDAR TOBA",
                code: "ADMIN-ST",
                category: "Admin Lintas Destinasi",
                owner: data.session.name || "Admin SINDAR TOBA",
              });
              setIsAuthChecked(true);
            }
            return;
          }
          if (data?.authenticated && data?.session?.role === "mitra") {
            if (active) {
              setIsAdminScanner(false);
              setCurrentMitra({
                name: data.session.name || "Mitra SINDAR TOBA",
                code: data.session.code || "MIT-ST",
                category: "Mitra Resmi",
                owner: data.session.name || "Mitra",
              });
              setIsAuthChecked(true);
            }
            return;
          }
        }
      } catch {
        // Ignore network error
      }

      if (active) router.replace("/mitra/login");
    })();

    return () => {
      active = false;
    };
  }, [router]);

  const handleLogoutScanner = async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // Ignore network errors
    }
    if (isAdminScanner) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("sindar_admin_session");
        localStorage.removeItem("sindar_admin_staff");
      }
      router.push("/admin/login");
      return;
    }
    logoutMitraSession();
    router.push("/mitra/login");
  };

  // Load tickets that are waiting for check-in for the active mitra
  const loadWaitingTickets = async () => {
    let ownedSet = new Set<string>(ownedListingIds);

    if (isSupabaseConfigured && supabase && currentMitra.code) {
      try {
        const { data: destRows } = await supabase
          .from("destinations")
          .select("id, tags");
        if (Array.isArray(destRows)) {
          const mitraTag = `mitra:${currentMitra.code}`;
          ownedSet = new Set(
            destRows
              .filter((d: any) => Array.isArray(d.tags) && d.tags.includes(mitraTag))
              .map((d: any) => String(d.id))
          );
          setOwnedListingIds(ownedSet);
        }
      } catch {
        // Keep existing ownedSet
      }
    }

    const filterForMitra = (list: any[]) =>
      isAdminScanner
        ? list
        : list.filter((t) =>
            isTicketOwnedByMitra({
              mitraCode: currentMitra.code,
              mitraName: currentMitra.name,
              mitraOwner: currentMitra.owner,
              destId: t.destinationId,
              destName: t.destination,
              organizerName: t.organizerName,
              ownedListingIds: ownedSet,
            })
          );

    let localList: any[] = [];
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("sindar_purchased_tickets");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            localList = filterForMitra(parsed);
          }
        }
      } catch (e) {
        console.error(e);
      }
    }

    const mapRemoteTicket = (d: any) => {
      const { addons: cleanAddons, meta } = unpackTicketAddons(d.addons);
      return {
        id: d.id,
        destinationId: d.destination_id,
        bookingCode: d.booking_code,
        customerName: meta.customerName || "Wisatawan",
        destination: d.destination_name,
        geosite: d.geosite_label || "Geosite Kaldera Toba",
        date: meta.visitDateDisplay || d.visit_date,
        time: d.visit_time || "08:00 - 17:00 WIB",
        visitors: `${d.visitors} Orang`,
        addons: cleanAddons,
        totalPaid: `Rp ${Number(d.total_paid).toLocaleString("id-ID")}`,
        status: d.status || "Menunggu Verifikasi Pembayaran",
        location: d.location || "Danau Toba",
        organizerPhone: d.organizer_phone || "6281373517459",
        organizerName: d.organizer_name || "Mitra SINDAR TOBA",
      };
    };

    try {
      const serverRes = await fetch("/api/mitra/tickets", { cache: "no-store" });
      if (serverRes.ok) {
        const json = await serverRes.json();
        if (json?.ok && Array.isArray(json.tickets)) {
          const mapped = json.tickets.map(mapRemoteTicket);
          const remoteCodes = new Set(mapped.map((m: any) => m.bookingCode));
          const merged = [
            ...mapped,
            ...localList.filter((l: any) => !remoteCodes.has(l.bookingCode)),
          ];
          setWaitingTickets(merged);
          return;
        }
      }
    } catch {
      // Fallback below
    }

    if (isSupabaseConfigured && supabase) {
      supabase
        .from("tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .then(({ data, error }) => {
          if (!error && data && data.length > 0) {
            const mapped = data.map(mapRemoteTicket);

            // Remote status is authoritative over local cache
            const remoteCodes = new Set(mapped.map((m: any) => m.bookingCode));
            const merged = filterForMitra([
              ...mapped,
              ...localList.filter((l: any) => !remoteCodes.has(l.bookingCode)),
            ]);
            setWaitingTickets(merged);
            return;
          }
          setWaitingTickets(localList);
        });
    } else {
      setWaitingTickets(localList);
    }
  };

  useEffect(() => {
    if (isAuthChecked) {
      loadWaitingTickets();
    }
  }, [isAuthChecked, currentMitra.code, isAdminScanner]);

  // Web camera activation toggle
  const toggleCamera = async () => {
    if (isCameraActive) {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = null;
      }
      setIsCameraActive(false);
      setCameraError(null);
    } else {
      setCameraError(null);
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment" },
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play();
          }
          setIsCameraActive(true);
        } else {
          setCameraError("Perangkat tidak mendukung akses kamera browser.");
        }
      } catch (err: any) {
        console.error("Camera access error:", err);
        setCameraError(
          "Izin kamera belum diberikan. Anda tetap bisa mengunggah gambar QR atau memasukkan kode booking di bawah."
        );
      }
    }
  };

  // Real-time QR Code decoding loop from active camera stream
  useEffect(() => {
    if (!isCameraActive) return;

    const timer = setInterval(() => {
      if (scanLockRef.current || validationResult || isValidating) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "dontInvert",
      });

      if (decoded?.data) {
        const cleanCode = decoded.data.trim().toUpperCase();
        if (cleanCode.length >= 4) {
          scanLockRef.current = true;
          setScanHint(`QR Terbaca: ${cleanCode}`);
          setBookingCodeInput(cleanCode);
          validateTicket(cleanCode).finally(() => {
            setTimeout(() => {
              scanLockRef.current = false;
            }, 1200);
          });
        }
      }
    }, 260);

    return () => clearInterval(timer);
  }, [isCameraActive, validationResult, isValidating]);

  // Decode QR from uploaded ticket image file
  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    setScanHint(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth",
        });

        if (decoded?.data) {
          const cleanCode = decoded.data.trim().toUpperCase();
          setScanHint(`QR dari Gambar: ${cleanCode}`);
          setBookingCodeInput(cleanCode);
          validateTicket(cleanCode);
        } else {
          setCameraError(
            "Barcode QR tidak terbaca pada gambar tersebut. Pastikan gambar jelas atau ketik Kode Booking secara manual."
          );
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Play audio chime on success
  const playSuccessChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch {
      // AudioContext fallback
    }
  };

  // Perform ticket validation (strict: rejects unknown or unverified tickets)
  const validateTicket = async (codeToValidate: string) => {
    const cleanCode = codeToValidate.trim().toUpperCase();
    if (!cleanCode) return;

    setIsValidating(true);
    setValidationResult(null);

    let target: any | null = null;
    let serverBypassOwnershipCheck = false;

    // 1. Live lookup via server API (service role, bebas blokir RLS)
    try {
      const lookupRes = await fetch(
        `/api/mitra/tickets?bookingCode=${encodeURIComponent(cleanCode)}`,
        { cache: "no-store" }
      );
      if (lookupRes.ok) {
        const lookupJson = await lookupRes.json();
        if (lookupJson?.ok && lookupJson.ticket) {
          const data = lookupJson.ticket;
          const { addons: cleanAddons, meta } = unpackTicketAddons(data.addons);
          target = {
            id: data.id,
            destinationId: data.destination_id,
            bookingCode: data.booking_code,
            customerName: meta.customerName || "Wisatawan",
            destination: data.destination_name,
            geosite: data.geosite_label || "Geosite Kaldera Toba",
            date: meta.visitDateDisplay || data.visit_date,
            time: data.visit_time || "08:00 - 17:00 WIB",
            visitors: `${data.visitors} Orang`,
            addons: cleanAddons,
            totalPaid: `Rp ${Number(data.total_paid).toLocaleString("id-ID")}`,
            status: data.status || "Menunggu Verifikasi Pembayaran",
            location: data.location || "Danau Toba",
            organizerPhone: data.organizer_phone || "6281260002026",
            organizerName: data.organizer_name || "Mitra SINDAR TOBA",
          };
          serverBypassOwnershipCheck = Boolean(lookupJson.owned);
        }
      }
    } catch (err) {
      console.error("Server scan lookup error:", err);
    }

    // 1b. Direct Supabase fallback if server lookup returned nothing
    if (!target && isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("tickets")
          .select("*")
          .ilike("booking_code", cleanCode)
          .maybeSingle();

        if (!error && data) {
          const { addons: cleanAddons, meta } = unpackTicketAddons(data.addons);
          target = {
            id: data.id,
            destinationId: data.destination_id,
            bookingCode: data.booking_code,
            customerName: meta.customerName || "Wisatawan",
            destination: data.destination_name,
            geosite: data.geosite_label || "Geosite Kaldera Toba",
            date: meta.visitDateDisplay || data.visit_date,
            time: data.visit_time || "08:00 - 17:00 WIB",
            visitors: `${data.visitors} Orang`,
            addons: cleanAddons,
            totalPaid: `Rp ${Number(data.total_paid).toLocaleString("id-ID")}`,
            status: data.status || "Menunggu Verifikasi Pembayaran",
            location: data.location || "Danau Toba",
            organizerPhone: data.organizer_phone || "6281260002026",
            organizerName: data.organizer_name || "Mitra SINDAR TOBA",
          };
        }
      } catch (err) {
        console.error("Supabase scan lookup error:", err);
      }
    }

    // 2. Fallback to local tickets if not yet in remote query
    if (!target) {
      let allTickets = [...waitingTickets];
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("sindar_purchased_tickets");
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
              allTickets = [...parsed, ...allTickets];
            }
          }
        } catch (e) {
          console.error(e);
        }
      }

      target =
        allTickets.find(
          (t) =>
            t.bookingCode?.toUpperCase() === cleanCode ||
            t.id?.toUpperCase() === cleanCode
        ) || null;
    }

    // 3. Reject unknown / fake ticket codes strictly
    if (!target) {
      setTimeout(() => {
        setIsValidating(false);
        setValidationResult({
          success: false,
          reason: "not_found",
          message: `Kode tiket "${cleanCode}" TIDAK TERDAFTAR di sistem SINDAR TOBA. Pastikan wisatawan menunjukkan E-Tiket resmi.`,
        });
      }, 500);
      return;
    }

    // 3b. Enforce per-mitra ticket ownership at the gate (Admin allowed across destinations)
    const ownsTicket =
      isAdminScanner ||
      serverBypassOwnershipCheck ||
      isTicketOwnedByMitra({
        mitraCode: currentMitra.code,
        mitraName: currentMitra.name,
        mitraOwner: currentMitra.owner,
        destId: target.destinationId,
        destName: target.destination,
        organizerName: target.organizerName,
        ownedListingIds,
      });
    if (!ownsTicket) {
      setTimeout(() => {
        setIsValidating(false);
        setValidationResult({
          success: false,
          reason: "wrong_mitra",
          ticket: target,
          message: `Tiket ${target.bookingCode} (${target.destination}) dikelola oleh "${target.organizerName || "Mitra Lain"}", bukan terdaftar di loket ${currentMitra.name} (${currentMitra.code}).`,
        });
      }, 500);
      return;
    }

    const lowerStatus = (target.status || "").toLowerCase();

    // 4. Reject tickets whose payment is not verified yet
    if (
      lowerStatus.includes("menunggu") ||
      lowerStatus.includes("ditolak") ||
      lowerStatus.includes("batal")
    ) {
      setTimeout(() => {
        setIsValidating(false);
        setValidationResult({
          success: false,
          reason: "unverified",
          ticket: target,
          message: `Tiket ${target.bookingCode} ditemukan atas nama ${
            target.customerName || "Wisatawan"
          }, namun statusnya masih "${target.status}". Pembayaran harus diverifikasi Lunas oleh Admin sebelum check-in.`,
        });
      }, 500);
      return;
    }

    // 5. Reject if already used
    const isAlreadyUsed =
      lowerStatus.includes("selesai") ||
      (lowerStatus.includes("digunakan") && !lowerStatus.includes("siap"));

    if (isAlreadyUsed) {
      setTimeout(() => {
        setIsValidating(false);
        setValidationResult({
          success: false,
          reason: "already_used",
          ticket: target,
          message: `Tiket dengan kode ${target.bookingCode} SUDAH PERNAH DIGUNAKAN sebelumnya!`,
        });
      }, 500);
      return;
    }

    // 6. Mark as used & update Supabase
    const updatedTicket = {
      ...target,
      status: "Selesai (Sudah Digunakan)",
      checkInTime:
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB",
      validatedBy: currentMitra.name,
      mitraCode: currentMitra.code,
    };

    try {
      const res = await fetch("/api/mitra/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingCode: target.bookingCode,
          status: "Selesai (Sudah Digunakan)",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        setTimeout(() => {
          setIsValidating(false);
          setValidationResult({
            success: false,
            reason: "unverified",
            ticket: target,
            message: `Check-in gagal disimpan ke server: ${
              json?.error || "coba lagi"
            }. Status wisatawan belum berubah.`,
          });
        }, 300);
        return;
      }
    } catch (err) {
      console.error("Ticket check-in error:", err);
      setIsValidating(false);
      setValidationResult({
        success: false,
        reason: "unverified",
        ticket: target,
        message: "Koneksi ke server gagal. Check-in belum tersimpan, coba lagi.",
      });
      return;
    }

    // Update LocalStorage
    if (typeof window !== "undefined") {
      try {
        const storedTkt = JSON.parse(
          localStorage.getItem("sindar_purchased_tickets") || "[]"
        );
        const updatedList = storedTkt.map((t: any) =>
          t.bookingCode?.toUpperCase() === cleanCode ? updatedTicket : t
        );
        localStorage.setItem(
          "sindar_purchased_tickets",
          JSON.stringify(updatedList)
        );

        const storedTrx = JSON.parse(
          localStorage.getItem("sindar_transactions") || "[]"
        );
        const updatedTrx = storedTrx.map((tx: any) =>
          tx.trxId?.includes(cleanCode) || tx.bookingCode === target.bookingCode
            ? {
                ...tx,
                escrowStatus: "Siap Dicairkan ke Mitra",
                partner: currentMitra.name,
              }
            : tx
        );
        localStorage.setItem("sindar_transactions", JSON.stringify(updatedTrx));
      } catch (e) {
        console.error(e);
      }
    }

    setWaitingTickets((prev) =>
      prev.map((t) =>
        t.bookingCode?.toUpperCase() === cleanCode ? updatedTicket : t
      )
    );

    setTimeout(() => {
      setIsValidating(false);
      playSuccessChime();
      setValidationResult({
        success: true,
        ticket: updatedTicket,
        message:
          "Check-in Berhasil! Wisatawan dipersilakan masuk kawasan wisata.",
      });
      setBookingCodeInput("");
    }, 600);
  };

  if (!isAuthChecked) {
    return (
      <div className="min-h-screen bg-[#122a25] text-white flex items-center justify-center text-sm font-medium">
        Memeriksa akses petugas loket mitra...
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#122a25] text-white flex flex-col justify-between">
      {/* Top Header */}
      <header className="bg-[#1a3a34] px-3 sm:px-6 py-3 sm:py-4 border-b border-[#c29d59]/30 sticky top-0 z-40">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <Link
            href={isAdminScanner ? "/admin/dashboard" : "/mitra/dashboard"}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold text-[#c29d59] hover:text-white transition-colors min-w-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">
              <span className="sm:hidden">Dashboard</span>
              <span className="hidden sm:inline">
                {isAdminScanner ? "Kembali ke Dashboard Admin" : "Kembali ke Dashboard Mitra"}
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right hidden sm:block bg-black/25 px-3 py-1 rounded-xl border border-white/10">
              <span className="text-[9.5px] text-white/60 uppercase tracking-wider block">
                Petugas Loket Aktif
              </span>
              <span className="text-xs font-semibold text-[#c29d59] truncate max-w-[200px] block">
                {currentMitra.name}
              </span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] sm:text-[10.5px]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="font-bold uppercase tracking-wider whitespace-nowrap">Akses Gerbang Sah</span>
            </div>

            <button
              onClick={handleLogoutScanner}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-950/70 hover:bg-red-900/80 border border-red-400/30 text-red-200 text-[10.5px] font-semibold transition-colors"
              title="Keluar dari akun mitra"
            >
              <LogOut className="w-3 h-3" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scanner Section */}
      <main className="max-w-2xl w-full min-w-0 mx-auto px-4 py-6 sm:py-8 space-y-6 flex-grow flex flex-col justify-center">
        {/* Title & Badge */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#c29d59]/40 text-[#c29d59] text-[10.5px] font-bold tracking-widest uppercase mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Loket Verifikasi Resmi Mitra SINDAR TOBA</span>
          </div>
          <h1 className="font-newsreader text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Scanner E-Tiket &amp; Verifikasi Kedatangan
          </h1>
          <p className="text-xs text-white/75 max-w-md mx-auto">
            Petugas Loket: <strong className="text-white">{currentMitra.name}</strong> ({currentMitra.code})
          </p>
        </div>

        {/* Viewport Scanner Card */}
        <div className="bg-[#1a3a34] border border-[#c29d59]/40 rounded-3xl p-5 sm:p-7 shadow-2xl relative overflow-hidden">
          {/* Subtle Batak Ornament Ambient */}
          <div className="absolute -top-12 -right-12 w-32 h-32 bg-[#c29d59]/10 rounded-full blur-2xl pointer-events-none" />

          {/* Scanner Viewport Box */}
          <div className="relative w-full aspect-square max-w-[280px] sm:max-w-[320px] mx-auto bg-black/60 rounded-2xl overflow-hidden border-2 border-[#c29d59]/60 shadow-inner flex flex-col items-center justify-center">
            {/* Hidden Canvas for jsQR Frame Decoding */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Live Camera Video (if active) */}
            <video
              ref={videoRef}
              className={`w-full h-full object-cover ${isCameraActive ? "block" : "hidden"}`}
              playsInline
              muted
            />

            {/* Static Ready Viewport (if camera off) */}
            {!isCameraActive && (
              <div className="flex flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center border border-white/20">
                  <QrCode className="w-8 h-8 text-[#c29d59]" />
                </div>
                <div>
                  <span className="font-semibold text-xs block text-white">
                    Kamera Auto-Scan Siap Digunakan
                  </span>
                  <span className="text-[10.5px] text-white/60">
                    Arahkan kamera ke QR Code E-Tiket wisatawan untuk validasi otomatis
                  </span>
                </div>
              </div>
            )}

            {/* Animated Laser Scanning Line */}
            <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-[bounce_2s_infinite]" />

            {/* Viewport Target Corners */}
            <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-[#c29d59]" />
            <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-[#c29d59]" />
            <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-[#c29d59]" />
            <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-[#c29d59]" />
          </div>

          {scanHint && (
            <p className="text-[11px] text-emerald-300 text-center mt-3 bg-emerald-950/60 p-2 rounded-xl border border-emerald-500/40 font-mono break-all">
              {scanHint}
            </p>
          )}

          {/* Camera Error Message (if any) */}
          {cameraError && (
            <p className="text-[11px] text-amber-300 text-center mt-3 bg-amber-950/60 p-2 rounded-xl border border-amber-600/50">
              {cameraError}
            </p>
          )}

          {/* Toggle Camera & Upload QR Image Buttons */}
          <input
            ref={qrUploadRef}
            type="file"
            accept="image/*"
            onChange={handleQrImageUpload}
            className="hidden"
          />
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={toggleCamera}
              className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-md active:scale-95 ${
                isCameraActive
                  ? "bg-red-700 hover:bg-red-800 text-white"
                  : "bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34]"
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>{isCameraActive ? "Matikan Kamera" : "Aktifkan Kamera Scanner"}</span>
            </button>

            <button
              type="button"
              onClick={() => qrUploadRef.current?.click()}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-[#c29d59]" />
              <span>Pindai dari Gambar</span>
            </button>
          </div>
        </div>

        {/* Manual Quick Validation */}
        <div className="bg-[#1a3a34] border border-[#e8e2d9]/20 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4 min-w-0">
          <div className="flex items-center gap-2 pb-2 border-b border-white/10">
            <Search className="w-4 h-4 text-[#c29d59] shrink-0" />
            <h3 className="font-cinzel text-xs font-bold uppercase tracking-wider text-white">
              Validasi Manual Kode Booking E-Tiket
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              validateTicket(bookingCodeInput);
            }}
            className="flex flex-col sm:flex-row gap-2.5 min-w-0"
          >
            <input
              type="text"
              value={bookingCodeInput}
              onChange={(e) => setBookingCodeInput(e.target.value)}
              placeholder="Contoh: ST-2026-HB0491"
              className="w-full flex-1 min-w-0 px-4 py-3 rounded-xl bg-black/40 border border-white/20 text-white placeholder:text-white/40 text-xs sm:text-sm font-mono uppercase focus:outline-none focus:border-[#c29d59]"
            />
            <button
              type="submit"
              disabled={isValidating || !bookingCodeInput.trim()}
              className="px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 shrink-0"
            >
              {isValidating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Memeriksa...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Validasi Masuk</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Select Ticket Waiting for Check-in */}
          {waitingTickets.length > 0 && (
            <div className="pt-2">
              <span className="text-[10.5px] text-white/60 uppercase tracking-wider block mb-2 font-semibold">
                Pilih Tiket yang Sedang Menunggu di Loket:
              </span>
              <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">
                {waitingTickets.map((tkt) => {
                  const isDone = tkt.status?.toLowerCase().includes("selesai");
                  return (
                    <button
                      key={tkt.bookingCode || tkt.id}
                      onClick={() => validateTicket(tkt.bookingCode)}
                      disabled={isDone || isValidating}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between text-xs transition-all ${
                        isDone
                          ? "bg-white/5 border-white/10 opacity-60 cursor-not-allowed"
                          : "bg-white/10 border-white/20 hover:border-[#c29d59] hover:bg-white/20"
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <span className="font-mono font-bold text-[#c29d59] mr-2">
                          {tkt.bookingCode}
                        </span>
                        <span className="text-white/90 truncate block sm:inline">{tkt.destination}</span>
                      </div>
                      <span
                        className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          isDone
                            ? "bg-stone-800 text-stone-400"
                            : "bg-emerald-900/80 text-emerald-300 border border-emerald-500/40"
                        }`}
                      >
                        {isDone ? "Sudah Hadir" : "Klik Validasi"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* VALIDATION RESULT POPUP MODAL */}
        {validationResult && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 text-[#1a3a34] shadow-2xl relative animate-in zoom-in-95">
              <button
                onClick={() => setValidationResult(null)}
                className="p-1 rounded-full hover:bg-stone-100 text-stone-500 absolute top-5 right-5"
              >
                <X className="w-5 h-5" />
              </button>

              {validationResult.success ? (
                /* SUCCESS RESULT */
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center border-2 border-emerald-300 shadow-md animate-bounce">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>

                  <div>
                    <span className="text-[10.5px] font-bold text-emerald-800 uppercase tracking-widest block mb-0.5">
                      Verifikasi Loket Berhasil
                    </span>
                    <h3 className="font-newsreader text-2xl font-bold text-[#1a3a34]">
                      Tiket Sah — Selamat Datang!
                    </h3>
                    <p className="text-xs text-[#575e5b] mt-1">
                      Kedatangan wisatawan telah dicatat. Wisatawan dipersilakan menikmati kawasan.
                    </p>
                  </div>

                  {/* Ticket Details */}
                  {validationResult.ticket && (
                    <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] text-left text-xs space-y-2">
                      <div className="flex justify-between items-center pb-2 border-b border-[#e8e2d9]">
                        <span className="text-[10px] text-[#575e5b] uppercase tracking-wider">Kode Booking</span>
                        <span className="font-mono font-bold text-[#b8653a] text-sm">
                          {validationResult.ticket.bookingCode}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-[#575e5b] uppercase block">Destinasi</span>
                        <span className="font-semibold text-sm text-[#1a3a34] block">
                          {validationResult.ticket.destination}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11.5px] pt-1">
                        <div>
                          <span className="text-[#575e5b] block">Rombongan:</span>
                          <span className="font-semibold">{validationResult.ticket.visitors}</span>
                        </div>
                        <div>
                          <span className="text-[#575e5b] block">Total Bayar:</span>
                          <span className="font-semibold">{validationResult.ticket.totalPaid}</span>
                        </div>
                      </div>

                      {validationResult.ticket.addons?.length > 0 && (
                        <div className="pt-1 text-[11px] text-[#575e5b]">
                          <span>Layanan Ekstra: </span>
                          <strong className="text-[#1a3a34]">{validationResult.ticket.addons.join(", ")}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Escrow Released Badge */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Unlock className="w-4 h-4 text-emerald-700" />
                        <span>Status Escrow SINDAR TOBA:</span>
                      </span>
                      <span className="text-emerald-800 font-bold">Dana Siap Dicairkan ke Mitra</span>
                    </div>
                    <div className="text-[11px] text-emerald-800/80 pt-1 border-t border-emerald-200">
                      Divalidasi oleh: <strong>{currentMitra.name}</strong> ({currentMitra.code})
                    </div>
                  </div>

                  <button
                    onClick={() => setValidationResult(null)}
                    className="w-full py-3 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-md"
                  >
                    Pindai Tiket Berikutnya
                  </button>
                </div>
              ) : (
                /* NOT FOUND, UNVERIFIED, OR ALREADY USED RESULT */
                <div className="text-center space-y-4">
                  <div
                    className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center border-2 shadow-md ${
                      validationResult.reason === "not_found" || validationResult.reason === "wrong_mitra"
                        ? "bg-red-100 text-red-700 border-red-300"
                        : "bg-amber-100 text-amber-700 border-amber-300"
                    }`}
                  >
                    <AlertCircle className="w-10 h-10" />
                  </div>

                  <div>
                    <span
                      className={`text-[10.5px] font-bold uppercase tracking-widest block mb-0.5 ${
                        validationResult.reason === "not_found" || validationResult.reason === "wrong_mitra"
                          ? "text-red-700"
                          : "text-amber-800"
                      }`}
                    >
                      Check-In Ditolak
                    </span>
                    <h3 className="font-newsreader text-xl sm:text-2xl font-bold text-[#1a3a34]">
                      {validationResult.reason === "not_found"
                        ? "Kode Tiket Tidak Terdaftar!"
                        : validationResult.reason === "wrong_mitra"
                        ? "Tiket Bukan untuk Loket Ini!"
                        : validationResult.reason === "unverified"
                        ? "Pembayaran Belum Diverifikasi!"
                        : "Tiket Sudah Pernah Digunakan!"}
                    </h3>
                    <p className="text-xs text-[#575e5b] mt-1 leading-relaxed">
                      {validationResult.message}
                    </p>
                  </div>

                  {validationResult.ticket && (
                    <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 text-left text-xs space-y-1">
                      <div className="font-semibold text-[#1a3a34]">
                        {validationResult.ticket.destination}
                      </div>
                      <div className="text-[#575e5b] font-mono text-[11px]">
                        Kode: {validationResult.ticket.bookingCode}
                      </div>
                      <div className="text-red-700 font-semibold text-[11px] pt-1">
                        Status Saat Ini: {validationResult.ticket.status}
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => setValidationResult(null)}
                    className="w-full py-2.5 rounded-full bg-stone-200 hover:bg-stone-300 text-[#1a3a34] font-semibold text-xs uppercase tracking-wider transition-colors"
                  >
                    Tutup Peringatan
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* Footer Info */}
      <footer className="px-4 py-3 bg-[#122a25] border-t border-white/10 text-center text-[11px] text-white/50">
        SINDAR TOBA Gate Scanner • Tersinkronisasi dengan Database Supabase
      </footer>
    </div>
  );
}
