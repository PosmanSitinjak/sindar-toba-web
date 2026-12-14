"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  TrendingUp,
  CreditCard,
  Users,
  Compass,
  AlertTriangle,
  Building,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LogOut,
  Radio,
  Trash2,
  Edit,
  Plus,
  Database,
  Sparkles,
  RefreshCw,
  ExternalLink,
  X,
  MapPin,
  Tag,
  Check,
  Camera,
  Eye,
  Clock,
  Receipt,
  BarChart3,
  Star,
  Wallet,
  Search,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import PhotoUploadField from "@/components/mitra/PhotoUploadField";
import CatalogItemsEditor from "@/components/booking/CatalogItemsEditor";
import {
  PartnerCatalogItem,
  decodeCatalogTags,
  encodeCatalogTag,
  getPartnerCatalog,
  saveLocalCatalogOverride,
} from "@/lib/partnerCatalog";
import {
  BookingMode,
  HalalStatus,
  PhotoStatus,
  buildDestinationTags,
  fallbackDestinations,
  parseDestinationMeta,
} from "@/lib/destinations";
import { CURATED_BY_ID } from "@/lib/curatedCatalog";
import { unpackTicketAddons } from "@/lib/ticketMeta";
import {
  exportAdminFinanceExcel,
  exportAdminTransactionsExcel,
} from "@/lib/excelExport";
import {
  ACQUISITION_CHANNELS,
  AcquisitionChannel,
  AdminActivityRecord,
  CustomerFeedback,
  DEFAULT_WEATHER_MESSAGE,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseRecord,
  FEEDBACK_CATEGORIES,
  deleteExpenseWithSync,
  downloadCsvFile,
  fetchAdminActivitiesWithSync,
  fetchAllExpensesWithSync,
  fetchAllFeedbacksWithSync,
  fetchWeatherAlertWithSync,
  generateCustomerCode,
  logAdminActivityWithSync,
  parseRupiah,
  saveExpenseWithSync,
  saveWeatherAlertWithSync,
} from "@/lib/analytics";
import {
  DEFAULT_ADMIN_PARTNERS,
  MitraWithdrawalRecord,
  RegisteredMitraRecord,
  deleteAllMitrasWithSync,
  deleteMitraWithSync,
  fetchAllPartnersWithSync,
  fetchAllWithdrawalsWithSync,
  updateMitraStatusWithSync,
  updateMitraWithdrawalStatusWithSync,
} from "@/lib/mitra";
import { openPrintableReceipt } from "@/lib/receipt";
import { generateQrDataUrl } from "@/lib/qris";
import {
  ReferralWithdrawalEntry,
  fetchAllReferralWithdrawalsWithSync,
  updateReferralWithdrawalStatusWithSync,
} from "@/lib/userData";

export default function SuperadminDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "destinasi" | "mitra" | "transaksi" | "laporan"
  >("destinasi");
  const [partnerFilter, setPartnerFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState<"all" | AcquisitionChannel>("all");
  const [destSearchQuery, setDestSearchQuery] = useState("");
  const [partnerSearchQuery, setPartnerSearchQuery] = useState("");
  const [txSearchQuery, setTxSearchQuery] = useState("");
  const [weatherAlertActive, setWeatherAlertActive] = useState(false);
  const [weatherAlertMessage, setWeatherAlertMessage] = useState(DEFAULT_WEATHER_MESSAGE);
  const [staffName, setStaffName] = useState("Pengelola SINDAR TOBA");
  const [adminActivities, setAdminActivities] = useState<AdminActivityRecord[]>([]);
  const [securityStatus, setSecurityStatus] = useState<{
    hasServiceRoleKey: boolean;
    adminPasswordConfigured: boolean;
    sessionSecretConfigured: boolean;
    allConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const session = localStorage.getItem("sindar_admin_session");
      if (session !== "authenticated") {
        router.replace("/admin/login");
      }
      const savedStaff = localStorage.getItem("sindar_admin_staff");
      if (savedStaff) setStaffName(savedStaff);
    }
    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.session?.name) {
          setStaffName(data.session.name);
        }
        if (data?.securityStatus) {
          setSecurityStatus(data.securityStatus);
        }
      })
      .catch(() => {});
  }, [router]);

  const handleAdminLogout = async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // Ignore network errors on logout
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("sindar_admin_session");
      localStorage.removeItem("sindar_admin_staff");
    }
    router.push("/admin/login");
  };

  const recordAudit = (action: string, target: string) => {
    logAdminActivityWithSync({ staffName, action, target })
      .then((list) => setAdminActivities(list))
      .catch(() => {});
  };

  const [isWeatherModalOpen, setIsWeatherModalOpen] = useState(false);
  const [draftWeatherMessage, setDraftWeatherMessage] = useState(DEFAULT_WEATHER_MESSAGE);
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState<
    "destinations" | "partners" | null
  >(null);
  const [bulkDeleteConfirmText, setBulkDeleteConfirmText] = useState("");

  const openWeatherModal = () => {
    setDraftWeatherMessage(weatherAlertMessage || DEFAULT_WEATHER_MESSAGE);
    setIsWeatherModalOpen(true);
  };

  const handleToggleWeatherAlert = async (
    nextActive?: boolean,
    customMessage?: string
  ) => {
    const targetState =
      typeof nextActive === "boolean" ? nextActive : !weatherAlertActive;
    const msgToSave =
      (customMessage ?? weatherAlertMessage).trim() || DEFAULT_WEATHER_MESSAGE;
    setWeatherAlertActive(targetState);
    setWeatherAlertMessage(msgToSave);
    setIsWeatherModalOpen(false);
    await saveWeatherAlertWithSync({
      active: targetState,
      message: msgToSave,
      updatedBy: staffName,
    });
    recordAudit(
      targetState ? "Aktifkan Siaga Cuaca Kaldera" : "Nonaktifkan Siaga Cuaca Kaldera",
      msgToSave
    );
    showToast(
      targetState
        ? "Peringatan Siaga Cuaca Kaldera DIAKTIFKAN ke seluruh halaman website!"
        : "Status Siaga Cuaca Kaldera dinonaktifkan."
    );
  };

  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Supabase Destinations State
  const [destinations, setDestinations] = useState<any[]>([]);
  const [isLoadingDestinations, setIsLoadingDestinations] = useState(false);
  const [isAddDestModalOpen, setIsAddDestModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<any | null>(null);

  // Form State for Adding Destination
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Geosite Alam");
  const [newRegency, setNewRegency] = useState("Samosir");
  const [newSubregion, setNewSubregion] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newPriceUnit, setNewPriceUnit] = useState("orang");
  const [newImage, setNewImage] = useState("/images/placeholders/needs-verification.svg");
  const [newDescription, setNewDescription] = useState("");
  const [newBookingMode, setNewBookingMode] = useState<BookingMode>("mitra_qr");
  const [newHalalStatus, setNewHalalStatus] = useState<HalalStatus>("unspecified");
  const [newWhatsapp, setNewWhatsapp] = useState("");
  const [newMitraCode, setNewMitraCode] = useState("");
  const [newCatalogItems, setNewCatalogItems] = useState<PartnerCatalogItem[]>([]);

  // Fetch Destinations from Supabase (fallback to 50 curated entries if unmigrated)
  const fetchDestinationsData = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setDestinations(fallbackDestinations);
      return;
    }
    setIsLoadingDestinations(true);
    try {
      const { data, error } = await supabase
        .from("destinations")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        const hasCurated = data.some(
          (d: any) =>
            d.id === "homestay-amir-hakim-hariara" ||
            d.id === "pizza-andaliman-balige" ||
            d.id === "bukit-sibea-bea"
        );
        const normalizedData = data.map((d: any) => {
          const curated = CURATED_BY_ID[d.id];
          if (curated && (!d.image || String(d.image).includes("needs-verification"))) {
            return { ...d, image: curated.image };
          }
          return d;
        });
        setDestinations(hasCurated ? normalizedData : fallbackDestinations);
      } else {
        setDestinations(fallbackDestinations);
      }
    } catch (err) {
      console.error("Error fetching destinations:", err);
      setDestinations(fallbackDestinations);
    } finally {
      setIsLoadingDestinations(false);
    }
  };

  useEffect(() => {
    fetchDestinationsData();
  }, []);

  // Handle Delete Destination (Server API + Service Role)
  const handleDeleteDestination = async (id: string, title: string) => {
    if (!window.confirm(`Hapus destinasi "${title}" secara permanen dari database Supabase?`)) {
      return;
    }

    // Optimistic UI update
    setDestinations((prev) => prev.filter((d) => d.id !== id));

    try {
      const res = await fetch("/api/admin/destinations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        showToast(`Gagal menghapus dari Supabase: ${json?.error || "Akses ditolak"}`);
        fetchDestinationsData(); // Rollback
      } else {
        recordAudit("Hapus Destinasi", title);
        showToast(`Destinasi "${title}" BERHASIL dihapus permanen dari Supabase PostgreSQL!`);
      }
    } catch (err: any) {
      console.error("Delete exception:", err);
      showToast(`Terjadi kesalahan: ${err?.message || "Koneksi terputus"}`);
      fetchDestinationsData();
    }
  };

  const executeBulkDeleteDestinations = async () => {
    if (destinations.length === 0) {
      showToast("Katalog destinasi sudah kosong.");
      return;
    }

    const total = destinations.length;
    setDestinations([]);
    setBulkDeleteTarget(null);
    setBulkDeleteConfirmText("");

    try {
      const res = await fetch("/api/admin/destinations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        showToast(`Gagal menghapus semua destinasi: ${json?.error || "Akses ditolak"}`);
        fetchDestinationsData();
      } else {
        recordAudit("Hapus Semua Destinasi", `${total} destinasi`);
        showToast(`Semua (${total}) destinasi berhasil dihapus permanen dari database & web publik.`);
      }
    } catch (err: any) {
      console.error("Delete all destinations exception:", err);
      showToast(`Terjadi kesalahan: ${err?.message || "Koneksi terputus"}`);
      fetchDestinationsData();
    }
  };

  // Handle Add Destination Submit
  const handleAddDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast("Judul destinasi tidak boleh kosong!");
      return;
    }

    const validCatalog = newCatalogItems.filter((it) => it.name.trim().length > 0);
    const rawNum =
      parseInt(newPrice.replace(/\D/g, "")) || validCatalog[0]?.price || 0;
    const generatedSlug =
      newTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "") || `destinasi-${Date.now()}`;

    const newDest = {
      id: generatedSlug,
      title: newTitle.trim(),
      category: newCategory,
      regency: newRegency,
      subregion: newSubregion.trim() || `${newRegency}, Danau Toba`,
      rating: 4.9,
      reviews: 1,
      price: rawNum,
      price_unit: newPriceUnit || validCatalog[0]?.unit || "orang",
      image: newImage || "/images/placeholders/needs-verification.svg",
      description: newDescription.trim() || "Destinasi terkurasi SINDAR TOBA Danau Toba.",
      tags: buildDestinationTags({
        baseTags: [newCategory, newRegency],
        bookingMode: newBookingMode,
        halalStatus: newHalalStatus,
        photoStatus:
          !newImage || newImage.includes("needs-verification")
            ? "needs_verification"
            : "verified",
        whatsappNumber: newWhatsapp,
        mitraCode: newMitraCode,
        catalogTag: validCatalog.length > 0 ? encodeCatalogTag(validCatalog) : undefined,
      }),
    };

    setDestinations([newDest, ...destinations]);
    if (validCatalog.length > 0) {
      saveLocalCatalogOverride(generatedSlug, validCatalog);
    }
    setIsAddDestModalOpen(false);
    setNewTitle("");
    setNewPrice("");
    setNewSubregion("");
    setNewDescription("");
    setNewImage("/images/placeholders/needs-verification.svg");
    setNewBookingMode("mitra_qr");
    setNewHalalStatus("unspecified");
    setNewWhatsapp("");
    setNewMitraCode("");
    setNewCatalogItems([]);

    try {
      const res = await fetch("/api/admin/destinations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newDest),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        showToast(`Gagal menyimpan ke database: ${json?.error || "Akses ditolak"}`);
        fetchDestinationsData();
      } else {
        recordAudit("Tambah Destinasi", newDest.title);
        showToast(`Destinasi & katalog "${newDest.title}" BERHASIL ditambahkan ke Supabase PostgreSQL!`);
      }
    } catch (err: any) {
      console.error("Insert error:", err);
    }
  };

  // Handle Update Destination Submit
  const handleUpdateDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDest) return;

    const validCatalog: PartnerCatalogItem[] = Array.isArray(editingDest._catalogItems)
      ? editingDest._catalogItems.filter((it: PartnerCatalogItem) => it.name.trim().length > 0)
      : [];

    const parsedNum =
      typeof editingDest.price === "string"
        ? parseInt(editingDest.price.replace(/\D/g, "")) || 0
        : Number(editingDest.price) || 0;
    const rawNum = parsedNum > 0 ? parsedNum : validCatalog[0]?.price || 0;

    const preservedPhotoStatus: PhotoStatus =
      !editingDest.image || editingDest.image.includes("needs-verification")
        ? "needs_verification"
        : editingDest.image !== editingDest._originalImage
        ? "verified"
        : editingDest._photoStatus || "verified";

    const updatedTags = buildDestinationTags({
      baseTags:
        Array.isArray(editingDest._displayTags) && editingDest._displayTags.length > 0
          ? editingDest._displayTags
          : [editingDest.category, editingDest.regency].filter(Boolean),
      bookingMode: editingDest._bookingMode || "mitra_qr",
      halalStatus: editingDest._halalStatus || "unspecified",
      photoStatus: preservedPhotoStatus,
      whatsappNumber: editingDest._whatsapp || "",
      mitraCode: editingDest._mitraCode || "",
      catalogTag: validCatalog.length > 0 ? encodeCatalogTag(validCatalog) : undefined,
    });

    const target = {
      id: editingDest.id,
      title: editingDest.title,
      category: editingDest.category,
      regency: editingDest.regency,
      subregion: editingDest.subregion,
      price: rawNum,
      price_unit: editingDest.price_unit,
      image: editingDest.image,
      description: editingDest.description,
      tags: updatedTags,
      status: editingDest.status || "Aktif",
    };

    setDestinations((prev) =>
      prev.map((d) => (d.id === editingDest.id ? { ...d, ...target } : d))
    );
    saveLocalCatalogOverride(editingDest.id, validCatalog);
    setEditingDest(null);

    try {
      const res = await fetch("/api/admin/destinations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(target),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        showToast(`Gagal update database: ${json?.error || "Akses ditolak"}`);
        fetchDestinationsData();
      } else {
        recordAudit("Edit Destinasi", target.title);
        showToast(`Destinasi & katalog "${target.title}" BERHASIL diupdate di Supabase!`);
      }
    } catch (err: any) {
      console.error("Update error:", err);
    }
  };

  const [partners, setPartners] = useState<RegisteredMitraRecord[]>(DEFAULT_ADMIN_PARTNERS);

  // Default empty escrow transactions for fresh state
  const defaultTransactions: any[] = [];

  const [recentTransactions, setRecentTransactions] = useState<any[]>(defaultTransactions);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);
  const [viewingProofTx, setViewingProofTx] = useState<any | null>(null);

  // Feedbacks & Operational Expenses State
  const [feedbacks, setFeedbacks] = useState<CustomerFeedback[]>([]);
  const [isLoadingFeedbacks, setIsLoadingFeedbacks] = useState(false);
  const [withdrawals, setWithdrawals] = useState<MitraWithdrawalRecord[]>([]);
  const [referralWithdrawals, setReferralWithdrawals] = useState<ReferralWithdrawalEntry[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [expDate, setExpDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [expCategory, setExpCategory] =
    useState<ExpenseCategory>("Pencairan Mitra");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expProofRef, setExpProofRef] = useState("");

  const fetchFeedbacksData = async () => {
    setIsLoadingFeedbacks(true);
    try {
      const list = await fetchAllFeedbacksWithSync();
      setFeedbacks(list);
    } finally {
      setIsLoadingFeedbacks(false);
    }
  };

  useEffect(() => {
    fetchFeedbacksData();
    fetchAllExpensesWithSync().then((list) => setExpenses(list));
    fetchAllPartnersWithSync().then((list) => setPartners(list));
    fetchAllWithdrawalsWithSync().then((list) => setWithdrawals(list));
    fetchAllReferralWithdrawalsWithSync().then((list) => setReferralWithdrawals(list));
    fetchAdminActivitiesWithSync().then((list) => setAdminActivities(list));
    fetchWeatherAlertWithSync().then((w) => {
      setWeatherAlertActive(w.active);
      if (w.message) setWeatherAlertMessage(w.message);
    });
  }, []);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = parseInt(expAmount.replace(/\D/g, ""), 10) || 0;
    if (!expDesc.trim() || numericAmt <= 0) {
      showToast("Lengkapi keterangan dan nominal pengeluaran yang valid.");
      return;
    }
    const updated = await saveExpenseWithSync({
      date: expDate,
      category: expCategory,
      description: expDesc.trim(),
      amount: numericAmt,
      proofRef: expProofRef.trim() || "-",
    });
    setExpenses(updated);
    setExpDesc("");
    setExpAmount("");
    setExpProofRef("");
    recordAudit("Catat Pengeluaran", `${expCategory} - Rp ${numericAmt.toLocaleString("id-ID")}`);
    showToast("Catatan pengeluaran operasional tersinkronisasi ke Cloud & Lokal!");
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm("Hapus catatan pengeluaran ini?")) return;
    const updated = await deleteExpenseWithSync(id);
    setExpenses(updated);
    recordAudit("Hapus Pengeluaran", id);
    showToast("Catatan pengeluaran dihapus.");
  };

  // Sync Transactions from LocalStorage & Supabase tickets
  const fetchTransactionsData = async () => {
    setIsLoadingTransactions(true);
    let localList: any[] = [];
    if (typeof window !== "undefined") {
      try {
        const storedTrx = localStorage.getItem("sindar_transactions");
        if (storedTrx) {
          const parsed = JSON.parse(storedTrx);
          if (Array.isArray(parsed)) {
            localList = parsed;
          }
        }
      } catch (e) {
        console.error(e);
      }
    }

    let remoteTicketRows: any[] | null = null;
    try {
      const opsRes = await fetch("/api/admin/operations?resource=tickets", {
        cache: "no-store",
      });
      if (opsRes.ok) {
        const opsJson = await opsRes.json();
        if (opsJson?.ok && Array.isArray(opsJson.tickets) && opsJson.tickets.length > 0) {
          remoteTicketRows = opsJson.tickets;
        }
      }
    } catch {
      // Fallback to direct Supabase query below
    }

    if (!remoteTicketRows && isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("tickets")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && Array.isArray(data) && data.length > 0) {
          remoteTicketRows = data;
        }
      } catch (err) {
        console.error("Supabase transactions fetch error:", err);
      }
    }

    if (remoteTicketRows && remoteTicketRows.length > 0) {
      try {
        const data = remoteTicketRows;
        if (data.length > 0) {
          const localByTrxId = new Map(localList.map((l: any) => [l.trxId, l]));
          const mapped = data.map((d: any) => {
            const trxId = `TRX-${d.booking_code}`;
            const localMatch = localByTrxId.get(trxId);
            const { addons: cleanAddons, meta } = unpackTicketAddons(d.addons);
            const createdIso = meta.purchasedAt || d.created_at || new Date().toISOString();
            const createdDate = new Date(createdIso);
            const travelerName =
              meta.customerName || localMatch?.traveler || "Wisatawan";
            const customerPhone = meta.customerPhone || localMatch?.customerPhone || "-";
            const customerEmail = meta.customerEmail || localMatch?.customerEmail || "";
            const customerCode =
              meta.customerCode ||
              localMatch?.customerCode ||
              generateCustomerCode(customerEmail || customerPhone || travelerName);
            const rawStatus = (d.status || "").toLowerCase();

            return {
              trxId,
              bookingCode: d.booking_code,
              dateISO: createdIso,
              dateFormatted: createdDate.toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }),
              time:
                createdDate.toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                }) + " WIB",
              customerCode,
              traveler: travelerName,
              customerEmail,
              customerPhone,
              item: `${d.visitors}x ${d.destination_name}${
                cleanAddons.length > 0 ? " + " + cleanAddons[0] : ""
              }`,
              destinationName: d.destination_name,
              visitDate: meta.visitDateDisplay || d.visit_date,
              visitorsLabel: `${d.visitors} Orang`,
              addons: cleanAddons,
              grossAmount: Number(meta.grossAmount ?? d.total_paid) || 0,
              discountAmount: Number(meta.discountAmount ?? localMatch?.discountAmount ?? 0) || 0,
              promoCode: meta.promoCode || localMatch?.promoCode || "",
              isRepeatBuyer: Boolean(meta.isRepeatBuyer ?? localMatch?.isRepeatBuyer),
              amount: `Rp ${Number(d.total_paid).toLocaleString("id-ID")}`,
              channel: meta.paymentChannel || localMatch?.channel || "QRIS Resmi SINDAR TOBA",
              acquisitionChannel:
                meta.acquisitionChannel ||
                localMatch?.acquisitionChannel ||
                "Website Langsung",
              referenceNote: meta.paymentRef || localMatch?.referenceNote || "-",
              proofDataUrl: meta.proofDataUrl || localMatch?.proofDataUrl || "",
              escrowStatus: rawStatus.includes("selesai")
                ? "Siap Dicairkan ke Mitra"
                : rawStatus.includes("ditolak")
                ? "Pembayaran Ditolak"
                : rawStatus.includes("menunggu")
                ? "Menunggu Verifikasi Admin"
                : "Tertahan di Escrow",
            };
          });

          const remoteIds = new Set(mapped.map((m: any) => m.trxId));
          const combined = [
            ...mapped,
            ...localList.filter((l: any) => !remoteIds.has(l.trxId)),
          ];
          setRecentTransactions(combined);
          setIsLoadingTransactions(false);
          return;
        }
      } catch (err) {
        console.error("Supabase transactions fetch error:", err);
      }
    }

    setRecentTransactions(localList);
    setIsLoadingTransactions(false);
  };

  useEffect(() => {
    fetchTransactionsData();
    const refresh = () => {
      if (document.visibilityState === "visible") fetchTransactionsData();
    };
    const timer = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const handleApprovePartner = async (id: string) => {
    const updated = await updateMitraStatusWithSync(id, "Disetujui");
    setPartners(updated);
    recordAudit("Setujui Mitra", id);
    showToast(`Mitra ${id} berhasil diverifikasi dan tersinkronisasi!`);
  };

  const handleRejectPartner = async (id: string) => {
    const updated = await updateMitraStatusWithSync(id, "Ditolak / Perlu Revisi");
    setPartners(updated);
    recordAudit("Revisi Mitra", id);
    showToast(`Mitra ${id} ditandai untuk revisi dokumen NIB/KTP.`);
  };

  const handleDeletePartner = async (partner: RegisteredMitraRecord) => {
    if (
      !window.confirm(
        `Hapus mitra "${partner.businessName}" (${partner.code}) secara permanen dari database & web publik beserta seluruh listing miliknya?`
      )
    ) {
      return;
    }
    const updated = await deleteMitraWithSync(partner.id, partner.code);
    setPartners(updated);
    await fetchDestinationsData();
    recordAudit("Hapus Mitra", `${partner.businessName} (${partner.code})`);
    showToast(
      `Mitra "${partner.businessName}" beserta listing miliknya berhasil dihapus dari database & web publik.`
    );
  };

  const executeBulkDeletePartners = async () => {
    if (partners.length === 0) {
      showToast("Daftar mitra sudah kosong.");
      return;
    }
    const total = partners.length;
    setBulkDeleteTarget(null);
    setBulkDeleteConfirmText("");
    const updated = await deleteAllMitrasWithSync(partners);
    setPartners(updated);
    await fetchDestinationsData();
    recordAudit("Hapus Semua Mitra", `${total} mitra`);
    showToast(`Semua (${total}) mitra berhasil dihapus dari database & tampilan publik.`);
  };

  const handleUpdateWithdrawalStatus = async (
    w: MitraWithdrawalRecord,
    newStatus: "Sudah Ditransfer" | "Ditolak"
  ) => {
    const result = await updateMitraWithdrawalStatusWithSync(w.id, w.mitraCode, newStatus);
    if (!result.ok) {
      showToast(`Gagal memperbarui pencairan: ${result.error || "coba lagi"}`);
      return;
    }
    setWithdrawals((prev) =>
      prev.map((item) => (item.id === w.id ? { ...item, status: newStatus } : item))
    );
    recordAudit(`Pencairan Mitra: ${newStatus}`, `${w.id} (${w.mitraName})`);
    showToast(
      newStatus === "Sudah Ditransfer"
        ? `Pencairan ${w.id} (${w.mitraName}) ditandai Sudah Ditransfer.`
        : `Pengajuan ${w.id} ditolak dan saldo dikembalikan ke mitra.`
    );
  };

  const handleUpdateReferralWithdrawalStatus = async (
    rw: ReferralWithdrawalEntry,
    newStatus: "Sudah Ditransfer" | "Ditolak"
  ) => {
    const result = await updateReferralWithdrawalStatusWithSync(rw.id, newStatus);
    if (!result.ok) {
      showToast(`Gagal memperbarui pencairan komisi: ${result.error || "coba lagi"}`);
      return;
    }
    setReferralWithdrawals((prev) =>
      prev.map((item) => (item.id === rw.id ? { ...item, status: newStatus } : item))
    );
    recordAudit(`Pencairan Referral: ${newStatus}`, `${rw.id} (${rw.accountName})`);
    showToast(
      newStatus === "Sudah Ditransfer"
        ? `Pencairan komisi referral ${rw.id} ditandai Sudah Ditransfer.`
        : `Pengajuan pencairan komisi referral ${rw.id} ditolak.`
    );
  };

  const handleVerifyPayment = async (trxId: string) => {
    const bookingCode = trxId.replace(/^TRX-/, "");

    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "ticket_status",
          bookingCode,
          status: "Lunas (Siap Digunakan)",
        }),
      });
      const errJson = await res.json().catch(() => null);
      if (!res.ok && res.status !== 503) {
        showToast(
          `Gagal verifikasi pembayaran ${bookingCode}: ${
            errJson?.error || "Sesi Admin berakhir, silakan login ulang."
          }`
        );
        return;
      }
    } catch (err) {
      console.error("Verify payment API error:", err);
      showToast(`Koneksi ke server gagal saat verifikasi ${bookingCode}. Coba lagi.`);
      return;
    }

    setRecentTransactions((prev) =>
      prev.map((tx) =>
        tx.trxId === trxId ? { ...tx, escrowStatus: "Tertahan di Escrow" } : tx
      )
    );
    if (viewingProofTx?.trxId === trxId) {
      setViewingProofTx(null);
    }

    if (typeof window !== "undefined") {
      try {
        const storedTkt = JSON.parse(localStorage.getItem("sindar_purchased_tickets") || "[]");
        const updatedTkt = storedTkt.map((t: any) =>
          t.bookingCode === bookingCode ? { ...t, status: "Lunas (Siap Digunakan)" } : t
        );
        localStorage.setItem("sindar_purchased_tickets", JSON.stringify(updatedTkt));

        const storedTrx = JSON.parse(localStorage.getItem("sindar_transactions") || "[]");
        const updatedTrx = storedTrx.map((tx: any) =>
          tx.trxId === trxId ? { ...tx, escrowStatus: "Tertahan di Escrow" } : tx
        );
        localStorage.setItem("sindar_transactions", JSON.stringify(updatedTrx));
      } catch (err) {
        console.error(err);
      }
    }

    recordAudit("Verifikasi Lunas Pembayaran", bookingCode);
    showToast(`Pembayaran ${bookingCode} berhasil diverifikasi Lunas! QR E-Tiket aktif.`);
  };

  const handleRejectPayment = async (trxId: string) => {
    const bookingCode = trxId.replace(/^TRX-/, "");
    if (!window.confirm(`Tolak bukti pembayaran untuk pesanan ${bookingCode}?`)) return;

    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "ticket_status",
          bookingCode,
          status: "Pembayaran Ditolak (Bukti Tidak Valid)",
        }),
      });
      const errJson = await res.json().catch(() => null);
      if (!res.ok && res.status !== 503) {
        showToast(
          `Gagal menolak pembayaran ${bookingCode}: ${
            errJson?.error || "Sesi Admin berakhir, silakan login ulang."
          }`
        );
        return;
      }
    } catch (err) {
      console.error("Reject payment API error:", err);
      showToast(`Koneksi ke server gagal saat menolak ${bookingCode}. Coba lagi.`);
      return;
    }

    setRecentTransactions((prev) =>
      prev.map((tx) =>
        tx.trxId === trxId ? { ...tx, escrowStatus: "Pembayaran Ditolak" } : tx
      )
    );
    if (viewingProofTx?.trxId === trxId) {
      setViewingProofTx(null);
    }

    if (typeof window !== "undefined") {
      try {
        const storedTkt = JSON.parse(localStorage.getItem("sindar_purchased_tickets") || "[]");
        const updatedTkt = storedTkt.map((t: any) =>
          t.bookingCode === bookingCode
            ? { ...t, status: "Pembayaran Ditolak (Bukti Tidak Valid)" }
            : t
        );
        localStorage.setItem("sindar_purchased_tickets", JSON.stringify(updatedTkt));

        const storedTrx = JSON.parse(localStorage.getItem("sindar_transactions") || "[]");
        const updatedTrx = storedTrx.map((tx: any) =>
          tx.trxId === trxId ? { ...tx, escrowStatus: "Pembayaran Ditolak" } : tx
        );
        localStorage.setItem("sindar_transactions", JSON.stringify(updatedTrx));
      } catch (err) {
        console.error(err);
      }
    }

    recordAudit("Tolak Bukti Pembayaran", bookingCode);
    showToast(`Pesanan ${bookingCode} ditandai Pembayaran Ditolak.`);
  };

  const handleExportTransactionsCsv = () => {
    const sourceList =
      channelFilter === "all"
        ? recentTransactions
        : recentTransactions.filter(
            (tx) => (tx.acquisitionChannel || "Website Langsung") === channelFilter
          );

    if (sourceList.length === 0) {
      showToast("Belum ada data transaksi pada filter ini untuk diunduh.");
      return;
    }
    const headers = [
      "Tanggal",
      "Waktu",
      "ID Transaksi",
      "Kode Booking",
      "Kode Pelanggan",
      "Nama Pelanggan",
      "No WhatsApp",
      "Produk / Layanan",
      "Nominal (Rp)",
      "Metode Pembayaran",
      "Ref Pengirim",
      "Channel Akuisisi",
      "Status",
    ];
    const rows = sourceList.map((tx) => [
      tx.dateFormatted || "-",
      tx.time || "-",
      tx.trxId,
      tx.bookingCode || tx.trxId.replace(/^TRX-/, ""),
      tx.customerCode || "-",
      tx.traveler || "-",
      tx.customerPhone || "-",
      tx.item || "-",
      parseRupiah(tx.amount),
      tx.channel || "QRIS Resmi SINDAR TOBA",
      tx.referenceNote || "-",
      tx.acquisitionChannel || "Website Langsung",
      tx.escrowStatus || "-",
    ]);
    const todayStr = new Date().toISOString().split("T")[0];
    const suffix =
      channelFilter === "all"
        ? "Semua_Channel"
        : channelFilter.replace(/[^a-zA-Z0-9]+/g, "_");
    downloadCsvFile(`Rekap_Penjualan_SINDAR_TOBA_${suffix}_${todayStr}.csv`, headers, rows);
    showToast(`Rekap ${sourceList.length} transaksi berhasil diunduh dalam format CSV!`);
  };

  const handleExportTransactionsExcel = async () => {
    const sourceList =
      channelFilter === "all"
        ? recentTransactions
        : recentTransactions.filter(
            (tx) => (tx.acquisitionChannel || "Website Langsung") === channelFilter
          );

    if (sourceList.length === 0) {
      showToast("Belum ada data transaksi pada filter ini untuk diunduh.");
      return;
    }

    const label = channelFilter === "all" ? "Semua Channel" : channelFilter;
    await exportAdminTransactionsExcel({
      transactions: sourceList,
      filterLabel: label,
    });
    showToast(`Rekap ${sourceList.length} transaksi berhasil diunduh dalam format Excel (.xlsx)!`);
  };

  const handlePrintAdminReceipt = async (tx: any) => {
    const bookingCode = tx.bookingCode || tx.trxId.replace(/^TRX-/, "");
    const statusLower = (tx.escrowStatus || "").toLowerCase();
    const isLunas = !statusLower.includes("menunggu") && !statusLower.includes("ditolak");
    const qrUrl = isLunas ? await generateQrDataUrl(bookingCode, 240) : undefined;
    openPrintableReceipt({
      bookingCode,
      trxId: tx.trxId,
      customerCode: tx.customerCode,
      customerName: tx.traveler,
      customerEmail: tx.customerEmail,
      customerPhone: tx.customerPhone !== "-" ? tx.customerPhone : undefined,
      destination: tx.destinationName || tx.item,
      visitDate: tx.visitDate || tx.dateFormatted || "-",
      visitors: tx.visitorsLabel || `${tx.quantity || 1} Orang`,
      addons: tx.addons,
      grossAmount: parseRupiah(tx.amount),
      totalPaid: tx.amount,
      paymentChannel: tx.channel || "QRIS Resmi SINDAR TOBA",
      acquisitionChannel: tx.acquisitionChannel || "Website Langsung",
      status: tx.escrowStatus || "Menunggu Verifikasi",
      purchasedAt: tx.dateISO,
      qrDataUrl: qrUrl,
    });
  };

  // Real-time computed metrics (no hardcoded fake numbers)
  const validTransactions = recentTransactions.filter(
    (tx) => !tx.escrowStatus?.toLowerCase().includes("ditolak")
  );
  const paidTransactions = validTransactions.filter(
    (tx) => !tx.escrowStatus?.toLowerCase().includes("menunggu")
  );
  const pendingTransactions = recentTransactions.filter((tx) =>
    tx.escrowStatus?.toLowerCase().includes("menunggu")
  );
  const totalGrossRevenue = paidTransactions.reduce(
    (sum, tx) => sum + parseRupiah(tx.amount),
    0
  );
  const platformMargin = Math.round(totalGrossRevenue * 0.1);

  const customerOrderCounts = new Map<string, number>();
  validTransactions.forEach((tx) => {
    const key = (tx.customerCode || tx.traveler || "guest").toUpperCase();
    customerOrderCounts.set(key, (customerOrderCounts.get(key) || 0) + 1);
  });
  const uniqueCustomersCount = customerOrderCounts.size;
  const repeatBuyersCount = Array.from(customerOrderCounts.values()).filter(
    (cnt) => cnt >= 2
  ).length;

  const approvedPartnersCount = partners.filter((p) => p.status === "Disetujui").length;
  const pendingPartnersCount = partners.filter(
    (p) => p.status === "Menunggu Verifikasi"
  ).length;

  const channelSummary = ACQUISITION_CHANNELS.map((ch) => {
    const list = recentTransactions.filter(
      (tx) => (tx.acquisitionChannel || "Website Langsung") === ch
    );
    const revenue = list
      .filter(
        (tx) =>
          !tx.escrowStatus?.toLowerCase().includes("menunggu") &&
          !tx.escrowStatus?.toLowerCase().includes("ditolak")
      )
      .reduce((sum, tx) => sum + parseRupiah(tx.amount), 0);
    return { channel: ch, count: list.length, revenue };
  });

  const filteredDestinations = destinations.filter((dest) => {
    const q = destSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(dest.title || "").toLowerCase().includes(q) ||
      String(dest.id || "").toLowerCase().includes(q) ||
      String(dest.category || "").toLowerCase().includes(q) ||
      String(dest.regency || "").toLowerCase().includes(q) ||
      String(dest.subregion || "").toLowerCase().includes(q) ||
      (Array.isArray(dest.tags) && dest.tags.some((t: string) => String(t).toLowerCase().includes(q)))
    );
  });

  const filteredTransactions = recentTransactions.filter((tx) => {
    const matchChannel =
      channelFilter === "all" ||
      (tx.acquisitionChannel || "Website Langsung") === channelFilter;
    if (!matchChannel) return false;
    const q = txSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(tx.trxId || "").toLowerCase().includes(q) ||
      String(tx.bookingCode || "").toLowerCase().includes(q) ||
      String(tx.traveler || "").toLowerCase().includes(q) ||
      String(tx.customerCode || "").toLowerCase().includes(q) ||
      String(tx.item || "").toLowerCase().includes(q) ||
      String(tx.destinationName || "").toLowerCase().includes(q)
    );
  });

  // Financial & Expense Calculations
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const totalDiscounts = paidTransactions.reduce(
    (sum, tx) => sum + (Number(tx.discountAmount) || 0),
    0
  );
  const netProfit = totalGrossRevenue - totalExpenses;
  const grossMarginPct =
    totalGrossRevenue > 0
      ? Math.round((netProfit / totalGrossRevenue) * 1000) / 10
      : 0;

  // Weekly Trend Buckets (last 5 weeks ending this week)
  const getWeekStartDate = (isoOrDate: Date): Date => {
    const d = new Date(isoOrDate);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day; // Monday start
    d.setDate(d.getDate() + diff);
    return d;
  };

  const weeklyBuckets = (() => {
    const currentWeekStart = getWeekStartDate(new Date());
    const weeks: { key: string; label: string; count: number; revenue: number }[] = [];
    for (let offset = 4; offset >= 0; offset--) {
      const start = new Date(currentWeekStart);
      start.setDate(start.getDate() - offset * 7);
      const key = start.toISOString().split("T")[0];
      const label = start.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
      });
      weeks.push({ key, label: `Mg ${label}`, count: 0, revenue: 0 });
    }
    const bucketMap = new Map(weeks.map((w) => [w.key, w]));

    validTransactions.forEach((tx) => {
      const parsed = tx.dateISO ? new Date(tx.dateISO) : new Date();
      if (Number.isNaN(parsed.getTime())) return;
      const ws = getWeekStartDate(parsed).toISOString().split("T")[0];
      const target = bucketMap.get(ws);
      if (target) {
        target.count += 1;
        if (!tx.escrowStatus?.toLowerCase().includes("menunggu")) {
          target.revenue += parseRupiah(tx.amount);
        }
      }
    });

    return weeks;
  })();

  const maxWeeklyCount = Math.max(1, ...weeklyBuckets.map((w) => w.count));

  // Feedback Analytics
  const avgFeedbackRating =
    feedbacks.length > 0
      ? Math.round(
          (feedbacks.reduce((s, f) => s + (f.rating || 0), 0) / feedbacks.length) * 10
        ) / 10
      : 0;
  const recommendRatePct =
    feedbacks.length > 0
      ? Math.round(
          (feedbacks.filter((f) => f.wouldRecommend).length / feedbacks.length) * 100
        )
      : 0;
  const feedbackCategoryCounts = FEEDBACK_CATEGORIES.map((cat) => {
    const matches = feedbacks.filter((f) => f.category === cat);
    return {
      category: cat,
      count: matches.length,
      avgRating:
        matches.length > 0
          ? Math.round(
              (matches.reduce((s, m) => s + (m.rating || 0), 0) / matches.length) * 10
            ) / 10
          : 0,
    };
  }).sort((a, b) => b.count - a.count);

  const handleExportFinanceCsv = () => {
    const todayStr = new Date().toISOString().split("T")[0];
    const headers = ["Jenis", "Tanggal", "Kategori", "Keterangan / Produk", "Referensi", "Masuk (Rp)", "Keluar (Rp)"];
    const rows: unknown[][] = [];

    paidTransactions.forEach((tx) => {
      rows.push([
        "Pemasukan",
        tx.dateFormatted || "-",
        tx.acquisitionChannel || "Website Langsung",
        `${tx.item} (${tx.traveler})`,
        tx.trxId,
        parseRupiah(tx.amount),
        0,
      ]);
    });

    expenses.forEach((exp) => {
      rows.push([
        "Pengeluaran",
        exp.date,
        exp.category,
        exp.description,
        exp.proofRef || "-",
        0,
        exp.amount,
      ]);
    });

    rows.push(["RINGKASAN", todayStr, "Total Pemasukan Lunas", "-", "-", totalGrossRevenue, 0]);
    rows.push(["RINGKASAN", todayStr, "Total Pengeluaran", "-", "-", 0, totalExpenses]);
    rows.push(["RINGKASAN", todayStr, `Laba Bersih (Margin ${grossMarginPct}%)`, "-", "-", netProfit, 0]);

    downloadCsvFile(`Laporan_Keuangan_SINDAR_TOBA_${todayStr}.csv`, headers, rows);
    showToast("Laporan keuangan CSV berhasil diunduh!");
  };

  const handleExportFinanceExcel = async () => {
    const escrowPendingTotal = pendingTransactions.reduce(
      (sum, tx) => sum + parseRupiah(tx.amount),
      0
    );
    await exportAdminFinanceExcel({
      paidTransactions,
      expenses,
      totalGrossRevenue,
      totalExpenses,
      netProfit,
      grossMarginPct,
      escrowPendingTotal,
      channelBreakdown: channelSummary,
    });
    showToast("Laporan keuangan Excel (.xlsx) multi-sheet berhasil diunduh!");
  };

  const handleExportFeedbacksCsv = () => {
    if (feedbacks.length === 0) {
      showToast("Belum ada data feedback untuk diunduh.");
      return;
    }
    const headers = [
      "Tanggal",
      "Kode Booking",
      "Kode Pelanggan",
      "Nama Pelanggan",
      "Produk",
      "Kategori Tema",
      "Rating (1-5)",
      "Rekomendasi",
      "Komentar",
    ];
    const rows = feedbacks.map((f) => [
      new Date(f.createdAt).toLocaleDateString("id-ID"),
      f.bookingCode,
      f.customerCode,
      f.customerName,
      f.product,
      f.category,
      f.rating,
      f.wouldRecommend ? "Ya" : "Tidak",
      f.comment,
    ]);
    const todayStr = new Date().toISOString().split("T")[0];
    downloadCsvFile(`Rekap_Feedback_SINDAR_TOBA_${todayStr}.csv`, headers, rows);
    showToast("Rekap feedback pelanggan CSV berhasil diunduh!");
  };

  const filteredPartners = partners
    .filter((p) =>
      partnerFilter === "all"
        ? true
        : partnerFilter === "pending"
        ? p.status === "Menunggu Verifikasi"
        : p.status === "Disetujui"
    )
    .filter((p) => {
      const q = partnerSearchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(p.businessName || "").toLowerCase().includes(q) ||
        String(p.code || "").toLowerCase().includes(q) ||
        String(p.id || "").toLowerCase().includes(q) ||
        String(p.owner || "").toLowerCase().includes(q) ||
        String(p.email || "").toLowerCase().includes(q) ||
        String(p.regency || "").toLowerCase().includes(q) ||
        String(p.category || "").toLowerCase().includes(q)
      );
    });

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#1a3a34]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 max-w-md bg-[#1a3a34] text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-[#c29d59] flex items-center gap-3 animate-in fade-in slide-in-from-top-4">
          <Database className="w-5 h-5 text-[#c29d59] shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toastMessage}</p>
        </div>
      )}

      {/* Top Operational Bar */}
      <header className="bg-[#1a3a34] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#c29d59]/30 sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#122a25] border border-[#c29d59] flex items-center justify-center font-cinzel font-bold text-xs text-[#c29d59] shrink-0">
              ST
            </div>
            <div>
              <span className="font-cinzel text-xs sm:text-sm font-bold tracking-widest block text-white truncate">
                DASHBOARD ADMIN — SINDAR TOBA
              </span>
              <span className="text-[9.5px] sm:text-[10px] text-[#c29d59] tracking-wider uppercase block">
                Tim Operasional • Ekosistem Pariwisata &amp; UMKM
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 text-[11.5px] sm:text-[12px]">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-medium">
                {isSupabaseConfigured ? "Supabase Live: Terhubung" : "Database: Siap Sinkron"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openWeatherModal}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-[11.5px] font-semibold transition-colors border ${
                  weatherAlertActive
                    ? "bg-red-600 text-white border-red-400 animate-pulse"
                    : "bg-[#122a25] hover:bg-amber-900/60 text-amber-200 border-amber-400/40"
                }`}
                title="Kelola Pengaturan Peringatan Siaga Cuaca Kaldera ke Publik"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{weatherAlertActive ? "Siaga Cuaca: AKTIF" : "Siaga Cuaca"}</span>
              </button>

              <Link
                href="/mitra/scan"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#122a25] hover:bg-[#0c1f1b] border border-[#c29d59]/60 text-[#c29d59] text-[11px] sm:text-[11.5px] font-medium transition-colors"
                title="Buka Scanner Gerbang / Validasi Tiket"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scanner Gerbang</span>
              </Link>

              <span className="text-white/70 hidden sm:inline">
                Staf: <strong className="text-white">{staffName}</strong>
              </span>

              <button
                type="button"
                onClick={handleAdminLogout}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
                title="Keluar Dashboard Admin"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Production Environment Checklist Notice */}
        {securityStatus && !securityStatus.allConfigured && (
          <div className="bg-amber-50 border border-amber-300 text-amber-950 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <strong className="block text-[13px] mb-0.5">
                  Lengkapi Konfigurasi Produksi di Vercel Environment Variables:
                </strong>
                <span>
                  {!securityStatus.hasServiceRoleKey && "• SUPABASE_SERVICE_ROLE_KEY belum diisi (diperlukan agar RLS ketat & upload Storage penuh aktif). "}
                  {!securityStatus.adminPasswordConfigured && "• ADMIN_PASSWORD belum diubah dari default. "}
                  {!securityStatus.sessionSecretConfigured && "• AUTH_SESSION_SECRET (min 24 karakter) belum diisi."}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Weather Alert Banner */}
        {weatherAlertActive && (
          <div className="bg-red-900/90 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-in fade-in">
            <div className="flex items-center gap-3 flex-1">
              <AlertTriangle className="w-5 h-5 text-yellow-400 shrink-0" />
              <div className="flex-1">
                <span className="font-bold text-xs sm:text-sm block">PERINGATAN SIAGA CUACA KALDERA AKTIF (TAMPIL DI WEBSITE PUBLIK)</span>
                <span className="text-[11.5px] sm:text-xs text-white/90">
                  {weatherAlertMessage}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={openWeatherModal}
              className="self-start sm:self-auto px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-semibold shrink-0"
            >
              Kelola / Nonaktifkan Siaga
            </button>
          </div>
        )}

        {/* 7-Item Real-Time Admin Metric Cards */}
        <section className="space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-cinzel text-[11px] font-bold text-[#575e5b] tracking-[2px] uppercase">
              Ringkasan Operasional Real-Time SINDAR TOBA
            </h2>
            <span className="text-[10.5px] sm:text-[11px] text-[#575e5b]">
              Data Aktual Tersinkronisasi
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              {
                label: "Pendapatan Lunas",
                value: `Rp ${totalGrossRevenue.toLocaleString("id-ID")}`,
                change: `${paidTransactions.length} Trx Lunas`,
                icon: TrendingUp,
                color: "text-emerald-700",
              },
              {
                label: "Total Pesanan",
                value: `${recentTransactions.length} Trx`,
                change: `${validTransactions.length} Pesanan Sah`,
                icon: CreditCard,
                color: "text-[#1a3a34]",
              },
              {
                label: "Perlu Verifikasi",
                value: `${pendingTransactions.length} Bukti`,
                change:
                  pendingTransactions.length > 0 ? "Cek Mutasi QRIS" : "Semua Terverifikasi",
                icon: Clock,
                color: "text-amber-700",
              },
              {
                label: "Pelanggan Unik",
                value: `${uniqueCustomersCount} Orang`,
                change: `${repeatBuyersCount} Repeat Buyer`,
                icon: Users,
                color: "text-[#3d6b75]",
              },
              {
                label: "Margin Platform",
                value: `Rp ${platformMargin.toLocaleString("id-ID")}`,
                change: "Estimasi Komisi 10%",
                icon: ShieldCheck,
                color: "text-emerald-800",
              },
              {
                label: "Mitra UMKM",
                value: `${approvedPartnersCount} Aktif`,
                change: `${pendingPartnersCount} Menunggu`,
                icon: Building,
                color: "text-[#c29d59]",
              },
              {
                label: "Katalog Layanan",
                value: `${destinations.length} Produk`,
                change: "Tersinkron Cloud",
                icon: Compass,
                color: "text-[#1a3a34]",
              },
            ].map((m, idx) => {
              const Icon = m.icon;
              return (
                <div key={idx} className="bg-white border border-[#e8e2d9] rounded-2xl p-3.5 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[9.5px] sm:text-[10px] font-bold text-[#575e5b] uppercase tracking-wider truncate">
                      {m.label}
                    </span>
                    <Icon className={`w-3.5 h-3.5 ${m.color} shrink-0`} />
                  </div>
                  <div>
                    <span className="font-cinzel text-base sm:text-lg font-bold text-[#1a3a34] block">
                      {m.value}
                    </span>
                    <span className="text-[9.5px] sm:text-[10px] text-emerald-700 font-semibold block mt-0.5">
                      {m.change}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Quick Notification Banner for Pending QRIS Verifications */}
        {pendingTransactions.length > 0 && activeTab !== "transaksi" && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-amber-950 text-xs sm:text-[13px]">
              <Clock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Ada <strong>{pendingTransactions.length} transaksi QRIS</strong> yang menunggu verifikasi pembayaran Admin agar QR E-Tiket wisatawan aktif.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("transaksi")}
              className="self-start sm:self-auto px-4 py-1.5 rounded-full bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-bold uppercase tracking-wider shrink-0 transition-colors"
            >
              Verifikasi Sekarang →
            </button>
          </div>
        )}

        {/* Admin Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#e8e2d9] pb-3">
          <button
            onClick={() => setActiveTab("destinasi")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
              activeTab === "destinasi"
                ? "bg-[#1a3a34] text-white shadow-sm"
                : "bg-white text-[#575e5b] hover:bg-[#faf8f5] border border-[#e8e2d9]"
            }`}
          >
            <Database className="w-4 h-4 text-[#c29d59]" />
            <span>Kelola Destinasi & Layanan ({destinations.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("mitra")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
              activeTab === "mitra"
                ? "bg-[#1a3a34] text-white shadow-sm"
                : "bg-white text-[#575e5b] hover:bg-[#faf8f5] border border-[#e8e2d9]"
            }`}
          >
            <Users className="w-4 h-4 text-[#c29d59]" />
            <span>Verifikasi Mitra ({partners.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("transaksi")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
              activeTab === "transaksi"
                ? "bg-[#1a3a34] text-white shadow-sm"
                : "bg-white text-[#575e5b] hover:bg-[#faf8f5] border border-[#e8e2d9]"
            }`}
          >
            <CreditCard className="w-4 h-4 text-[#c29d59]" />
            <span>Audit Transaksi ({recentTransactions.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("laporan")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
              activeTab === "laporan"
                ? "bg-[#1a3a34] text-white shadow-sm"
                : "bg-white text-[#575e5b] hover:bg-[#faf8f5] border border-[#e8e2d9]"
            }`}
          >
            <BarChart3 className="w-4 h-4 text-[#c29d59]" />
            <span>Keuangan, Tren &amp; Feedback ({feedbacks.length})</span>
          </button>
        </div>

        {/* TAB 1: KELOLA DESTINASI (SUPABASE POSTGRESQL CRUD) */}
        {activeTab === "destinasi" && (
          <div className="space-y-6">
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e8e2d9] mb-5">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider">
                      Master Database Cloud
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Tabel: public.destinations
                    </span>
                  </div>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Manajemen Katalog Destinasi & Layanan Wisata
                  </h3>
                  <p className="text-[12px] text-[#575e5b] mt-0.5">
                    Data yang dihapus atau ditambah di sini langsung tersinkronisasi ke PostgreSQL Supabase & seluruh halaman web.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                  <button
                    onClick={fetchDestinationsData}
                    disabled={isLoadingDestinations}
                    className="p-2.5 rounded-full border border-[#e8e2d9] hover:bg-[#faf8f5] text-[#1a3a34] transition-colors"
                    title="Refresh Data dari Supabase"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingDestinations ? "animate-spin" : ""}`} />
                  </button>

                  {destinations.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setBulkDeleteConfirmText("");
                        setBulkDeleteTarget("destinations");
                      }}
                      className="px-3 py-2 rounded-full border border-red-200 hover:border-red-400 hover:bg-red-50 text-red-700 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                      title="Opsi Berbahaya: Kosongkan seluruh tabel destinasi (memerlukan ketik konfirmasi)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Reset Data ({destinations.length})</span>
                    </button>
                  )}

                  <button
                    onClick={() => setIsAddDestModalOpen(true)}
                    className="px-4 py-2 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11.5px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-sm active:scale-95"
                  >
                    <Plus className="w-4 h-4 text-[#c29d59]" />
                    <span>Tambah Destinasi Baru</span>
                  </button>
                </div>
              </div>

              {/* Search Destinations Bar */}
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-grow">
                  <Search className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={destSearchQuery}
                    onChange={(e) => setDestSearchQuery(e.target.value)}
                    placeholder="Cari nama destinasi, ID slug, kategori, kabupaten, atau kode mitra..."
                    className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs sm:text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                  {destSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setDestSearchQuery("")}
                      aria-label="Hapus pencarian destinasi"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#575e5b] hover:text-[#1a3a34]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-[#575e5b] shrink-0">
                  Menampilkan {filteredDestinations.length} dari {destinations.length} entri
                </span>
              </div>

              {/* Destinations Table / Cards */}
              <div className="space-y-3.5">
                {destinations.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#faf8f5] border border-dashed border-[#e8e2d9] text-center">
                    <p className="text-sm font-semibold text-[#1a3a34] mb-1">
                      {isLoadingDestinations ? "Memuat data destinasi dari Supabase..." : "Belum Ada Destinasi di Database"}
                    </p>
                    <p className="text-xs text-[#575e5b]">
                      Katalog destinasi saat ini kosong baik di database maupun di tampilan publik.
                    </p>
                  </div>
                ) : filteredDestinations.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#faf8f5] border border-dashed border-[#e8e2d9] text-center">
                    <p className="text-sm font-semibold text-[#1a3a34] mb-1">
                      Tidak ditemukan destinasi untuk &ldquo;{destSearchQuery}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => setDestSearchQuery("")}
                      className="mt-2 px-4 py-1.5 rounded-full border border-[#e8e2d9] bg-white text-xs font-semibold text-[#1a3a34] hover:border-[#c29d59]"
                    >
                      Reset Pencarian
                    </button>
                  </div>
                ) : filteredDestinations.map((dest) => (
                  <div
                    key={dest.id}
                    className="p-4 sm:p-5 rounded-2xl border border-[#e8e2d9] bg-[#faf8f5] hover:border-[#c29d59] flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-start gap-4">
                      {dest.image && (
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-stone-200 shrink-0 border border-[#e8e2d9]">
                          <img
                            src={dest.image}
                            alt={dest.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "/images/placeholders/needs-verification.svg";
                            }}
                          />
                        </div>
                      )}

                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold text-[#b8653a]">
                            ID: {dest.id}
                          </span>
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            {dest.category}
                          </span>
                          <span className="text-[11px] text-[#575e5b] flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#c29d59]" />
                            {dest.regency}
                          </span>
                        </div>

                        <h4 className="font-newsreader text-base sm:text-lg font-semibold text-[#1a3a34]">
                          {dest.title}
                        </h4>

                        <p className="text-[12px] text-[#575e5b] line-clamp-1 mt-0.5">
                          {dest.description || "Destinasi terdaftar di kawasan Danau Toba."}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-[#1a3a34]">
                          <span>
                            Tarif: <strong>Rp {dest.price ? Number(dest.price).toLocaleString("id-ID") : "Gratis"}</strong> / {dest.price_unit || "orang"}
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-[#b8653a]">
                            {
                              getPartnerCatalog({
                                id: dest.id,
                                title: dest.title,
                                category: dest.category,
                                basePrice: Number(dest.price) || 0,
                                priceUnit: dest.price_unit,
                                description: dest.description,
                                tags: dest.tags,
                              }).items.length
                            }{" "}
                            Item Katalog
                          </span>
                          <span>•</span>
                          <span>Rating: ★ {dest.rating || 4.9} ({dest.reviews || 0} Ulasan)</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons: Edit & Delete */}
                    <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                      <Link
                        href={`/destinasi/${dest.id}`}
                        target="_blank"
                        className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-[#e8e2d9] hover:bg-white text-[#1a3a34] text-xs font-semibold flex items-center gap-1 transition-colors"
                        title="Lihat Halaman Publik"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Pratinjau</span>
                      </Link>

                      <button
                        onClick={() => {
                          const meta = parseDestinationMeta(dest.tags, dest.image);
                          const resolvedItems =
                            decodeCatalogTags(dest.tags) ||
                            getPartnerCatalog({
                              id: dest.id,
                              title: dest.title,
                              category: dest.category,
                              basePrice:
                                typeof dest.price === "string"
                                  ? parseInt(dest.price.replace(/\D/g, "")) || 0
                                  : Number(dest.price) || 0,
                              priceUnit: dest.price_unit,
                              description: dest.description,
                              tags: dest.tags,
                            }).items;
                          setEditingDest({
                            ...dest,
                            _originalImage: dest.image || "",
                            _bookingMode: meta.bookingMode,
                            _halalStatus: meta.halalStatus,
                            _photoStatus: meta.photoStatus,
                            _whatsapp: meta.whatsappNumber,
                            _mitraCode: meta.mitraCode,
                            _displayTags: meta.displayTags,
                            _catalogItems: resolvedItems.map((it) => ({ ...it })),
                          });
                        }}
                        className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-[#c29d59]/50 hover:bg-[#c29d59]/10 text-[#1a3a34] text-xs font-semibold flex items-center gap-1 transition-colors"
                        title="Edit Data & Katalog"
                      >
                        <Edit className="w-3.5 h-3.5 text-[#c29d59]" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>

                      <button
                        onClick={() => handleDeleteDestination(dest.id, dest.title)}
                        className="p-2 sm:px-3.5 sm:py-1.5 rounded-xl border border-red-300 hover:bg-red-50 text-red-600 text-xs font-semibold flex items-center gap-1 transition-colors active:scale-95"
                        title="Hapus Permanen dari Supabase"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VERIFIKASI MITRA & PENCAIRAN DANA */}
        {activeTab === "mitra" && (
          <div className="space-y-6">
          <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#e8e2d9] mb-4">
              <div>
                <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block mb-0.5">
                  Tindakan Prioritas
                </span>
                <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                  Verifikasi Pendaftaran Mitra Baru
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="flex items-center gap-1 bg-[#faf8f5] border border-[#e8e2d9] p-1 rounded-full text-[10.5px] sm:text-[11px]">
                  <button
                    onClick={() => setPartnerFilter("all")}
                    className={`px-3 py-1 rounded-full font-semibold transition-all ${
                      partnerFilter === "all" ? "bg-[#1a3a34] text-white" : "text-[#575e5b]"
                    }`}
                  >
                    Semua ({partners.length})
                  </button>
                  <button
                    onClick={() => setPartnerFilter("pending")}
                    className={`px-3 py-1 rounded-full font-semibold transition-all ${
                      partnerFilter === "pending" ? "bg-[#1a3a34] text-white" : "text-[#575e5b]"
                    }`}
                  >
                    Menunggu ({partners.filter((p) => p.status === "Menunggu Verifikasi").length})
                  </button>
                </div>

                {partners.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBulkDeleteConfirmText("");
                      setBulkDeleteTarget("partners");
                    }}
                    className="px-3 py-1.5 rounded-full border border-red-200 hover:border-red-400 hover:bg-red-50 text-red-700 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                    title="Opsi Berbahaya: Hapus seluruh data mitra (memerlukan ketik konfirmasi)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Reset Mitra ({partners.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Search Partners Bar */}
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-grow">
                <Search className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={partnerSearchQuery}
                  onChange={(e) => setPartnerSearchQuery(e.target.value)}
                  placeholder="Cari nama usaha mitra, kode mitra (MIT-...), pemilik, email, atau kabupaten..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs sm:text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                />
                {partnerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setPartnerSearchQuery("")}
                    aria-label="Hapus pencarian mitra"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#575e5b] hover:text-[#1a3a34]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-semibold text-[#575e5b] shrink-0">
                Menampilkan {filteredPartners.length} dari {partners.length} mitra
              </span>
            </div>

            {/* Partner Verification List */}
            <div className="space-y-3">
              {filteredPartners.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#faf8f5] border border-dashed border-[#e8e2d9] text-center">
                  <p className="text-sm font-semibold text-[#1a3a34] mb-1">
                    {partners.length === 0
                      ? "Belum Ada Mitra Terdaftar"
                      : partnerSearchQuery
                      ? `Tidak ditemukan mitra untuk "${partnerSearchQuery}"`
                      : "Tidak Ada Mitra dengan Status Menunggu"}
                  </p>
                  <p className="text-xs text-[#575e5b]">
                    {partners.length === 0
                      ? "Semua data mitra bersih di database dan tampilan publik hingga ada pendaftaran baru."
                      : partnerSearchQuery
                      ? "Coba kata kunci lain atau reset pencarian mitra."
                      : "Pilih filter Semua untuk melihat daftar mitra yang sudah terverifikasi."}
                  </p>
                </div>
              ) : filteredPartners.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border border-[#e8e2d9] hover:border-[#c29d59] bg-[#faf8f5] flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition-all"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-[#1a3a34]">
                        {item.id}
                      </span>
                      <span
                        className={`text-[9.5px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.status === "Disetujui"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "Menunggu Verifikasi"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="text-[11px] text-[#575e5b]">NIB: {item.nib}</span>
                    </div>
                    <h4 className="font-newsreader text-base sm:text-lg font-semibold text-[#1a3a34]">
                      {item.businessName}
                    </h4>
                    <p className="text-[11.5px] sm:text-[12px] text-[#575e5b]">
                      Pemilik: <strong>{item.owner}</strong> •{" "}
                      {String(item.regency || "").toLowerCase().startsWith("kab")
                        ? item.regency
                        : `Kab. ${item.regency}`}{" "}
                      • {item.category}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status === "Menunggu Verifikasi" ? (
                      <>
                        <button
                          onClick={() => handleApprovePartner(item.id)}
                          className="px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 shadow-sm transition-colors active:scale-95"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Setujui</span>
                        </button>
                        <button
                          onClick={() => handleRejectPartner(item.id)}
                          className="px-3 py-1.5 rounded-full border border-red-300 hover:bg-red-50 text-red-700 text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                        >
                          Revisi
                        </button>
                      </>
                    ) : (
                      <span className="text-emerald-700 text-xs font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Terverifikasi
                      </span>
                    )}
                    <button
                      onClick={() => handleDeletePartner(item)}
                      className="px-3 py-1.5 rounded-full border border-red-300 hover:bg-red-50 text-red-600 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors active:scale-95"
                      title="Hapus permanen mitra dan listing miliknya"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pengajuan Tarik Dana Mitra */}
          <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[#e8e2d9] mb-4">
              <div>
                <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block mb-0.5">
                  Pencairan Escrow Mitra
                </span>
                <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                  Persetujuan Pengajuan Tarik Dana ({withdrawals.length})
                </h3>
              </div>
              <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full self-start sm:self-auto">
                Menunggu Transfer: {withdrawals.filter((w) => w.status.toLowerCase().includes("menunggu")).length}
              </span>
            </div>

            {withdrawals.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#faf8f5] border border-dashed border-[#e8e2d9] text-center text-xs text-[#575e5b]">
                Belum ada pengajuan penarikan dana dari mitra.
              </div>
            ) : (
              <div className="space-y-3">
                {withdrawals.map((w) => {
                  const isPending = w.status.toLowerCase().includes("menunggu");
                  const isDone = w.status.toLowerCase().includes("transfer");
                  return (
                    <div
                      key={w.id}
                      className="p-4 rounded-2xl border border-[#e8e2d9] bg-[#faf8f5] flex flex-col md:flex-row md:items-center justify-between gap-3.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold text-[#1a3a34]">
                            {w.id}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                              isDone
                                ? "bg-emerald-100 text-emerald-800"
                                : isPending
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {w.status}
                          </span>
                          <span className="text-[11px] text-[#575e5b]">
                            {w.createdAt.split("T")[0]}
                          </span>
                        </div>
                        <h4 className="font-newsreader text-base sm:text-lg font-semibold text-[#1a3a34]">
                          {w.mitraName} ({w.mitraCode})
                        </h4>
                        <p className="text-[12px] text-[#575e5b]">
                          Nominal: <strong className="text-[#1a3a34]">Rp {w.amount.toLocaleString("id-ID")}</strong> •{" "}
                          {w.bank} - {w.accountNumber} (a.n. {w.accountHolder})
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isPending ? (
                          <>
                            <button
                              onClick={() => handleUpdateWithdrawalStatus(w, "Sudah Ditransfer")}
                              className="px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 shadow-sm transition-colors active:scale-95"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Tandai Sudah Ditransfer</span>
                            </button>
                            <button
                              onClick={() => handleUpdateWithdrawalStatus(w, "Ditolak")}
                              className="px-3 py-1.5 rounded-full border border-red-300 hover:bg-red-50 text-red-700 text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                            >
                              Tolak
                            </button>
                          </>
                        ) : (
                          <span className={`text-xs font-semibold ${isDone ? "text-emerald-700" : "text-red-700"}`}>
                            {w.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pengajuan Pencairan Komisi Referral Wisatawan */}
          <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[#e8e2d9] mb-4">
              <div>
                <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block mb-0.5">
                  Program Duta Kaldera Wisatawan
                </span>
                <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                  Persetujuan Pencairan Komisi Referral ({referralWithdrawals.length})
                </h3>
              </div>
              <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full self-start sm:self-auto">
                Menunggu Transfer:{" "}
                {
                  referralWithdrawals.filter(
                    (r) =>
                      !r.status.toLowerCase().includes("transfer") &&
                      !r.status.toLowerCase().includes("tolak")
                  ).length
                }
              </span>
            </div>

            {referralWithdrawals.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#faf8f5] border border-dashed border-[#e8e2d9] text-center text-xs text-[#575e5b]">
                Belum ada pengajuan pencairan komisi referral dari wisatawan.
              </div>
            ) : (
              <div className="space-y-3">
                {referralWithdrawals.map((rw) => {
                  const isDone = rw.status.toLowerCase().includes("transfer");
                  const isRejected = rw.status.toLowerCase().includes("tolak");
                  const isPending = !isDone && !isRejected;
                  return (
                    <div
                      key={rw.id}
                      className="p-4 rounded-2xl border border-[#e8e2d9] bg-[#faf8f5] flex flex-col md:flex-row md:items-center justify-between gap-3.5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold text-[#1a3a34]">
                            {rw.id}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                              isDone
                                ? "bg-emerald-100 text-emerald-800"
                                : isPending
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {rw.status}
                          </span>
                          <span className="text-[11px] text-[#575e5b]">
                            {rw.createdAt.split("T")[0]}
                          </span>
                        </div>
                        <h4 className="font-newsreader text-base sm:text-lg font-semibold text-[#1a3a34]">
                          {rw.accountName && rw.accountName !== "-"
                            ? rw.accountName
                            : `Wisatawan (${rw.userKey})`}
                        </h4>
                        <p className="text-[12px] text-[#575e5b]">
                          Nominal:{" "}
                          <strong className="text-[#1a3a34]">
                            Rp {rw.amount.toLocaleString("id-ID")}
                          </strong>{" "}
                          • {rw.method} ({rw.accountNumber})
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isPending ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateReferralWithdrawalStatus(rw, "Sudah Ditransfer")
                              }
                              className="px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 shadow-sm transition-colors active:scale-95"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Tandai Sudah Ditransfer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateReferralWithdrawalStatus(rw, "Ditolak")
                              }
                              className="px-3 py-1.5 rounded-full border border-red-300 hover:bg-red-50 text-red-700 text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                            >
                              Tolak
                            </button>
                          </>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              isDone ? "text-emerald-700" : "text-red-700"
                            }`}
                          >
                            {rw.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </div>
        )}

        {/* TAB 3: AUDIT TRANSAKSI */}
        {activeTab === "transaksi" && (
          <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#e8e2d9] mb-4">
              <div>
                <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block mb-0.5">
                  Audit Arus Kas &amp; Bukti QRIS
                </span>
                <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                  Verifikasi Pembayaran &amp; Log Penjualan Real-Time
                </h3>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={fetchTransactionsData}
                  disabled={isLoadingTransactions}
                  className="p-2 rounded-full border border-[#e8e2d9] hover:bg-[#faf8f5] text-[#1a3a34] transition-colors"
                  title="Muat Ulang Transaksi dari Supabase"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingTransactions ? "animate-spin" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleExportTransactionsExcel}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#c29d59]" />
                  <span>Unduh Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTransactionsCsv}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#e8e2d9] hover:border-[#c29d59] bg-white text-[#1a3a34] text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                >
                  <Download className="w-3.5 h-3.5 text-[#575e5b]" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Rekap & Filter Channel Akuisisi */}
            <div className="mb-4 pb-4 border-b border-[#e8e2d9]">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#575e5b] block mb-2">
                Rekap &amp; Filter Asal Channel Promosi:
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setChannelFilter("all")}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
                    channelFilter === "all"
                      ? "bg-[#1a3a34] text-white border-[#1a3a34] shadow-sm"
                      : "bg-[#faf8f5] text-[#1a3a34] border-[#e8e2d9] hover:border-[#c29d59]"
                  }`}
                >
                  Semua Channel ({recentTransactions.length})
                </button>
                {channelSummary.map((item) => (
                  <button
                    key={item.channel}
                    type="button"
                    onClick={() => setChannelFilter(item.channel)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                      channelFilter === item.channel
                        ? "bg-[#1a3a34] text-white border-[#1a3a34] shadow-sm"
                        : "bg-[#faf8f5] text-[#1a3a34] border-[#e8e2d9] hover:border-[#c29d59]"
                    }`}
                  >
                    <span>{item.channel}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        channelFilter === item.channel
                          ? "bg-[#c29d59] text-[#1a3a34]"
                          : "bg-white text-[#b8653a] border border-[#e8e2d9]"
                      }`}
                    >
                      {item.count}
                    </span>
                    {item.revenue > 0 && (
                      <span
                        className={`text-[10px] ${
                          channelFilter === item.channel ? "text-emerald-300" : "text-emerald-700"
                        }`}
                      >
                        • Rp {item.revenue.toLocaleString("id-ID")}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Transactions Bar */}
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-grow">
                <Search className="w-4 h-4 text-[#575e5b] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={txSearchQuery}
                  onChange={(e) => setTxSearchQuery(e.target.value)}
                  placeholder="Cari kode transaksi/booking, nama pelanggan, kode pelanggan, atau nama layanan..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#faf8f5] border border-[#e8e2d9] text-xs sm:text-[13px] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                />
                {txSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setTxSearchQuery("")}
                    aria-label="Hapus pencarian transaksi"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#575e5b] hover:text-[#1a3a34]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-semibold text-[#575e5b] shrink-0">
                Menampilkan {filteredTransactions.length} dari {recentTransactions.length} transaksi
              </span>
            </div>

            {/* Table with responsive horizontal scroll or empty state */}
            {filteredTransactions.length === 0 ? (
              <div className="p-8 text-center bg-[#faf8f5] rounded-2xl border border-dashed border-[#e8e2d9] space-y-2">
                <Database className="w-8 h-8 text-[#c29d59] mx-auto opacity-70" />
                <h4 className="font-semibold text-sm text-[#1a3a34]">
                  {recentTransactions.length === 0
                    ? "Belum Ada Transaksi Tercatat"
                    : `Belum Ada Transaksi dari Channel "${channelFilter}"`}
                </h4>
                <p className="text-xs text-[#575e5b] max-w-sm mx-auto">
                  {recentTransactions.length === 0
                    ? "QRIS resmi SINDAR TOBA (NMID: ID1026553447081) aktif. Setiap pesanan dan foto bukti bayar pelanggan akan langsung muncul di tabel ini untuk diverifikasi."
                    : "Klik 'Semua Channel' di atas untuk melihat seluruh transaksi yang masuk."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto no-scrollbar w-full">
                <table className="w-full text-left text-[12px] min-w-[780px]">
                  <thead>
                    <tr className="border-b border-[#e8e2d9] text-[#575e5b] uppercase text-[10px] tracking-wider">
                      <th className="pb-2.5">Tanggal &amp; ID</th>
                      <th className="pb-2.5">Pelanggan</th>
                      <th className="pb-2.5">Produk / Layanan</th>
                      <th className="pb-2.5">Nominal</th>
                      <th className="pb-2.5">Channel &amp; Bukti Bayar</th>
                      <th className="pb-2.5 text-right">Status &amp; Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8e2d9]/60">
                    {filteredTransactions.map((tx) => {
                      const isPending = tx.escrowStatus?.toLowerCase().includes("menunggu");
                      const isRejected = tx.escrowStatus?.toLowerCase().includes("ditolak");
                      return (
                        <tr key={tx.trxId} className="hover:bg-[#faf8f5]">
                          <td className="py-3 pr-2">
                            <span className="font-mono font-bold text-[#1a3a34] block">
                              {tx.trxId}
                            </span>
                            <span className="text-[10.5px] text-[#575e5b]">
                              {tx.dateFormatted || "Hari ini"} • {tx.time}
                            </span>
                          </td>
                          <td className="py-3 pr-2">
                            <span className="font-semibold text-[#1a3a34] block">
                              {tx.traveler}
                            </span>
                            <span className="text-[10.5px] text-[#575e5b] font-mono">
                              {tx.customerCode || "-"}
                              {tx.customerPhone && tx.customerPhone !== "-"
                                ? ` • ${tx.customerPhone}`
                                : ""}
                            </span>
                          </td>
                          <td className="py-3 pr-2 text-[#2c3531] max-w-[190px]">
                            <span className="line-clamp-2">{tx.item}</span>
                          </td>
                          <td className="py-3 pr-2 font-bold text-[#1a3a34] whitespace-nowrap">
                            {tx.amount}
                          </td>
                          <td className="py-3 pr-2">
                            <div className="space-y-1">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-stone-100 border border-[#e8e2d9] text-[10px] font-semibold text-[#1a3a34]">
                                {tx.acquisitionChannel || "Website Langsung"}
                              </span>
                              {tx.referenceNote && tx.referenceNote !== "-" && (
                                <span className="block text-[10.5px] text-[#575e5b] truncate max-w-[180px]">
                                  Ref: {tx.referenceNote}
                                </span>
                              )}
                              {tx.proofDataUrl && (
                                <button
                                  type="button"
                                  onClick={() => setViewingProofTx(tx)}
                                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#b8653a] hover:underline"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Lihat Foto Bukti</span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex flex-wrap items-center gap-1.5 justify-end">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                                  isPending
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : isRejected
                                    ? "bg-red-50 text-red-700 border border-red-200"
                                    : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                }`}
                              >
                                {tx.escrowStatus}
                              </span>
                              <button
                                type="button"
                                onClick={() => handlePrintAdminReceipt(tx)}
                                className="px-2 py-1 rounded-full border border-[#e8e2d9] hover:bg-stone-100 text-[#1a3a34] text-[9.5px] font-semibold inline-flex items-center gap-1 transition-colors"
                                title="Cetak / Simpan Kuitansi Digital"
                              >
                                <Receipt className="w-3 h-3 text-[#c29d59]" />
                                <span>Kuitansi</span>
                              </button>
                              {isPending && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyPayment(tx.trxId)}
                                    className="px-2.5 py-1 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[9.5px] font-bold uppercase tracking-wider transition-colors"
                                  >
                                    Verifikasi Lunas
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRejectPayment(tx.trxId)}
                                    className="px-2 py-1 rounded-full border border-red-300 hover:bg-red-50 text-red-700 text-[9.5px] font-bold uppercase tracking-wider transition-colors"
                                  >
                                    Tolak
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: REKAP KEUANGAN, GRAFIK TREN MINGGUAN & ANALISIS FEEDBACK */}
        {activeTab === "laporan" && (
          <div className="space-y-6">
            {/* 1. Grafik Tren Transaksi Mingguan (Line Chart) */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#e8e2d9]">
                <div>
                  <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block">
                    Grafik Pertumbuhan Mingguan
                  </span>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Tren Jumlah Transaksi &amp; Omzet Per Minggu
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#575e5b] bg-[#faf8f5] px-3 py-1 rounded-full border border-[#e8e2d9]">
                  5 Minggu Terakhir (Data Real-Time)
                </span>
              </div>

              {/* SVG Responsive Line Chart */}
              <div className="w-full overflow-x-auto">
                <div className="min-w-[500px] bg-[#faf8f5] border border-[#e8e2d9] rounded-2xl p-4 sm:p-5">
                  {(() => {
                    const width = 620;
                    const height = 190;
                    const padX = 48;
                    const padY = 26;
                    const innerW = width - padX * 2;
                    const innerH = height - padY * 2;
                    const points = weeklyBuckets.map((w, i) => {
                      const x =
                        padX +
                        (weeklyBuckets.length > 1
                          ? (i / (weeklyBuckets.length - 1)) * innerW
                          : innerW / 2);
                      const y =
                        padY + innerH - (w.count / maxWeeklyCount) * innerH;
                      return { ...w, x, y };
                    });
                    const polylinePoints = points
                      .map((p) => `${p.x},${p.y}`)
                      .join(" ");

                    return (
                      <svg
                        viewBox={`0 0 ${width} ${height + 24}`}
                        className="w-full h-52 overflow-visible"
                      >
                        {/* Horizontal grid lines */}
                        {[0, 0.5, 1].map((ratio, idx) => {
                          const y = padY + innerH - ratio * innerH;
                          const labelVal = Math.round(maxWeeklyCount * ratio);
                          return (
                            <g key={idx}>
                              <line
                                x1={padX}
                                y1={y}
                                x2={width - padX}
                                y2={y}
                                stroke="#e8e2d9"
                                strokeDasharray="4 4"
                              />
                              <text
                                x={padX - 10}
                                y={y + 4}
                                textAnchor="end"
                                fontSize="10"
                                fill="#575e5b"
                              >
                                {labelVal}
                              </text>
                            </g>
                          );
                        })}

                        {/* Connecting Line */}
                        <polyline
                          fill="none"
                          stroke="#1a3a34"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polylinePoints}
                        />

                        {/* Data Points & Labels */}
                        {points.map((p, idx) => (
                          <g key={idx}>
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r="6"
                              fill="#c29d59"
                              stroke="#1a3a34"
                              strokeWidth="2.5"
                            />
                            <text
                              x={p.x}
                              y={p.y - 12}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="700"
                              fill="#1a3a34"
                            >
                              {p.count} trx
                            </text>
                            <text
                              x={p.x}
                              y={height + 12}
                              textAnchor="middle"
                              fontSize="10.5"
                              fontWeight="600"
                              fill="#575e5b"
                            >
                              {p.label}
                            </text>
                          </g>
                        ))}
                      </svg>
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {weeklyBuckets.map((w) => (
                  <div
                    key={w.key}
                    className="p-3 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] text-center"
                  >
                    <span className="text-[10.5px] font-bold text-[#575e5b] block">
                      {w.label}
                    </span>
                    <span className="font-cinzel text-sm font-bold text-[#1a3a34] block mt-0.5">
                      {w.count} Transaksi
                    </span>
                    <span className="text-[10.5px] font-semibold text-emerald-700">
                      Rp {w.revenue.toLocaleString("id-ID")}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Rekap Keuangan & Pencatatan Biaya Operasional */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e8e2d9]">
                <div>
                  <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block">
                    Pembukuan &amp; Margin Usaha
                  </span>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Rekap Keuangan &amp; Biaya Operasional
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={handleExportFinanceExcel}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#c29d59]" />
                    <span>Unduh Laporan Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFinanceCsv}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#e8e2d9] hover:border-[#c29d59] bg-white text-[#1a3a34] text-[11px] font-semibold uppercase tracking-wider transition-colors active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5 text-[#575e5b]" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* Financial Summary Pills */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-800 block">
                    Pendapatan Kotor (Lunas)
                  </span>
                  <span className="font-cinzel text-xl font-bold text-[#1a3a34] block mt-1">
                    Rp {totalGrossRevenue.toLocaleString("id-ID")}
                  </span>
                  <span className="text-[11px] text-emerald-700">
                    Dari {paidTransactions.length} transaksi terverifikasi
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9]">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#575e5b] block">
                    Total Biaya &amp; Pencairan Mitra
                  </span>
                  <span className="font-cinzel text-xl font-bold text-[#b8653a] block mt-1">
                    Rp {totalExpenses.toLocaleString("id-ID")}
                  </span>
                  <span className="text-[11px] text-[#575e5b]">
                    {expenses.length} item pengeluaran tercatat
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[#1a3a34] text-white">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#c29d59] block">
                    Laba Bersih &amp; Margin
                  </span>
                  <span className="font-cinzel text-xl font-bold block mt-1">
                    Rp {netProfit.toLocaleString("id-ID")}
                  </span>
                  <span className="text-[11px] text-emerald-300">
                    Margin Aktual: {grossMarginPct}%
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-800 block">
                    Total Diskon Promo Diberikan
                  </span>
                  <span className="font-cinzel text-xl font-bold text-[#1a3a34] block mt-1">
                    Rp {totalDiscounts.toLocaleString("id-ID")}
                  </span>
                  <span className="text-[11px] text-amber-800">
                    Insentif TOBA10 / WELCOME5K / REPEAT15
                  </span>
                </div>
              </div>

              {/* Add Expense Form */}
              <form
                onSubmit={handleAddExpense}
                className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] space-y-3"
              >
                <span className="text-xs font-bold text-[#1a3a34] flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-[#c29d59]" />
                  <span>Catat Pengeluaran Operasional / Pencairan ke Mitra</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl bg-white border border-[#e8e2d9] text-[#1a3a34]"
                  />
                  <select
                    value={expCategory}
                    onChange={(e) =>
                      setExpCategory(e.target.value as ExpenseCategory)
                    }
                    className="px-3 py-2 rounded-xl bg-white border border-[#e8e2d9] text-[#1a3a34]"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Keterangan (mis. Setor ke Pokdarwis)"
                    value={expDesc}
                    onChange={(e) => setExpDesc(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl bg-white border border-[#e8e2d9] text-[#1a3a34]"
                  />
                  <input
                    type="text"
                    placeholder="Nominal Rp (mis. 90000)"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl bg-white border border-[#e8e2d9] text-[#1a3a34]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="No. Bukti / Ref"
                      value={expProofRef}
                      onChange={(e) => setExpProofRef(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#e8e2d9] text-[#1a3a34]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold uppercase tracking-wider shrink-0"
                    >
                      + Catat
                    </button>
                  </div>
                </div>
              </form>

              {/* Expense List */}
              {expenses.length > 0 && (
                <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-left text-xs min-w-[560px]">
                    <thead>
                      <tr className="border-b border-[#e8e2d9] text-[#575e5b] uppercase text-[10px] tracking-wider">
                        <th className="pb-2">Tanggal</th>
                        <th className="pb-2">Kategori</th>
                        <th className="pb-2">Keterangan</th>
                        <th className="pb-2">No. Bukti</th>
                        <th className="pb-2 text-right">Nominal</th>
                        <th className="pb-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8e2d9]/60">
                      {expenses.map((exp) => (
                        <tr key={exp.id} className="hover:bg-[#faf8f5]">
                          <td className="py-2.5 font-mono">{exp.date}</td>
                          <td className="py-2.5">
                            <span className="px-2 py-0.5 rounded-full bg-stone-100 border border-[#e8e2d9] text-[10px] font-semibold">
                              {exp.category}
                            </span>
                          </td>
                          <td className="py-2.5 font-medium text-[#1a3a34]">
                            {exp.description}
                          </td>
                          <td className="py-2.5 text-[#575e5b] font-mono">
                            {exp.proofRef || "-"}
                          </td>
                          <td className="py-2.5 text-right font-bold text-[#b8653a]">
                            Rp {exp.amount.toLocaleString("id-ID")}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="p-1 rounded-lg hover:bg-red-50 text-red-600"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 3. Analisis Feedback & Frekuensi Keluhan Pelanggan */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e8e2d9]">
                <div>
                  <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block">
                    Evaluasi Kepuasan &amp; Iterasi Produk
                  </span>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Rekap Feedback &amp; Frekuensi Tema Pelanggan ({feedbacks.length})
                  </h3>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={fetchFeedbacksData}
                    disabled={isLoadingFeedbacks}
                    className="p-2 rounded-full border border-[#e8e2d9] hover:bg-[#faf8f5] text-[#1a3a34]"
                    title="Refresh Feedback"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isLoadingFeedbacks ? "animate-spin" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFeedbacksCsv}
                    disabled={feedbacks.length === 0}
                    title={
                      feedbacks.length === 0
                        ? "Belum ada data feedback untuk diunduh"
                        : "Unduh rekap feedback pelanggan (CSV)"
                    }
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#e8e2d9] hover:bg-[#faf8f5] text-[11px] font-semibold uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Download className="w-3.5 h-3.5 text-[#c29d59]" />
                    <span>Unduh Feedback (CSV)</span>
                  </button>
                </div>
              </div>

              {/* Rating & Category Frequency Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] flex flex-col justify-center space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#575e5b] uppercase">
                      Rata-rata Kepuasan
                    </span>
                    <Star className="w-4 h-4 fill-[#c29d59] text-[#c29d59]" />
                  </div>
                  <div className="font-cinzel text-3xl font-bold text-[#1a3a34]">
                    {avgFeedbackRating > 0 ? `${avgFeedbackRating} / 5.0` : "-"}
                  </div>
                  <div className="text-xs text-[#575e5b]">
                    Tingkat Rekomendasi:{" "}
                    <strong className="text-emerald-700">
                      {feedbacks.length > 0 ? `${recommendRatePct}% Ya` : "-"}
                    </strong>
                  </div>
                </div>

                <div className="lg:col-span-2 p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] space-y-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#575e5b] block">
                    Frekuensi Masukan per Tema (Top 3 Prioritas Iterasi):
                  </span>
                  <div className="space-y-2">
                    {feedbackCategoryCounts.map((item, idx) => {
                      const pct =
                        feedbacks.length > 0
                          ? Math.round((item.count / feedbacks.length) * 100)
                          : 0;
                      return (
                        <div key={item.category} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#1a3a34] flex items-center gap-1.5">
                              <span>{item.category}</span>
                              {idx < 3 && item.count > 0 && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-[#b8653a] text-[9.5px] font-bold">
                                  Top #{idx + 1}
                                </span>
                              )}
                            </span>
                            <span className="text-[#575e5b] font-mono text-[11px]">
                              {item.count} respon ({pct}%)
                              {item.avgRating > 0 ? ` • ★ ${item.avgRating}` : ""}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-white border border-[#e8e2d9] overflow-hidden">
                            <div
                              className="h-full bg-[#1a3a34] rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Feedback Transcripts List */}
              {feedbacks.length === 0 ? (
                <div className="p-6 text-center bg-[#faf8f5] rounded-2xl border border-dashed border-[#e8e2d9] text-xs text-[#575e5b]">
                  Belum ada feedback pelanggan yang masuk. Pelanggan dapat mengisi feedback langsung setelah upload bukti bayar atau melalui Dashboard Wisatawan.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {feedbacks.map((fb) => (
                    <div
                      key={fb.id}
                      className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#1a3a34] block">
                            {fb.customerName}{" "}
                            <span className="font-mono text-[#b8653a] text-[10.5px]">
                              ({fb.customerCode})
                            </span>
                          </span>
                          <span className="text-[10.5px] text-[#575e5b]">
                            {fb.product} • {fb.bookingCode}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#c29d59]/50 font-bold text-[#1a3a34] shrink-0">
                          ★ {fb.rating}/5
                        </span>
                      </div>
                      <p className="text-[#2c3531] leading-relaxed italic">
                        &ldquo;{fb.comment}&rdquo;
                      </p>
                      <div className="flex items-center justify-between text-[10.5px] pt-1 border-t border-[#e8e2d9]">
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#e8e2d9] font-semibold text-[#1a3a34]">
                          {fb.category}
                        </span>
                        <span
                          className={
                            fb.wouldRecommend
                              ? "text-emerald-700 font-semibold"
                              : "text-red-600 font-semibold"
                          }
                        >
                          {fb.wouldRecommend
                            ? "✓ Merekomendasikan"
                            : "Belum Merekomendasikan"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Log Aktivitas Staf Admin (Multi-Staff Audit Trail) */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#e8e2d9]">
                <div>
                  <span className="font-cinzel text-[10.5px] font-bold text-[#b8653a] uppercase tracking-wider block">
                    Jejak Audit Operasional
                  </span>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Log Aktivitas Staf Admin ({adminActivities.length})
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#1a3a34] bg-[#faf8f5] px-3 py-1 rounded-full border border-[#e8e2d9] self-start sm:self-auto">
                  Staf Aktif: {staffName}
                </span>
              </div>

              {adminActivities.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#faf8f5] border border-dashed border-[#e8e2d9] text-center text-xs text-[#575e5b]">
                  Belum ada log aktivitas tercatat pada sesi ini. Setiap persetujuan mitra, verifikasi pembayaran, perubahan katalog, atau pencairan dana akan otomatis terekam beserta nama petugas.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[540px]">
                    <thead>
                      <tr className="border-b border-[#e8e2d9] text-[10px] uppercase tracking-wider text-[#575e5b]">
                        <th className="pb-2">Waktu</th>
                        <th className="pb-2">Nama Staf</th>
                        <th className="pb-2">Tindakan</th>
                        <th className="pb-2">Objek / Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8e2d9]/60">
                      {adminActivities.slice(0, 20).map((act) => (
                        <tr key={act.id} className="hover:bg-[#faf8f5]">
                          <td className="py-2 font-mono text-[11px] text-[#575e5b]">
                            {new Date(act.createdAt).toLocaleString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-2 font-semibold text-[#1a3a34]">
                            {act.staffName}
                          </td>
                          <td className="py-2">
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10.5px] font-semibold">
                              {act.action}
                            </span>
                          </td>
                          <td className="py-2 text-[#575e5b]">{act.target}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: LIHAT FOTO BUKTI PEMBAYARAN QRIS */}
        {viewingProofTx && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-[#c29d59]/40 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#e8e2d9]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#b8653a] block">
                    Pemeriksaan Bukti Transfer QRIS
                  </span>
                  <h3 className="font-newsreader text-xl font-bold text-[#1a3a34]">
                    {viewingProofTx.trxId}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingProofTx(null)}
                  className="p-1 rounded-full hover:bg-stone-100 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#575e5b]">Pemesan:</span>
                  <span className="font-semibold text-[#1a3a34]">
                    {viewingProofTx.traveler} ({viewingProofTx.customerCode})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#575e5b]">Tagihan Kode Unik:</span>
                  <span className="font-bold text-emerald-800">{viewingProofTx.amount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#575e5b]">Ref Pengirim:</span>
                  <span className="font-semibold text-[#1a3a34]">
                    {viewingProofTx.referenceNote || "-"}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[#e8e2d9] bg-stone-100 flex items-center justify-center">
                <img
                  src={viewingProofTx.proofDataUrl}
                  alt={`Bukti Bayar ${viewingProofTx.trxId}`}
                  className="w-full max-h-[420px] object-contain"
                />
              </div>

              {viewingProofTx.escrowStatus?.toLowerCase().includes("menunggu") ? (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleVerifyPayment(viewingProofTx.trxId)}
                    className="flex-1 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Setujui &amp; Aktifkan Tiket</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectPayment(viewingProofTx.trxId)}
                    className="px-4 py-2.5 rounded-full border border-red-300 hover:bg-red-50 text-red-700 text-xs font-bold uppercase tracking-wider"
                  >
                    Tolak
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewingProofTx(null)}
                  className="w-full py-2.5 rounded-full bg-[#1a3a34] text-white text-xs font-bold uppercase tracking-wider"
                >
                  Tutup Pratinjau
                </button>
              )}
            </div>
          </div>
        )}

        {/* MODAL: TAMBAH DESTINASI BARU */}
        {isAddDestModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#c29d59]/40 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-[#e8e2d9]">
                <div>
                  <h3 className="font-newsreader text-xl font-bold text-[#1a3a34]">
                    Tambah Destinasi &amp; Katalog Mitra Baru
                  </h3>
                  <p className="text-xs text-[#575e5b]">
                    Data beserta pilihan produk/menu/armada/tiket akan langsung tersimpan di Supabase PostgreSQL
                  </p>
                </div>
                <button
                  onClick={() => setIsAddDestModalOpen(false)}
                  className="p-1 rounded-full hover:bg-stone-100 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddDestination} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-[#1a3a34]">Judul Destinasi / Layanan *</label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Contoh: Menara Pandang Tele Samosir"
                    className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Kategori *</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="Geosite Alam">Geosite Alam (Tempat Wisata)</option>
                      <option value="Warisan Budaya">Warisan Budaya (Tempat Wisata)</option>
                      <option value="Homestay & Villa">Homestay &amp; Villa</option>
                      <option value="UMKM & Kriya">UMKM &amp; Kriya</option>
                      <option value="Kuliner Khas">Kuliner Khas / Restoran</option>
                      <option value="Rental Mobil & Transportasi">Rental Mobil &amp; Transportasi</option>
                      <option value="Aktivitas & Transportasi">Aktivitas, Rental Motor &amp; Kapal</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Kabupaten *</label>
                    <select
                      value={newRegency}
                      onChange={(e) => setNewRegency(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="Samosir">Samosir</option>
                      <option value="Toba (Balige)">Toba (Balige)</option>
                      <option value="Humbang Hasundutan">Humbang Hasundutan</option>
                      <option value="Simalungun">Simalungun</option>
                      <option value="Karo">Karo</option>
                      <option value="Dairi">Dairi</option>
                      <option value="Tapanuli Utara">Tapanuli Utara</option>
                      <option value="Pakpak Bharat">Pakpak Bharat</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Tarif (Rp)</label>
                    <input
                      type="text"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="15000"
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Satuan</label>
                    <input
                      type="text"
                      value={newPriceUnit}
                      onChange={(e) => setNewPriceUnit(e.target.value)}
                      placeholder="orang / tiket / malam"
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-[#1a3a34]">Lokasi / Sub-wilayah</label>
                  <input
                    type="text"
                    value={newSubregion}
                    onChange={(e) => setNewSubregion(e.target.value)}
                    placeholder="Contoh: Harian Boho, Samosir"
                    className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Mode Publikasi *</label>
                    <select
                      value={newBookingMode}
                      onChange={(e) => setNewBookingMode(e.target.value as BookingMode)}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="mitra_qr">Checkout &amp; QRIS Resmi SINDAR TOBA</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Label Halal / Non-Halal</label>
                    <select
                      value={newHalalStatus}
                      onChange={(e) => setNewHalalStatus(e.target.value as HalalStatus)}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="unspecified">Tidak perlu / Umum</option>
                      <option value="halal">Halal</option>
                      <option value="non_halal">Non-Halal</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">No. WhatsApp Pengelola</label>
                    <input
                      type="text"
                      value={newWhatsapp}
                      onChange={(e) => setNewWhatsapp(e.target.value)}
                      placeholder="62812..."
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Tautkan Akun Mitra</label>
                    <select
                      value={newMitraCode}
                      onChange={(e) => setNewMitraCode(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="">Tidak tertaut (Kurasi Admin)</option>
                      {partners.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.businessName} ({p.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <PhotoUploadField
                  folder="destinations"
                  label="Foto Utama Destinasi / Bisnis"
                  value={newImage}
                  onChange={setNewImage}
                />

                <div>
                  <label className="font-semibold block mb-1 text-[#1a3a34]">Deskripsi Singkat</label>
                  <textarea
                    rows={3}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Tuliskan daya tarik dan sejarah singkat destinasi ini..."
                    className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <CatalogItemsEditor
                  category={newCategory}
                  title={newTitle}
                  items={newCatalogItems}
                  onChange={setNewCatalogItems}
                />

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e8e2d9]">
                  <button
                    type="button"
                    onClick={() => setIsAddDestModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 text-[#c29d59]" />
                    <span>Simpan ke Database</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: EDIT DESTINASI */}
        {editingDest && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#c29d59]/40 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-[#e8e2d9]">
                <div>
                  <h3 className="font-newsreader text-xl font-bold text-[#1a3a34]">
                    Edit Data &amp; Katalog Destinasi
                  </h3>
                  <p className="text-xs text-[#575e5b]">
                    ID: <code className="font-mono text-[#b8653a]">{editingDest.id}</code>
                  </p>
                </div>
                <button
                  onClick={() => setEditingDest(null)}
                  className="p-1 rounded-full hover:bg-stone-100 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateDestination} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-[#1a3a34]">Judul Destinasi *</label>
                  <input
                    type="text"
                    required
                    value={editingDest.title}
                    onChange={(e) => setEditingDest({ ...editingDest, title: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Kategori</label>
                    <select
                      value={editingDest.category}
                      onChange={(e) => setEditingDest({ ...editingDest, category: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="Geosite Alam">Geosite Alam</option>
                      <option value="Warisan Budaya">Warisan Budaya</option>
                      <option value="Homestay & Villa">Homestay &amp; Villa</option>
                      <option value="UMKM & Kriya">UMKM &amp; Kriya</option>
                      <option value="Kuliner Khas">Kuliner Khas</option>
                      <option value="Rental Mobil & Transportasi">Rental Mobil &amp; Transportasi</option>
                      <option value="Aktivitas & Transportasi">Aktivitas &amp; Transportasi</option>
                      {![
                        "Geosite Alam",
                        "Warisan Budaya",
                        "Homestay & Villa",
                        "UMKM & Kriya",
                        "Kuliner Khas",
                        "Rental Mobil & Transportasi",
                        "Aktivitas & Transportasi",
                      ].includes(editingDest.category) && (
                        <option value={editingDest.category}>{editingDest.category}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Kabupaten</label>
                    <input
                      type="text"
                      value={editingDest.regency}
                      onChange={(e) => setEditingDest({ ...editingDest, regency: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Tarif (Rp)</label>
                    <input
                      type="text"
                      value={editingDest.price || ""}
                      onChange={(e) => setEditingDest({ ...editingDest, price: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Satuan</label>
                    <input
                      type="text"
                      value={editingDest.price_unit || "orang"}
                      onChange={(e) => setEditingDest({ ...editingDest, price_unit: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Mode Publikasi</label>
                    <select
                      value={editingDest._bookingMode || "mitra_qr"}
                      onChange={(e) =>
                        setEditingDest({ ...editingDest, _bookingMode: e.target.value as BookingMode })
                      }
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="mitra_qr">Checkout &amp; QRIS Resmi SINDAR TOBA</option>
                      <option value="umkm_wa">Checkout Web + Konfirmasi WhatsApp UMKM</option>
                      <option value="info_only">Informasi Publik / Kunjungan Langsung</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Label Halal / Non-Halal</label>
                    <select
                      value={editingDest._halalStatus || "unspecified"}
                      onChange={(e) =>
                        setEditingDest({ ...editingDest, _halalStatus: e.target.value as HalalStatus })
                      }
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="unspecified">Tidak perlu / Umum</option>
                      <option value="halal">Halal</option>
                      <option value="non_halal">Non-Halal</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">No. WhatsApp Pengelola</label>
                    <input
                      type="text"
                      value={editingDest._whatsapp || ""}
                      onChange={(e) => setEditingDest({ ...editingDest, _whatsapp: e.target.value })}
                      placeholder="62812..."
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[#1a3a34]">Tautkan Akun Mitra</label>
                    <select
                      value={editingDest._mitraCode || ""}
                      onChange={(e) => setEditingDest({ ...editingDest, _mitraCode: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                    >
                      <option value="">Tidak tertaut (Kurasi Admin)</option>
                      {partners.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.businessName} ({p.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <PhotoUploadField
                  folder="destinations"
                  label="Foto Utama Destinasi / Bisnis"
                  value={editingDest.image || ""}
                  onChange={(url) => setEditingDest({ ...editingDest, image: url })}
                />

                <div>
                  <label className="font-semibold block mb-1 text-[#1a3a34]">Deskripsi Singkat</label>
                  <textarea
                    rows={3}
                    value={editingDest.description || ""}
                    onChange={(e) => setEditingDest({ ...editingDest, description: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#e8e2d9] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <CatalogItemsEditor
                  category={editingDest.category}
                  title={editingDest.title}
                  items={editingDest._catalogItems || []}
                  onChange={(nextItems) =>
                    setEditingDest({ ...editingDest, _catalogItems: nextItems })
                  }
                />

                <div className="flex items-center justify-between pt-2 border-t border-[#e8e2d9]">
                  <button
                    type="button"
                    onClick={() => handleDeleteDestination(editingDest.id, editingDest.title)}
                    className="px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 font-semibold flex items-center gap-1"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus Permanen</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingDest(null)}
                      className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-white font-bold"
                    >
                      Simpan Perubahan
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: PENGATURAN SIAGA CUACA KALDERA */}
        {isWeatherModalOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsWeatherModalOpen(false);
            }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-amber-300 space-y-4">
              <div className="flex items-start justify-between pb-3 border-b border-[#e8e2d9]">
                <div>
                  <span className="font-cinzel text-[10.5px] font-bold text-amber-700 uppercase tracking-wider block">
                    Siaran Peringatan Publik
                  </span>
                  <h3 className="font-newsreader text-xl font-bold text-[#1a3a34]">
                    Pengaturan Siaga Cuaca Kaldera
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Tutup modal siaga cuaca"
                  onClick={() => setIsWeatherModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                Status saat ini:{" "}
                <strong className={weatherAlertActive ? "text-red-700" : "text-emerald-800"}>
                  {weatherAlertActive
                    ? "AKTIF (Tampil di banner publik)"
                    : "NONAKTIF (Kondisi normal)"}
                </strong>
                . Perubahan akan disinkronkan ke seluruh halaman website publik dan dicatat pada Log Aktivitas Staf.
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#1a3a34]">
                    Pesan Peringatan Cuaca ke Wisatawan
                  </label>
                  <button
                    type="button"
                    onClick={() => setDraftWeatherMessage(DEFAULT_WEATHER_MESSAGE)}
                    className="text-[11px] font-semibold text-[#b8653a] hover:underline"
                  >
                    Gunakan Teks Bawaan
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={draftWeatherMessage}
                  onChange={(e) => setDraftWeatherMessage(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => setIsWeatherModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5]"
                >
                  Batal
                </button>
                {weatherAlertActive && (
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleWeatherAlert(false, draftWeatherMessage)
                    }
                    className="px-4 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider"
                  >
                    Nonaktifkan Siaga
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleToggleWeatherAlert(true, draftWeatherMessage)
                  }
                  className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase tracking-wider"
                >
                  {weatherAlertActive
                    ? "Perbarui Pesan Siaga"
                    : "Aktifkan Siaga Cuaca"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: KONFIRMASI HAPUS MASSAL (TYPED GUARD) */}
        {bulkDeleteTarget && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setBulkDeleteTarget(null);
                setBulkDeleteConfirmText("");
              }
            }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-red-300 space-y-4">
              <div className="flex items-start justify-between pb-3 border-b border-[#e8e2d9]">
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-red-600 block">
                    Tindakan Berisiko Tinggi
                  </span>
                  <h3 className="font-newsreader text-xl font-bold text-[#1a3a34]">
                    {bulkDeleteTarget === "destinations"
                      ? `Hapus Semua (${destinations.length}) Destinasi?`
                      : `Hapus Semua (${partners.length}) Mitra?`}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Tutup konfirmasi hapus massal"
                  onClick={() => {
                    setBulkDeleteTarget(null);
                    setBulkDeleteConfirmText("");
                  }}
                  className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-[#575e5b] leading-relaxed">
                {bulkDeleteTarget === "destinations"
                  ? "Tindakan ini akan menghapus permanen seluruh data destinasi di database Supabase & halaman publik dan tidak dapat dibatalkan."
                  : "Tindakan ini akan menghapus permanen seluruh akun mitra beserta listing destinasi miliknya di Supabase."}
              </p>

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-[#1a3a34] block">
                  Ketik <code className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 font-mono">HAPUS SEMUA</code> untuk melanjutkan:
                </label>
                <input
                  type="text"
                  value={bulkDeleteConfirmText}
                  onChange={(e) => setBulkDeleteConfirmText(e.target.value)}
                  placeholder="Ketik HAPUS SEMUA"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-red-200 bg-[#faf8f5] font-mono text-xs uppercase text-[#1a3a34] focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => {
                    setBulkDeleteTarget(null);
                    setBulkDeleteConfirmText("");
                  }}
                  className="px-4 py-2 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={bulkDeleteConfirmText.trim().toUpperCase() !== "HAPUS SEMUA"}
                  onClick={() => {
                    if (bulkDeleteTarget === "destinations") {
                      executeBulkDeleteDestinations();
                    } else {
                      executeBulkDeletePartners();
                    }
                  }}
                  className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 disabled:bg-red-200 disabled:text-red-400 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Hapus Permanen
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
