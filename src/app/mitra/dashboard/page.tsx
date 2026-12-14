"use client";

import React, { useState, useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  TrendingUp,
  Users,
  Calendar,
  DollarSign,
  Plus,
  ShieldCheck,
  Edit,
  ArrowUpRight,
  MessageCircle,
  X,
  CheckCircle2,
  AlertCircle,
  Building2,
  Sparkles,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Trash2,
  Database,
  QrCode,
  Camera,
  Upload,
  Image as ImageIcon,
  LogOut,
} from "lucide-react";

import PhotoUploadField, {
  uploadMediaImageToStorage,
} from "@/components/mitra/PhotoUploadField";
import CatalogItemsEditor from "@/components/booking/CatalogItemsEditor";
import {
  PartnerCatalogItem,
  decodeCatalogTags,
  encodeCatalogTag,
  getPartnerCatalog,
  saveLocalCatalogOverride,
} from "@/lib/partnerCatalog";
import {
  fetchMitraProfileOverridesWithSync,
  fetchMitraWithdrawalsWithSync,
  isTicketOwnedByMitra,
  logoutMitraSession,
  MitraWithdrawalRecord,
  recordMitraWithdrawalWithSync,
  updateMitraProfileWithSync,
} from "@/lib/mitra";
import { unpackTicketAddons } from "@/lib/ticketMeta";
import { fetchAllFeedbacksWithSync } from "@/lib/analytics";
import { exportMitraFinanceExcel } from "@/lib/excelExport";

interface ListingItem {
  id: string;
  title: string;
  category: string;
  price: string;
  priceUnit?: string;
  quota: string;
  status: "Aktif" | "Nonaktif";
  image?: string;
  description?: string;
  tags?: string[];
  catalogItems?: PartnerCatalogItem[];
}

export default function DashboardMitraPage() {
  const router = useRouter();
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  // Default neutral partner placeholder until session loads from localStorage / API
  const defaultBusiness = {
    name: "Mitra Resmi SINDAR TOBA",
    owner: "Pengelola Usaha",
    regency: "Kawasan Danau Toba",
    code: "-",
    category: "Homestay & Penginapan",
    verifiedDate: "-",
    bank: "-",
    accountNumber: "-",
    accountHolder: "-",
  };

  const [business, setBusiness] = useState(defaultBusiness);

  // State: Balance & Listings (Populated dynamically per partner)
  const [grossReadyBalance, setGrossReadyBalance] = useState<number>(0);
  const [balance, setBalance] = useState<number>(0);
  const [withdrawHistory, setWithdrawHistory] = useState<MitraWithdrawalRecord[]>([]);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [editOwner, setEditOwner] = useState("");
  const [editRegency, setEditRegency] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [checkingInCode, setCheckingInCode] = useState<string | null>(null);
  const [listings, setListings] = useState<ListingItem[]>([]);

  // State: Property Photo Gallery (Mitra Profile)
  const [businessGallery, setBusinessGallery] = useState<string[]>([]);
  const [isGalleryUploading, setIsGalleryUploading] = useState(false);

  // State: Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<ListingItem | null>(null);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isQrisModalOpen, setIsQrisModalOpen] = useState(false);
  const [mitraQrisImage, setMitraQrisImage] = useState<string | null>(null);

  // State: Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setIsAddModalOpen(false);
      setEditingListing(null);
      setIsWithdrawModalOpen(false);
      setIsProfileModalOpen(false);
      setIsBankModalOpen(false);
      setIsQrisModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Guard dashboard: wajib masuk sebagai Mitra terlebih dahulu
  useEffect(() => {
    if (typeof window !== "undefined") {
      const role = localStorage.getItem("sindar_role");
      const stored = localStorage.getItem("sindar_current_mitra");
      if (role !== "mitra" || !stored) {
        router.replace("/mitra/login");
        return;
      }

      try {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.name && parsed.code) {
          setBusiness(parsed);
          if (typeof parsed.balance === "number") {
            setBalance(parsed.balance);
          }
          localStorage.setItem("sindar_mitra_name", parsed.name);
          window.dispatchEvent(new Event("sindar_mitra_changed"));
          fetch("/api/auth/session")
            .then((res) => {
              if (res.status === 401) {
                logoutMitraSession();
                router.replace("/mitra/login");
              }
            })
            .catch(() => {});
          setIsAuthChecked(true);
          return;
        }
      } catch (e) {
        console.error("Failed to parse current mitra:", e);
      }
      router.replace("/mitra/login");
    }
  }, [router]);

  const handleLogoutMitra = async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // Ignore network errors
    }
    logoutMitraSession();
    router.push("/mitra/login");
  };

  // Sync listings with Supabase destinations table & local photo/status overrides
  useEffect(() => {
    let photoOverrides: Record<string, string> = {};
    let statusOverrides: Record<string, "Aktif" | "Nonaktif"> = {};
    if (typeof window !== "undefined") {
      try {
        photoOverrides = JSON.parse(localStorage.getItem("sindar_mitra_listing_photos") || "{}");
      } catch {
        photoOverrides = {};
      }
      try {
        statusOverrides = JSON.parse(localStorage.getItem("sindar_mitra_listing_status") || "{}");
      } catch {
        statusOverrides = {};
      }
      try {
        const storedGallery = localStorage.getItem(`sindar_mitra_gallery_${business.code}`);
        if (storedGallery) {
          const parsed = JSON.parse(storedGallery);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setBusinessGallery(parsed);
          }
        }
      } catch {
        // Ignore gallery parse errors
      }
      try {
        const storedQris =
          localStorage.getItem(`sindar_mitra_qris_${business.code}`) ||
          localStorage.getItem("sindar_mitra_qris_default") ||
          null;
        setMitraQrisImage(storedQris);
      } catch {
        // Ignore QRIS parse errors
      }
    }

    if (!isAuthChecked) return;

    fetchMitraWithdrawalsWithSync(business.code)
      .then((list) => setWithdrawHistory(list))
      .catch(() => {});

    fetchMitraProfileOverridesWithSync(business.code)
      .then((ovr) => {
        if (ovr.owner || ovr.regency) {
          setBusiness((prev) => ({
            ...prev,
            ...(ovr.owner ? { owner: ovr.owner } : {}),
            ...(ovr.regency ? { regency: ovr.regency } : {}),
          }));
        }
        if (ovr.gallery && ovr.gallery.length > 0) {
          setBusinessGallery(ovr.gallery);
        }
        if (ovr.qrisImage !== undefined) {
          setMitraQrisImage(ovr.qrisImage);
        }
      })
      .catch(() => {});

    fetch("/api/mitra/listings")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.ok && Array.isArray(json.listings) && json.listings.length > 0) {
          setListings(
            json.listings.map((d: any) => {
              const catalog = getPartnerCatalog({
                id: d.id,
                title: d.title,
                category: d.category,
                basePrice: Number(d.price) || 0,
                priceUnit: d.price_unit,
                description: d.description,
                tags: d.tags,
              });
              return {
                id: d.id,
                title: d.title,
                category: d.category,
                price: d.price ? `Rp ${Number(d.price).toLocaleString("id-ID")} / ${d.price_unit || "orang"}` : "Gratis",
                priceUnit: d.price_unit || "orang",
                quota: "Tersedia",
                status: statusOverrides[d.id] || (d.status as "Aktif" | "Nonaktif") || "Aktif",
                image: photoOverrides[d.id] || d.image || "/images/destinations/bukit-holbung.jpg",
                description: d.description || "",
                tags: Array.isArray(d.tags) ? d.tags : [],
                catalogItems: catalog.items,
              };
            })
          );
          return;
        }
        if (isSupabaseConfigured && supabase) {
          supabase
            .from("destinations")
            .select("*")
            .order("created_at", { ascending: false })
            .then(({ data, error }) => {
              if (!error && data && data.length > 0) {
                const mitraTag = `mitra:${business.code}`;
                const ownedRows = data.filter((d: any) => {
                  const tags: string[] = Array.isArray(d.tags) ? d.tags : [];
                  return tags.includes(mitraTag);
                });

                if (ownedRows.length > 0) {
                  setListings(
                    ownedRows.map((d: any) => {
                      const catalog = getPartnerCatalog({
                        id: d.id,
                        title: d.title,
                        category: d.category,
                        basePrice: Number(d.price) || 0,
                        priceUnit: d.price_unit,
                        description: d.description,
                        tags: d.tags,
                      });
                      return {
                        id: d.id,
                        title: d.title,
                        category: d.category,
                        price: d.price ? `Rp ${Number(d.price).toLocaleString("id-ID")} / ${d.price_unit || "orang"}` : "Gratis",
                        priceUnit: d.price_unit || "orang",
                        quota: "Tersedia",
                        status: statusOverrides[d.id] || (d.status as "Aktif" | "Nonaktif") || "Aktif",
                        image: photoOverrides[d.id] || d.image || "/images/destinations/bukit-holbung.jpg",
                        description: d.description || "",
                        tags: Array.isArray(d.tags) ? d.tags : [],
                        catalogItems: catalog.items,
                      };
                    })
                  );
                }
              }
            });
        } else {
          setListings((prev) =>
            prev.map((l) => ({
              ...l,
              image: photoOverrides[l.id] || l.image,
              status: statusOverrides[l.id] || l.status || "Aktif",
            }))
          );
        }
      })
      .catch(() => {});
  }, [business.code, isAuthChecked]);

  const saveListingPhotoOverride = (id: string, imageUrl?: string) => {
    if (typeof window === "undefined" || !imageUrl) return;
    try {
      const current = JSON.parse(localStorage.getItem("sindar_mitra_listing_photos") || "{}");
      current[id] = imageUrl;
      localStorage.setItem("sindar_mitra_listing_photos", JSON.stringify(current));
    } catch (err) {
      console.error("Failed to save listing photo override:", err);
    }
  };

  const saveListingStatusOverride = (id: string, status: "Aktif" | "Nonaktif") => {
    if (typeof window === "undefined") return;
    try {
      const current = JSON.parse(localStorage.getItem("sindar_mitra_listing_status") || "{}");
      current[id] = status;
      localStorage.setItem("sindar_mitra_listing_status", JSON.stringify(current));
      window.dispatchEvent(new Event("sindar_mitra_listing_status_changed"));
    } catch (err) {
      console.error("Failed to save listing status override:", err);
    }
  };

  const handleBusinessGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsGalleryUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        if (file.type.startsWith("image/")) {
          const uploadedUrl = await uploadMediaImageToStorage(file, "gallery");
          uploadedUrls.push(uploadedUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        const updated = [...uploadedUrls, ...businessGallery].slice(0, 8);
        setBusinessGallery(updated);
        await updateMitraProfileWithSync(business.code, business.name, {
          gallery: updated,
        });
        showToast(`${uploadedUrls.length} foto properti berhasil ditambahkan & disinkronkan!`);
      }
    } catch {
      showToast("Gagal memproses unggahan foto.");
    } finally {
      setIsGalleryUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveGalleryPhoto = async (index: number) => {
    const updated = businessGallery.filter((_, i) => i !== index);
    setBusinessGallery(updated);
    await updateMitraProfileWithSync(business.code, business.name, {
      gallery: updated,
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOwner = editOwner.trim() || business.owner;
    const cleanRegency = editRegency.trim() || business.regency;
    setIsSavingProfile(true);
    try {
      await updateMitraProfileWithSync(business.code, business.name, {
        owner: cleanOwner,
        regency: cleanRegency,
        gallery: businessGallery,
      });
      setBusiness((prev) => ({
        ...prev,
        owner: cleanOwner,
        regency: cleanRegency,
      }));
      setIsProfileModalOpen(false);
      showToast("Profil & galeri mitra berhasil disimpan ke Supabase!");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Form State for Add Listing
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("UMKM & Kriya");
  const [newPrice, setNewPrice] = useState("");
  const [newUnit, setNewUnit] = useState("/ kemasan");
  const [newQuota, setNewQuota] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImage, setNewImage] = useState("/images/destinations/bukit-holbung.jpg");
  const [newCatalogItems, setNewCatalogItems] = useState<PartnerCatalogItem[]>([]);

  // Form State for Withdraw
  const [withdrawAmount, setWithdrawAmount] = useState<string>("5250000");

  // Handle Add Listing Submit (Authenticated Server API + Storage)
  const handleAddListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const validCatalog = newCatalogItems.filter((it) => it.name.trim().length > 0);
    if (!newTitle.trim() || (!newPrice.trim() && validCatalog.length === 0) || !newQuota.trim()) {
      showToast("Mohon lengkapi judul, tarif harga (atau item katalog), dan kuota layanan!");
      return;
    }

    const rawNum =
      parseInt(newPrice.replace(/\D/g, "")) || validCatalog[0]?.price || 0;
    const cleanUnit =
      newUnit.replace(/\//g, "").trim() || validCatalog[0]?.unit || "item";
    const formattedPrice = `Rp ${rawNum.toLocaleString("id-ID")} / ${cleanUnit}`;
    const generatedSlug =
      newTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "") || `layanan-${Date.now()}`;
    const newId = generatedSlug;
    const finalImage = newImage.trim() || "/images/destinations/bukit-holbung.jpg";
    const resolvedCatalog =
      validCatalog.length > 0
        ? validCatalog
        : getPartnerCatalog({
            id: newId,
            title: newTitle.trim(),
            category: newCategory,
            basePrice: rawNum,
            priceUnit: cleanUnit,
            description: newDesc.trim(),
          }).items;
    const nextTags =
      validCatalog.length > 0 ? [encodeCatalogTag(validCatalog)] : [];

    const newEntry: ListingItem = {
      id: newId,
      title: newTitle.trim(),
      category: newCategory,
      price: formattedPrice,
      priceUnit: cleanUnit,
      quota: newQuota.trim(),
      status: "Aktif",
      image: finalImage,
      description: newDesc.trim(),
      tags: nextTags,
      catalogItems: resolvedCatalog,
    };

    // Optimistic UI update
    setListings([newEntry, ...listings]);
    saveListingPhotoOverride(newId, finalImage);
    if (validCatalog.length > 0) {
      saveLocalCatalogOverride(newId, validCatalog);
    }
    setIsAddModalOpen(false);

    // Reset Form
    setNewTitle("");
    setNewPrice("");
    setNewQuota("");
    setNewDesc("");
    setNewImage("/images/destinations/bukit-holbung.jpg");
    setNewCatalogItems([]);

    try {
      const cleanRegency = (business.regency || "Samosir").replace(/^Kabupaten\s+/i, "").trim() || "Samosir";
      const res = await fetch("/api/mitra/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: newId,
          title: newEntry.title,
          category: newCategory,
          regency: cleanRegency,
          subregion: business.regency || cleanRegency,
          rating: 5.0,
          reviews: 1,
          price: rawNum,
          price_unit: cleanUnit,
          image: finalImage,
          description: newDesc.trim() || `Layanan resmi terkurasi SINDAR TOBA oleh ${business.name}.`,
          tags: nextTags,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        showToast(`Gagal menyimpan ke server (${json?.error || "cek sesi login mitra"})`);
      } else {
        showToast(`Layanan & katalog "${newEntry.title}" BERHASIL tersimpan di Database Supabase!`);
      }
    } catch {
      showToast(`Layanan "${newEntry.title}" tersimpan sementara di browser.`);
    }
  };

  // Handle Update / Edit Listing (Authenticated Server API)
  const handleUpdateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;

    const validCatalog = (editingListing.catalogItems || []).filter(
      (it) => it.name.trim().length > 0
    );
    const parsedFromDisplay = parseInt(editingListing.price.replace(/\D/g, "")) || 0;
    const rawNum =
      parsedFromDisplay > 0
        ? parsedFromDisplay
        : validCatalog[0]?.price || 0;
    const cleanUnit =
      editingListing.priceUnit ||
      validCatalog[0]?.unit ||
      "item";
    const baseTags = (editingListing.tags || []).filter(
      (t) => !t.startsWith("catalog:")
    );
    const updatedTags =
      validCatalog.length > 0
        ? [...baseTags, encodeCatalogTag(validCatalog)]
        : baseTags;

    const finalImage = editingListing.image?.trim() || "/images/destinations/bukit-holbung.jpg";
    const updatedItem: ListingItem = {
      ...editingListing,
      image: finalImage,
      tags: updatedTags,
      catalogItems: validCatalog,
    };

    setListings(
      listings.map((l) => (l.id === updatedItem.id ? updatedItem : l))
    );
    saveListingPhotoOverride(updatedItem.id, finalImage);
    saveListingStatusOverride(updatedItem.id, updatedItem.status);
    saveLocalCatalogOverride(updatedItem.id, validCatalog);
    setEditingListing(null);

    const isNonaktif = updatedItem.status === "Nonaktif";

    try {
      const res = await fetch("/api/mitra/listings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: updatedItem.id,
          title: updatedItem.title,
          category: updatedItem.category,
          price: rawNum,
          price_unit: cleanUnit,
          image: finalImage,
          description: updatedItem.description,
          tags: updatedTags,
          status: updatedItem.status,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        if (isNonaktif) {
          showToast(`Status "${updatedItem.title}" dinonaktifkan. Pemesanan publik telah ditutup sementara.`);
        } else {
          showToast(`Perubahan katalog & layanan "${updatedItem.title}" berhasil diperbarui di database!`);
        }
        return;
      }
      if (json?.error) {
        console.warn("Mitra PATCH warning:", json.error);
      }
    } catch (err) {
      console.error("Update exception:", err);
    }

    if (isNonaktif) {
      showToast(`Status "${updatedItem.title}" telah diubah ke NONAKTIF. Pemesanan publik dinonaktifkan sementara.`);
    } else {
      showToast(`Perubahan katalog "${updatedItem.title}" AKTIF & tersimpan.`);
    }
  };

  // Handle Delete Listing (Authenticated Server API)
  const handleDeleteListing = async (id: string) => {
    const target = listings.find((l) => l.id === id);

    // Optimistic UI update
    setListings(listings.filter((l) => l.id !== id));
    setEditingListing(null);

    try {
      const res = await fetch("/api/mitra/listings", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        showToast(`Gagal menghapus dari database: ${json?.error || "Akses ditolak"}`);
      } else {
        showToast(`Layanan "${target?.title || id}" BERHASIL dihapus permanen dari Database Supabase!`);
      }
    } catch {
      showToast(`Layanan "${target?.title || id}" telah dihapus secara lokal.`);
    }
  };

  useEffect(() => {
    const totalWithdrawn = withdrawHistory
      .filter((w) => !w.status.toLowerCase().includes("tolak"))
      .reduce((sum, w) => sum + (w.amount || 0), 0);
    setBalance(Math.max(0, grossReadyBalance - totalWithdrawn));
  }, [grossReadyBalance, withdrawHistory]);

  // Handle Withdraw Submit (Persisted to Supabase + LocalStorage)
  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseInt(withdrawAmount.replace(/\D/g, ""), 10) || 0;
    if (amountNum < 50000) {
      showToast("Nominal penarikan minimal Rp 50.000.");
      return;
    }
    if (amountNum > balance) {
      showToast("Saldo siap tarik tidak mencukupi!");
      return;
    }

    setIsWithdrawing(true);
    try {
      const updated = await recordMitraWithdrawalWithSync({
        mitraCode: business.code,
        mitraName: business.name,
        amount: amountNum,
        bank: business.bank || "Bank Sumut",
        accountNumber: business.accountNumber || "-",
        accountHolder: business.accountHolder || business.owner,
      });
      setWithdrawHistory(updated);
      setIsWithdrawModalOpen(false);
      showToast(
        `Pengajuan penarikan Rp ${amountNum.toLocaleString(
          "id-ID"
        )} ke rekening ${business.bank} berhasil dicatat ke Supabase!`
      );
    } finally {
      setIsWithdrawing(false);
    }
  };

  const handleDownloadMitraReportCsv = () => {
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };

    const totalWithdrawn = withdrawHistory.reduce((sum, w) => sum + (w.amount || 0), 0);
    const lines: string[] = [
      ["LAPORAN KEUANGAN MITRA SINDAR TOBA"].map(escapeCsv).join(","),
      ["Nama Usaha", business.name].map(escapeCsv).join(","),
      ["Kode Mitra", business.code].map(escapeCsv).join(","),
      ["Rekening", `${business.bank} - ${business.accountNumber} (a.n. ${business.accountHolder})`].map(escapeCsv).join(","),
      ["Total Pendapatan Check-In", grossReadyBalance].map(escapeCsv).join(","),
      ["Total Sudah Diajukan Tarik", totalWithdrawn].map(escapeCsv).join(","),
      ["Saldo Siap Tarik Saat Ini", balance].map(escapeCsv).join(","),
      ["Dana Tertahan di Escrow", escrowPendingAmount].map(escapeCsv).join(","),
      "",
      ["RINCIAN PESANAN & TAMU"].map(escapeCsv).join(","),
      ["Kode Booking", "Nama Tamu", "Layanan", "Tanggal", "Jumlah Tamu", "Nominal", "Status"].map(escapeCsv).join(","),
      ...recentBookings.map((b) =>
        [b.code, b.guest, b.service, b.checkIn, b.guests, b.total, b.status].map(escapeCsv).join(",")
      ),
      "",
      ["RIWAYAT PENGAJUAN TARIK DANA"].map(escapeCsv).join(","),
      ["ID Pengajuan", "Tanggal", "Bank", "No Rekening", "Nominal (Rp)", "Status"].map(escapeCsv).join(","),
      ...withdrawHistory.map((w) =>
        [w.id, w.createdAt.split("T")[0], w.bank, w.accountNumber, w.amount, w.status].map(escapeCsv).join(",")
      ),
    ];

    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-keuangan-${business.code}-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("File CSV Laporan Keuangan Mitra berhasil diunduh!");
  };

  const handleDownloadMitraReportExcel = async () => {
    await exportMitraFinanceExcel({
      business,
      grossReadyBalance,
      balance,
      escrowPendingAmount,
      bookings: recentBookings,
      withdrawHistory,
    });
    showToast("Laporan Keuangan Mitra (.xlsx) multi-sheet berhasil diunduh!");
  };

  // Default empty bookings for fresh start
  const defaultBookings: any[] = [];

  const [recentBookings, setRecentBookings] = useState<any[]>(defaultBookings);
  const [bookingRefreshTick, setBookingRefreshTick] = useState(0);

  useEffect(() => {
    const bump = () => {
      if (document.visibilityState === "visible") setBookingRefreshTick((n) => n + 1);
    };
    const timer = setInterval(bump, 15000);
    document.addEventListener("visibilitychange", bump);
    window.addEventListener("focus", bump);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", bump);
      window.removeEventListener("focus", bump);
    };
  }, []);
  const [escrowPendingAmount, setEscrowPendingAmount] = useState<number>(0);
  const [mitraSatisfaction, setMitraSatisfaction] = useState<{
    avg: number;
    count: number;
  }>({ avg: 0, count: 0 });

  const toWaPhone = (phone: string) => {
    const digits = (phone || "").replace(/\D/g, "");
    if (digits.startsWith("0")) return `62${digits.slice(1)}`;
    return digits || "6281373517459";
  };

  // Sync bookings & revenue per mitra from Supabase + LocalStorage (excluding unverified/rejected orders)
  useEffect(() => {
    if (!isAuthChecked) return;

    const ownedIds = new Set(listings.map((l) => l.id));

    const applyBookingList = (list: any[]) => {
      const validList = list.filter((b) => {
        const s = (b.status || "").toLowerCase();
        return !s.includes("ditolak") && !s.includes("batal");
      });
      setRecentBookings(validList);

      let readyToWithdraw = 0;
      let heldInEscrow = 0;

      validList.forEach((b) => {
        const num = parseInt((b.total || "0").replace(/\D/g, ""), 10) || 0;
        const s = (b.status || "").toLowerCase();
        if (s.includes("selesai") || s.includes("sudah digunakan") || s.includes("hadir")) {
          readyToWithdraw += num;
        } else if (s.includes("lunas") || s.includes("siap")) {
          heldInEscrow += num;
        }
      });

      setGrossReadyBalance(readyToWithdraw);
      setEscrowPendingAmount(heldInEscrow);
    };

    let localBookings: any[] = [];
    if (typeof window !== "undefined") {
      try {
        const storedTkt = localStorage.getItem("sindar_purchased_tickets");
        if (storedTkt) {
          const parsed = JSON.parse(storedTkt);
          if (Array.isArray(parsed)) {
            localBookings = parsed
              .filter((t: any) =>
                isTicketOwnedByMitra({
                  mitraCode: business.code,
                  mitraName: business.name,
                  mitraOwner: business.owner,
                  destId: t.destinationId,
                  destName: t.destination,
                  organizerName: t.organizerName,
                  ownedListingIds: ownedIds,
                })
              )
              .map((t: any) => ({
                code: t.bookingCode || "ST-BK",
                guest: t.customerName || t.userName || "Wisatawan",
                service: t.destination || "Layanan Mitra Toba",
                checkIn: t.date || "Hari Ini",
                guests: t.visitors || "1 Tamu",
                total: t.totalPaid || "Rp 0",
                status: t.status || "Menunggu Verifikasi Pembayaran",
                phone: toWaPhone(t.customerPhone || ""),
              }));
          }
        }
      } catch (e) {
        console.error(e);
      }
    }

    if (bookingRefreshTick === 0) applyBookingList(localBookings);

    const mapRemoteBookings = (rows: any[]) =>
      rows.map((d: any) => {
        const { meta } = unpackTicketAddons(d.addons);
        return {
          code: d.booking_code,
          guest: meta.customerName || "Wisatawan",
          service: d.destination_name || "Layanan SINDAR TOBA",
          checkIn: meta.visitDateDisplay || d.visit_date || "-",
          guests: `${d.visitors || 1} Orang`,
          total: `Rp ${Number(d.total_paid || 0).toLocaleString("id-ID")}`,
          status: d.status || "Menunggu Verifikasi Pembayaran",
          phone: toWaPhone(meta.customerPhone || ""),
        };
      });

    fetch("/api/mitra/tickets", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.ok && Array.isArray(json.tickets)) {
          const remoteBookings = mapRemoteBookings(json.tickets);
          const remoteCodes = new Set(remoteBookings.map((r: any) => r.code));
          const merged = [
            ...remoteBookings,
            ...localBookings.filter((l) => !remoteCodes.has(l.code)),
          ];
          applyBookingList(merged);
          return true;
        }
        return false;
      })
      .catch(() => false)
      .then((handledByServer) => {
        if (handledByServer || !isSupabaseConfigured || !supabase) return;
        supabase
          .from("tickets")
          .select("*")
          .order("created_at", { ascending: false })
          .then(({ data, error }) => {
            if (!error && data && data.length > 0) {
              const filtered = data.filter((d: any) =>
                isTicketOwnedByMitra({
                  mitraCode: business.code,
                  mitraName: business.name,
                  mitraOwner: business.owner,
                  destId: d.destination_id,
                  destName: d.destination_name,
                  organizerName: d.organizer_name,
                  ownedListingIds: ownedIds,
                })
              );
              const remoteBookings = mapRemoteBookings(filtered);
              const remoteCodes = new Set(remoteBookings.map((r: any) => r.code));
              const merged = [
                ...remoteBookings,
                ...localBookings.filter((l) => !remoteCodes.has(l.code)),
              ];
              applyBookingList(merged);
            }
          });
      });

    fetchAllFeedbacksWithSync().then((fbs) => {
      const bizLower = business.name.trim().toLowerCase();
      const listingTitles = listings.map((l) => l.title.trim().toLowerCase());
      const relevant = fbs.filter((f) => {
        const prod = (f.product || "").trim().toLowerCase();
        if (!prod) return false;
        if (bizLower && (prod.includes(bizLower) || bizLower.includes(prod))) return true;
        return listingTitles.some((t) => t && (prod.includes(t) || t.includes(prod)));
      });
      if (relevant.length > 0) {
        const avg =
          Math.round(
            (relevant.reduce((s, f) => s + (f.rating || 0), 0) / relevant.length) * 10
          ) / 10;
        setMitraSatisfaction({ avg, count: relevant.length });
      } else {
        setMitraSatisfaction({ avg: 0, count: 0 });
      }
    });
  }, [isAuthChecked, business.code, business.name, business.owner, listings, bookingRefreshTick]);

  const metrics = [
    {
      label: "Saldo Siap Cair",
      value: `Rp ${balance.toLocaleString("id-ID")}`,
      change:
        escrowPendingAmount > 0
          ? `+Rp ${escrowPendingAmount.toLocaleString("id-ID")} di Escrow`
          : balance > 0
          ? "Sudah Check-In"
          : "Rp 0",
      desc: "dana tervalidasi",
      icon: DollarSign,
      color: "text-emerald-700",
      bgColor: "bg-emerald-50",
    },
    {
      label: "Reservasi Aktif",
      value: `${recentBookings.filter((b) => !b.status.toLowerCase().includes("selesai")).length} Pesanan`,
      change:
        recentBookings.filter((b) => b.status.toLowerCase().includes("lunas")).length > 0
          ? "Siap Check-In"
          : "Cek Status",
      desc: "di loket",
      icon: Calendar,
      color: "text-[#1a3a34]",
      bgColor: "bg-[#1a3a34]/10",
    },
    {
      label: "Total Wisatawan",
      value: `${recentBookings.length} Tamu`,
      change: recentBookings.length > 0 ? `+${recentBookings.length} Pesanan` : "0 Tamu",
      desc: "tercatat",
      icon: Users,
      color: "text-[#c29d59]",
      bgColor: "bg-[#c29d59]/10",
    },
    {
      label: "Skor Kepuasan",
      value:
        mitraSatisfaction.count > 0
          ? `${mitraSatisfaction.avg} / 5.0`
          : "Belum Ada",
      change:
        mitraSatisfaction.count > 0
          ? `${mitraSatisfaction.count} Ulasan`
          : "Menunggu Ulasan",
      desc: "pelanggan",
      icon: TrendingUp,
      color: "text-[#b8653a]",
      bgColor: "bg-[#b8653a]/10",
    },
  ];

  // Handle direct check-in of guest from dashboard
  const handleCheckInGuest = async (code: string) => {
    if (checkingInCode) return;
    const matched = recentBookings.find((b) => b.code === code);
    const matchedStatus = (matched?.status || "").toLowerCase();
    if (
      matchedStatus.includes("selesai") ||
      (matchedStatus.includes("digunakan") && !matchedStatus.includes("siap"))
    ) {
      showToast(`Tiket ${code} sudah check-in sebelumnya.`);
      return;
    }

    const checkedAmt = matched
      ? parseInt((matched.total || "0").replace(/\D/g, ""), 10) || 0
      : 0;

    setCheckingInCode(code);
    try {
      const res = await fetch("/api/mitra/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingCode: code, status: "Selesai (Sudah Digunakan)" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        showToast(`Check-in gagal: ${json?.error || "coba lagi"}`);
        return;
      }
    } catch (err) {
      console.error("Check-in error:", err);
      showToast("Koneksi gagal, check-in belum tersimpan.");
      return;
    } finally {
      setCheckingInCode(null);
    }

    setRecentBookings((prev) =>
      prev.map((b) => (b.code === code ? { ...b, status: "Selesai (Sudah Digunakan)" } : b))
    );
    if (checkedAmt > 0) {
      setGrossReadyBalance((prev) => prev + checkedAmt);
      setEscrowPendingAmount((prev) => Math.max(0, prev - checkedAmt));
    }

    if (typeof window !== "undefined") {
      try {
        const storedTkt = JSON.parse(localStorage.getItem("sindar_purchased_tickets") || "[]");
        const updatedTkt = storedTkt.map((t: any) =>
          t.bookingCode === code ? { ...t, status: "Selesai (Sudah Digunakan)" } : t
        );
        localStorage.setItem("sindar_purchased_tickets", JSON.stringify(updatedTkt));

        const storedTrx = JSON.parse(localStorage.getItem("sindar_transactions") || "[]");
        const updatedTrx = storedTrx.map((tx: any) =>
          tx.trxId?.includes(code) ? { ...tx, escrowStatus: "Siap Dicairkan ke Mitra" } : tx
        );
        localStorage.setItem("sindar_transactions", JSON.stringify(updatedTrx));
      } catch (e) {
        console.error("LocalStorage write error:", e);
      }
    }

    showToast(`Tamu (${code}) BERHASIL check-in! Status Escrow SINDAR TOBA siap dicairkan ke rekening Anda.`);
  };

  if (!isAuthChecked) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center text-[#1a3a34] text-sm font-medium">
        Memeriksa sesi mitra...
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5] text-[#1a3a34]">
      <Navbar />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#1a3a34] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-[#c29d59]/40 flex items-center gap-3 animate-bounce">
          <CheckCircle2 className="w-5 h-5 text-[#c29d59] shrink-0" />
          <p className="text-[12.5px] font-medium leading-snug">{toastMessage}</p>
          <button
            onClick={() => setToastMessage(null)}
            className="text-white/60 hover:text-white ml-auto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-grow max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Top Header Card */}
        <section className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm mb-6 sm:mb-8 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#1a3a34] text-[#c29d59] border border-[#c29d59] flex items-center justify-center font-cinzel text-lg sm:text-xl font-bold shadow-sm shrink-0">
              {business.name
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((w: string) => w[0])
                .join("")
                .toUpperCase() || "MT"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="font-newsreader text-xl sm:text-2xl md:text-3xl font-semibold text-[#1a3a34]">
                  {business.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  {business.code}
                </span>
                <button
                  onClick={handleLogoutMitra}
                  className="px-2.5 py-0.5 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[10px] font-bold tracking-wider transition-colors inline-flex items-center gap-1"
                  title="Keluar dari akun mitra"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Keluar</span>
                </button>
              </div>
              <p className="text-[11.5px] sm:text-[12px] text-[#575e5b]">
                Pemilik: <strong>{business.owner}</strong> • {business.regency}
              </p>
            </div>
          </div>

          {/* Quick Balance & Payout Box */}
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3 bg-[#faf8f5] border border-[#e8e2d9] p-3.5 sm:p-4 rounded-2xl">
            <div>
              <span className="text-[10px] text-[#575e5b] uppercase tracking-wider block font-semibold">
                Saldo Siap Tarik
              </span>
              <span className="font-cinzel text-lg sm:text-xl font-bold text-[#1a3a34]">
                Rp {balance.toLocaleString("id-ID")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/mitra/scan"
                className="px-3.5 py-2 rounded-xl bg-[#1a3a34] hover:bg-[#122a25] text-[#c29d59] border border-[#c29d59] text-[11px] sm:text-[11.5px] font-semibold uppercase tracking-wider transition-colors shadow-sm flex items-center gap-1.5 active:scale-95"
                title="Buka Scanner Pintu Masuk / Gate Validation"
              >
                <Camera className="w-4 h-4" />
                <span>Scanner Tiket</span>
              </Link>

              <button
                onClick={() => {
                  setWithdrawAmount(balance.toString());
                  setIsWithdrawModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] sm:text-[11.5px] font-semibold uppercase tracking-wider transition-colors shadow-sm active:scale-95"
              >
                Tarik Dana
              </button>
            </div>
          </div>
        </section>

        {/* 4 Metric Cards (Responsive Grid) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 mb-8 sm:mb-10">
          {metrics.map((m, idx) => {
            const Icon = m.icon;
            return (
              <div
                key={idx}
                className="bg-white border border-[#e8e2d9] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col justify-between"
              >
                <div className="flex items-start justify-between mb-3">
                  <span className="text-[11px] sm:text-[12px] font-semibold text-[#575e5b] leading-tight">
                    {m.label}
                  </span>
                  <div
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${m.bgColor} flex items-center justify-center shrink-0`}
                  >
                    <Icon className={`w-4 h-4 ${m.color}`} />
                  </div>
                </div>
                <div>
                  <div className="font-cinzel text-lg sm:text-2xl font-bold text-[#1a3a34]">
                    {m.value}
                  </div>
                  <div className="text-[11px] text-[#575e5b] mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="text-emerald-700 font-semibold">{m.change}</span>
                    <span>{m.desc}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Two-Column Dashboard Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 items-start">
          {/* Left Column: Recent Bookings & Listings (2 Cols) */}
          <div className="lg:col-span-2 space-y-6 sm:space-y-8">
            {/* Recent Bookings */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#e8e2d9] mb-4">
                <div>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Pemesanan & Tamu Terkini
                  </h3>
                  <p className="text-[11.5px] sm:text-[12px] text-[#575e5b]">
                    Konfirmasi kedatangan tamu dari platform SINDAR TOBA
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadMitraReportExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#faf8f5] hover:bg-[#f2ede5] border border-[#e8e2d9] hover:border-[#c29d59] text-[#1a3a34] text-[10.5px] font-semibold transition-colors"
                    title="Unduh Laporan Keuangan Excel (.xlsx)"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Laporan Excel</span>
                  </button>
                  <span className="px-2.5 py-1 rounded-full bg-[#1a3a34] text-white text-[10.5px] font-semibold">
                    {recentBookings.length} Pesanan
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {recentBookings.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-dashed border-[#e8e2d9] bg-[#faf8f5] text-center space-y-2">
                    <Users className="w-8 h-8 text-[#c29d59] mx-auto opacity-70" />
                    <h4 className="font-semibold text-sm text-[#1a3a34]">
                      Belum Ada Pemesanan Masuk
                    </h4>
                    <p className="text-xs text-[#575e5b] max-w-sm mx-auto">
                      Layanan Anda saat ini aktif dan siap menerima reservasi dari wisatawan. Pemesanan baru oleh wisatawan akan langsung muncul di sini secara real-time.
                    </p>
                  </div>
                ) : (
                  recentBookings.map((bk) => (
                    <div
                      key={bk.code}
                      className="p-3.5 sm:p-4 rounded-2xl border border-[#e8e2d9] hover:border-[#c29d59] bg-[#faf8f5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold text-[#b8653a]">
                            {bk.code}
                          </span>
                          <span className="text-white bg-[#1a3a34] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                            {bk.checkIn}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm text-[#1a3a34]">{bk.guest}</h4>
                        <p className="text-[12px] text-[#575e5b]">
                          {bk.service} • {bk.guests}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#e8e2d9]/60">
                        <div className="text-left sm:text-right">
                          <span className="text-sm font-bold text-[#1a3a34] block">
                            {bk.total}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-semibold">
                            {bk.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {bk.status.toLowerCase().includes("menunggu") ? (
                            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                              Belum Diverifikasi Admin
                            </span>
                          ) : !bk.status.toLowerCase().includes("selesai") ? (
                            <button
                              onClick={() => handleCheckInGuest(bk.code)}
                              disabled={checkingInCode === bk.code}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-[10.5px] font-semibold flex items-center gap-1 shadow-sm active:scale-95 transition-colors"
                              title="Konfirmasi Check-In Tamu Hadir"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{checkingInCode === bk.code ? "Memproses..." : "Check-In"}</span>
                            </button>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Hadir
                            </span>
                          )}

                          <a
                            href={`https://wa.me/${bk.phone}?text=Horas%20${encodeURIComponent(
                              bk.guest
                            )},%20kami%20dari%20${encodeURIComponent(business.name)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 sm:p-2 rounded-xl bg-white border border-[#e8e2d9] hover:bg-emerald-50 text-emerald-700 transition-colors"
                            title="Chat Tamu via WA"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Listings Management */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#e8e2d9] mb-4">
                <div>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Kelola Destinasi & Layanan Wisata
                  </h3>
                  <p className="text-[11.5px] sm:text-[12px] text-[#575e5b]">
                    Atur tarif harga, kuota harian kamar atau tur Anda
                  </p>
                </div>
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="self-start sm:self-auto px-4 py-2 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11.5px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-sm active:scale-95"
                >
                  <Plus className="w-4 h-4 text-[#c29d59]" />
                  <span>Tambah Listing</span>
                </button>
              </div>

              <div className="space-y-3.5">
                {listings.map((lst) => (
                  <div
                    key={lst.id}
                    className="p-4 sm:p-5 rounded-2xl border border-[#e8e2d9] bg-white hover:border-[#c29d59] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-16 h-16 sm:w-20 sm:h-16 rounded-xl overflow-hidden bg-stone-100 border border-[#e8e2d9] shrink-0 relative">
                        <img
                          src={lst.image || "/images/destinations/bukit-holbung.jpg"}
                          alt={lst.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = "/images/destinations/bukit-holbung.jpg";
                          }}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#b8653a]">
                            {lst.category}
                          </span>
                          <span className="text-[10px] text-[#575e5b] font-mono">
                            {lst.id}
                          </span>
                        </div>
                        <h4 className="font-newsreader text-base sm:text-lg font-semibold text-[#1a3a34] mb-1">
                          {lst.title}
                        </h4>
                        <p className="text-[12px] text-[#575e5b]">
                          Tarif: <strong className="text-[#1a3a34]">{lst.price}</strong> •{" "}
                          {lst.quota} •{" "}
                          <strong className="text-[#b8653a]">
                            {lst.catalogItems?.length || 1} Item Katalog
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold mr-1 ${
                          lst.status === "Aktif"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-100 text-amber-900 border border-amber-300"
                        }`}
                      >
                        {lst.status}
                      </span>
                      <Link
                        href={`/destinasi/${lst.id}`}
                        target="_blank"
                        className="p-2 rounded-xl border border-[#e8e2d9] hover:bg-[#faf8f5] text-[#1a3a34] hover:border-[#c29d59] transition-colors"
                        title="Lihat Halaman Pembeli"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </Link>
                      <button
                        onClick={() => {
                          const resolvedItems =
                            decodeCatalogTags(lst.tags) ||
                            (lst.catalogItems && lst.catalogItems.length > 0
                              ? lst.catalogItems
                              : getPartnerCatalog({
                                  id: lst.id,
                                  title: lst.title,
                                  category: lst.category,
                                  basePrice: parseInt(lst.price.replace(/\D/g, "")) || 0,
                                  priceUnit: lst.priceUnit,
                                  description: lst.description,
                                  tags: lst.tags,
                                }).items);
                          setEditingListing({
                            ...lst,
                            catalogItems: resolvedItems.map((it) => ({ ...it })),
                          });
                        }}
                        className="p-2 rounded-xl border border-[#e8e2d9] hover:bg-[#faf8f5] text-[#1a3a34] hover:border-[#c29d59] transition-colors"
                        title="Edit Layanan & Katalog"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Hapus layanan "${lst.title}" permanen dari database Supabase?`)) {
                            handleDeleteListing(lst.id);
                          }
                        }}
                        className="p-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-600 hover:border-red-400 transition-colors"
                        title="Hapus Layanan dari Database"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Operational Controls & Help */}
          <div className="space-y-5 sm:space-y-6">
            {/* Fast Actions Card */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-6 shadow-sm">
              <h4 className="font-cinzel text-xs sm:text-sm font-bold text-[#1a3a34] uppercase tracking-wider mb-3 pb-2 border-b border-[#e8e2d9]">
                Pengaturan Cepat Mitra
              </h4>
              <div className="space-y-2 text-[12.5px] sm:text-[13px]">
                <button
                  onClick={() => {
                    setEditOwner(business.owner || "");
                    setEditRegency(business.regency || "");
                    setIsProfileModalOpen(true);
                  }}
                  className="w-full text-left p-2.5 sm:p-3 rounded-xl hover:bg-[#faf8f5] border border-[#e8e2d9]/60 hover:border-[#c29d59] flex items-center justify-between transition-colors"
                >
                  <span className="font-medium text-[#1a3a34]">Profil & Foto Properti</span>
                  <ArrowUpRight className="w-4 h-4 text-[#575e5b]" />
                </button>
                <button
                  onClick={() => setIsBankModalOpen(true)}
                  className="w-full text-left p-2.5 sm:p-3 rounded-xl hover:bg-[#faf8f5] border border-[#e8e2d9]/60 hover:border-[#c29d59] flex items-center justify-between transition-colors"
                >
                  <span className="font-medium text-[#1a3a34]">
                    Rekening {business.bank || "Bank Sumut"}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#575e5b]" />
                </button>
                <button
                  onClick={() => setIsQrisModalOpen(true)}
                  className="w-full text-left p-2.5 sm:p-3 rounded-xl hover:bg-[#faf8f5] border border-[#e8e2d9]/60 hover:border-[#c29d59] flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#1a3a34]">Barcode QRIS Usaha Mitra</span>
                    {mitraQrisImage && (
                      <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                        Kustom
                      </span>
                    )}
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#575e5b]" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMitraReportExcel}
                  className="w-full text-left p-2.5 sm:p-3 rounded-xl bg-[#faf8f5] hover:bg-[#f2ede5] border border-[#c29d59]/60 hover:border-[#1a3a34] flex items-center justify-between transition-colors"
                >
                  <span className="font-semibold text-[#1a3a34] flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    <span>Unduh Laporan Keuangan (Excel .xlsx)</span>
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#1a3a34]" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMitraReportCsv}
                  className="w-full text-left p-2.5 sm:p-3 rounded-xl hover:bg-[#faf8f5] border border-[#e8e2d9]/60 hover:border-[#c29d59] flex items-center justify-between transition-colors"
                >
                  <span className="font-medium text-[#575e5b]">Unduh Laporan Keuangan (CSV)</span>
                  <ArrowUpRight className="w-4 h-4 text-[#575e5b]" />
                </button>
              </div>
            </div>

            {/* SINDAR TOBA Assistance Box */}
            <div className="bg-[#1a3a34] text-white rounded-3xl p-5 sm:p-6 shadow-sm">
              <div className="flex items-center gap-2.5 mb-2.5">
                <ShieldCheck className="w-5 h-5 text-[#c29d59]" />
                <h4 className="font-cinzel text-xs sm:text-sm font-semibold tracking-wide">
                  Dukungan Tim SINDAR TOBA
                </h4>
              </div>
              <p className="text-[12px] text-white/80 leading-relaxed mb-4">
                Butuh bantuan kurasi foto layanan, pengaturan paket tur, atau promosi
                usaha Anda melalui media sosial SINDAR TOBA?
              </p>
              <a
                href="https://wa.me/6281373517459?text=Horas%20Tim%20SINDAR%20TOBA,%20saya%20mitra%20usaha%20butuh%20pendampingan"
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-full bg-[#c29d59] hover:bg-[#b08b47] text-[#1a3a34] text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors shadow-sm text-center"
              >
                <span>Hubungi Tim SINDAR TOBA</span>
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* ======================================================== */}
      {/* MODAL 1: TAMBAH LISTING BARU                             */}
      {/* ======================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl border border-[#e8e2d9] shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="bg-[#1a3a34] text-white p-5 sm:p-6 flex items-start justify-between border-b border-[#c29d59]/30">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#c29d59] tracking-wider block mb-1">
                  Portal Mitra SINDAR TOBA
                </span>
                <h3 className="font-newsreader text-xl sm:text-2xl font-bold">
                  Tambah Layanan &amp; Katalog Baru
                </h3>
                <p className="text-white/75 text-[11.5px] mt-0.5">
                  Layanan beserta daftar produk/menu/armada/tiket akan langsung tampil untuk dipesan wisatawan.
                </p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleAddListing} className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <PhotoUploadField
                value={newImage}
                onChange={setNewImage}
                label="Foto Utama Layanan / Destinasi *"
              />

              <div>
                <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                  Kategori Usaha *
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm font-medium text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                >
                  <option value="UMKM & Kriya">UMKM &amp; Kriya (Produk / Oleh-Oleh / Ulos)</option>
                  <option value="Kuliner Khas">Restoran &amp; Kuliner Khas</option>
                  <option value="Rental Mobil & Transportasi">Rental Mobil &amp; Antar-Jemput Bandara</option>
                  <option value="Aktivitas & Transportasi">Aktivitas, Rental Motor, Kapal &amp; Guide</option>
                  <option value="Geosite Alam">Tempat Wisata Alam / Geosite</option>
                  <option value="Warisan Budaya">Tempat Wisata Budaya</option>
                  <option value="Homestay & Villa">Homestay &amp; Villa</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                  Nama Usaha / Layanan *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Kedai Kopi & Resto Tepi Danau / Rental Mobil Samosir"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] placeholder:text-stone-400 focus:outline-none focus:border-[#c29d59]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Tarif Mulai / Utama (Rp) *
                  </label>
                  <input
                    type="number"
                    required={newCatalogItems.filter((i) => i.name.trim()).length === 0}
                    placeholder="Contoh: 50000"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] placeholder:text-stone-400 focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Satuan Tarif Utama *
                  </label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm font-medium text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  >
                    <option value="/ kemasan">/ kemasan (Produk UMKM)</option>
                    <option value="/ pcs">/ pcs (Suvenir / Kriya)</option>
                    <option value="/ porsi">/ porsi (Menu Restoran)</option>
                    <option value="/ loyang">/ loyang (Pizza / Kue)</option>
                    <option value="/ hari">/ hari (Rental Mobil / Motor)</option>
                    <option value="/ rute">/ rute (Antar-Jemput / Kapal)</option>
                    <option value="/ orang">/ orang (Tiket Wisata / Tur)</option>
                    <option value="/ malam">/ malam (Homestay)</option>
                    <option value="/ paket">/ paket (Layanan)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                  Kapasitas / Kuota Harian *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 20 Porsi/hari / 3 Armada Tersedia / 50 Tiket"
                  value={newQuota}
                  onChange={(e) => setNewQuota(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] placeholder:text-stone-400 focus:outline-none focus:border-[#c29d59]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                  Deskripsi & Fasilitas (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Sebutkan deskripsi singkat usaha, fasilitas, atau keterangan layanan."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] placeholder:text-stone-400 focus:outline-none focus:border-[#c29d59] resize-none"
                />
              </div>

              <CatalogItemsEditor
                category={newCategory}
                title={newTitle}
                items={newCatalogItems}
                onChange={setNewCatalogItems}
              />

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5] uppercase tracking-wider transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-[#c29d59] border border-[#c29d59] text-xs font-bold uppercase tracking-wider transition-all shadow-sm active:scale-95"
                >
                  Simpan & Terbitkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: EDIT LISTING & KATALOG                          */}
      {/* ======================================================== */}
      {editingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl border border-[#e8e2d9] shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#1a3a34] text-white p-5 sm:p-6 flex items-start justify-between border-b border-[#c29d59]/30">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#c29d59] tracking-wider block mb-1">
                  ID: {editingListing.id}
                </span>
                <h3 className="font-newsreader text-xl sm:text-2xl font-bold">
                  Edit Layanan &amp; Katalog Usaha
                </h3>
              </div>
              <button
                onClick={() => setEditingListing(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateListing} className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <PhotoUploadField
                value={editingListing.image || "/images/destinations/bukit-holbung.jpg"}
                onChange={(newImg) =>
                  setEditingListing({ ...editingListing, image: newImg })
                }
                label="Foto Layanan Wisata"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Nama Usaha / Layanan
                  </label>
                  <input
                    type="text"
                    required
                    value={editingListing.title}
                    onChange={(e) =>
                      setEditingListing({ ...editingListing, title: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Kategori Usaha
                  </label>
                  <select
                    value={editingListing.category}
                    onChange={(e) =>
                      setEditingListing({ ...editingListing, category: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm font-medium text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  >
                    <option value="UMKM & Kriya">UMKM &amp; Kriya</option>
                    <option value="Kuliner Khas">Kuliner Khas / Restoran</option>
                    <option value="Rental Mobil & Transportasi">Rental Mobil &amp; Transportasi</option>
                    <option value="Aktivitas & Transportasi">Aktivitas &amp; Transportasi</option>
                    <option value="Geosite Alam">Geosite Alam / Tempat Wisata</option>
                    <option value="Warisan Budaya">Warisan Budaya</option>
                    <option value="Homestay & Villa">Homestay &amp; Villa</option>
                    {![
                      "UMKM & Kriya",
                      "Kuliner Khas",
                      "Rental Mobil & Transportasi",
                      "Aktivitas & Transportasi",
                      "Geosite Alam",
                      "Warisan Budaya",
                      "Homestay & Villa",
                    ].includes(editingListing.category) && (
                      <option value={editingListing.category}>
                        {editingListing.category}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Tarif Display Utama
                  </label>
                  <input
                    type="text"
                    required
                    value={editingListing.price}
                    onChange={(e) =>
                      setEditingListing({ ...editingListing, price: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Status Layanan
                  </label>
                  <select
                    value={editingListing.status}
                    onChange={(e) =>
                      setEditingListing({
                        ...editingListing,
                        status: e.target.value as "Aktif" | "Nonaktif",
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm font-medium text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  >
                    <option value="Aktif">Aktif (Dapat Dipesan)</option>
                    <option value="Nonaktif">Nonaktif (Ditutup Sementara)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Kuota / Kapasitas
                  </label>
                  <input
                    type="text"
                    required
                    value={editingListing.quota}
                    onChange={(e) =>
                      setEditingListing({ ...editingListing, quota: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1a3a34] uppercase tracking-wider mb-1">
                    Deskripsi Singkat
                  </label>
                  <input
                    type="text"
                    value={editingListing.description || ""}
                    onChange={(e) =>
                      setEditingListing({ ...editingListing, description: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>
              </div>

              <CatalogItemsEditor
                category={editingListing.category}
                title={editingListing.title}
                items={editingListing.catalogItems || []}
                onChange={(nextItems) =>
                  setEditingListing({ ...editingListing, catalogItems: nextItems })
                }
              />

              <div className="pt-2 flex items-center justify-between border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => handleDeleteListing(editingListing.id)}
                  className="px-3.5 py-2 rounded-xl text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingListing(null)}
                    className="px-4 py-2 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5] transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-[#c29d59] border border-[#c29d59] text-xs font-bold uppercase tracking-wider transition-all"
                  >
                    Perbarui
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: PENARIKAN DANA (TARIK DANA)                     */}
      {/* ======================================================== */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md bg-white rounded-3xl border border-[#e8e2d9] shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#1a3a34] text-white p-5 flex items-start justify-between border-b border-[#c29d59]/30">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#c29d59] tracking-wider block mb-1">
                  Pencairan Pendapatan
                </span>
                <h3 className="font-newsreader text-xl font-bold">Tarik Saldo Rekening</h3>
              </div>
              <button
                onClick={() => setIsWithdrawModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWithdraw} className="p-5 space-y-4">
              {/* Account Info Box */}
              <div className="p-3.5 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] space-y-1">
                <span className="text-[10.5px] font-semibold text-[#575e5b] uppercase tracking-wider block">
                  Rekening Penerima Terdaftar
                </span>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-sm text-[#1a3a34] block">
                      {business.bank} - {business.accountNumber}
                    </span>
                    <span className="text-xs text-[#575e5b]">a.n. {business.accountHolder}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                    Terverifikasi
                  </span>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-[#1a3a34] uppercase tracking-wider">
                    Nominal Penarikan
                  </label>
                  <span className="text-xs text-[#575e5b]">
                    Maks: <strong>Rp {balance.toLocaleString("id-ID")}</strong>
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-sm text-[#1a3a34]">
                    Rp
                  </span>
                  <input
                    type="number"
                    required
                    min={50000}
                    max={balance}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-sm font-bold text-[#1a3a34] focus:outline-none focus:border-[#c29d59]"
                  />
                </div>
              </div>

              {/* Quick Select Chips */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setWithdrawAmount("1000000")}
                  className="flex-1 py-1 rounded-lg border border-[#e8e2d9] text-[11px] font-medium hover:bg-[#faf8f5]"
                >
                  1 Juta
                </button>
                <button
                  type="button"
                  onClick={() => setWithdrawAmount("2500000")}
                  className="flex-1 py-1 rounded-lg border border-[#e8e2d9] text-[11px] font-medium hover:bg-[#faf8f5]"
                >
                  2.5 Juta
                </button>
                <button
                  type="button"
                  onClick={() => setWithdrawAmount(balance.toString())}
                  className="flex-1 py-1 rounded-lg border border-[#c29d59] bg-[#c29d59]/10 text-[#1a3a34] text-[11px] font-bold"
                >
                  Tarik Semua
                </button>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-snug">
                Pencairan dana langsung diproses melalui transfer kliring {business.bank || "Bank Sumut"} dalam 1x24 jam kerja tanpa biaya admin platform.
              </div>

              {withdrawHistory.length > 0 && (
                <div className="pt-2 border-t border-[#e8e2d9] space-y-1.5">
                  <span className="text-[10.5px] font-bold text-[#575e5b] uppercase tracking-wider block">
                    Riwayat Pengajuan Terakhir ({withdrawHistory.length})
                  </span>
                  <div className="max-h-28 overflow-y-auto space-y-1.5">
                    {withdrawHistory.slice(0, 4).map((wd) => (
                      <div
                        key={wd.id}
                        className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-[#faf8f5] border border-[#e8e2d9]"
                      >
                        <div>
                          <strong className="text-[#1a3a34]">
                            Rp {wd.amount.toLocaleString("id-ID")}
                          </strong>
                          <span className="text-[#575e5b] ml-1.5">
                            ({wd.id})
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            wd.status.toLowerCase().includes("transfer")
                              ? "text-emerald-800 bg-emerald-50 border-emerald-200"
                              : wd.status.toLowerCase().includes("tolak")
                              ? "text-red-700 bg-red-50 border-red-200"
                              : "text-amber-800 bg-amber-50 border-amber-200"
                          }`}
                        >
                          {wd.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isWithdrawing}
                  className="px-5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-sm active:scale-95 disabled:opacity-50"
                >
                  {isWithdrawing ? "Menyimpan..." : "Konfirmasi Tarik Dana"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: PROFIL & FOTO PROPERTI                          */}
      {/* ======================================================== */}
      {isProfileModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsProfileModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col bg-white rounded-3xl border border-[#e8e2d9] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#1a3a34] text-white p-5 flex items-start justify-between border-b border-[#c29d59]/30 shrink-0">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#c29d59] tracking-wider block mb-1">
                  Pengaturan Identitas
                </span>
                <h3 className="font-newsreader text-xl font-bold">Profil & Foto Usaha Mitra</h3>
              </div>
              <button
                type="button"
                aria-label="Tutup modal profil"
                onClick={() => setIsProfileModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[#1a3a34] text-[#c29d59] border border-[#c29d59] flex items-center justify-center font-cinzel text-xl font-bold shadow-sm shrink-0">
                  {business.name
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w: string) => w[0])
                    .join("")
                    .toUpperCase() || "MT"}
                </div>
                <div>
                  <h4 className="font-newsreader text-lg font-bold text-[#1a3a34]">
                    {business.name}
                  </h4>
                  <p className="text-xs text-[#575e5b]">
                    Kode Mitra: <strong>{business.code}</strong> (Mitra Terverifikasi SINDAR TOBA)
                  </p>
                  <span className="text-[10.5px] text-emerald-700 font-semibold mt-0.5 block">
                    Aktif sejak {business.verifiedDate}
                  </span>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#e8e2d9]">
                <div>
                  <label className="text-xs font-semibold text-[#575e5b] block mb-1">
                    Nama Penanggung Jawab
                  </label>
                  <input
                    type="text"
                    required
                    value={editOwner}
                    onChange={(e) => setEditOwner(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#575e5b] block mb-1">
                    Wilayah Operasional
                  </label>
                  <input
                    type="text"
                    required
                    value={editRegency}
                    onChange={(e) => setEditRegency(e.target.value)}
                    placeholder="Contoh: Kabupaten Samosir"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#e8e2d9] bg-[#faf8f5] text-xs sm:text-sm text-[#1a3a34]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-[#1a3a34]">
                      Galeri Foto Properti ({businessGallery.length}/8 Foto)
                    </label>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11px] font-semibold transition-colors">
                      <Upload className="w-3 h-3 text-[#c29d59]" />
                      <span>{isGalleryUploading ? "Mengunggah..." : "Tambah Foto"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleBusinessGalleryUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {businessGallery.length > 0 ? (
                    <div className="grid grid-cols-4 gap-2">
                      {businessGallery.map((photoUrl, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-square rounded-xl overflow-hidden border border-[#e8e2d9] bg-[#faf8f5] group"
                        >
                          <img
                            src={photoUrl}
                            alt={`Foto Properti ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryPhoto(idx)}
                            title="Hapus foto ini"
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 hover:bg-red-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border-2 border-dashed border-[#e8e2d9] bg-[#faf8f5] text-center text-xs text-[#575e5b]">
                      <ImageIcon className="w-6 h-6 mx-auto mb-1 text-[#c29d59]" />
                      <p className="font-medium text-[#1a3a34]">Belum ada foto properti</p>
                      <p className="text-[11px] text-[#575e5b] mt-0.5">
                        Klik &quot;Tambah Foto&quot; di atas untuk mengunggah foto usaha Anda.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5] transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-5 py-2 rounded-full bg-[#1a3a34] text-[#c29d59] border border-[#c29d59] text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  {isSavingProfile ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 5: REKENING BANK MITRA                             */}
      {/* ======================================================== */}
      {isBankModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsBankModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md max-h-[90vh] flex flex-col bg-white rounded-3xl border border-[#e8e2d9] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#1a3a34] text-white p-5 flex items-start justify-between border-b border-[#c29d59]/30 shrink-0">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#c29d59] tracking-wider block mb-1">
                  Rekening Mitra Resmi
                </span>
                <h3 className="font-newsreader text-xl font-bold">
                  Rekening {business.bank || "Bank Sumut"}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup modal rekening"
                onClick={() => setIsBankModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#1a3a34] to-[#122a25] text-white border border-[#c29d59]/40 shadow-md">
                <div className="flex justify-between items-start mb-3">
                  <span className="font-cinzel text-xs font-bold text-[#c29d59] tracking-widest uppercase">
                    {(business.bank || "BANK SUMUT").toUpperCase()}
                  </span>
                  <span className="text-[9.5px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2 py-0.5 rounded-full font-semibold">
                    AKTIF
                  </span>
                </div>
                <div className="font-mono text-base tracking-widest mb-2">
                  {business.accountNumber}
                </div>
                <div className="flex justify-between items-end text-xs">
                  <div>
                    <span className="text-[9px] text-white/60 block uppercase">Pemegang Rekening</span>
                    <span className="font-semibold">{business.accountHolder}</span>
                  </div>
                  <CreditCard className="w-5 h-5 text-[#c29d59]" />
                </div>
              </div>

              <p className="text-xs text-[#575e5b] leading-relaxed">
                Rekening ini terintegrasi dengan sistem pencairan Escrow SINDAR TOBA setelah tiket reservasi tamu tervalidasi di lokasi.
              </p>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setIsBankModalOpen(false)}
                  className="px-5 py-2 rounded-full bg-[#1a3a34] text-white text-xs font-semibold uppercase tracking-wider"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 6: PENGATURAN BARCODE QRIS USAHA MITRA             */}
      {/* ======================================================== */}
      {isQrisModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsQrisModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md max-h-[90vh] flex flex-col bg-white rounded-3xl border border-[#e8e2d9] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#1a3a34] text-white p-5 flex items-start justify-between border-b border-[#c29d59]/30 shrink-0">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#c29d59] tracking-wider block mb-1">
                  Kanal Pembayaran Digital
                </span>
                <h3 className="font-newsreader text-xl font-bold">Barcode QRIS Usaha Mitra</h3>
              </div>
              <button
                type="button"
                aria-label="Tutup modal QRIS"
                onClick={() => setIsQrisModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs leading-relaxed">
                Secara default, platform SINDAR TOBA telah menyediakan <strong>QRIS Standar Nasional (ASPI/BI)</strong> otomatis tanpa biaya langganan payment gateway. Wisatawan dapat langsung scan menggunakan BCA, Mandiri, BRImo, Bank Sumut, GoPay, OVO, atau DANA.
              </div>

              {/* Status QRIS Saat Ini */}
              <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d9] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1a3a34]">Format QRIS Aktif:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {mitraQrisImage ? "QRIS Kustom Mitra" : "QRIS Nasional SINDAR TOBA"}
                  </span>
                </div>

                {mitraQrisImage ? (
                  <div className="space-y-2">
                    <div className="w-40 h-40 mx-auto rounded-xl border border-stone-200 overflow-hidden bg-white p-2">
                      <img
                        src={mitraQrisImage}
                        alt="QRIS Usaha Mitra"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setMitraQrisImage(null);
                        await updateMitraProfileWithSync(business.code, business.name, {
                          qrisImage: null,
                        });
                        showToast("Kembali menggunakan QRIS Standar Nasional SINDAR TOBA.");
                      }}
                      className="text-xs text-red-600 hover:underline block mx-auto font-medium"
                    >
                      Hapus & Reset ke QRIS Nasional Bawaan
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-2 text-xs text-[#575e5b]">
                    <QrCode className="w-12 h-12 text-[#1a3a34] mx-auto mb-1 opacity-70" />
                    <p className="font-semibold text-[#1a3a34]">Menggunakan QRIS Nasional SINDAR TOBA</p>
                    <p className="text-[11px] text-[#575e5b] mt-0.5">
                      NMID: ID1026553447081 • Terhubung Escrow SINDAR TOBA
                    </p>
                  </div>
                )}
              </div>

              {/* Upload QRIS Kustom jika mitra punya cetakan stiker QRIS sendiri */}
              <div className="pt-2 border-t border-[#e8e2d9]">
                <label className="text-xs font-semibold text-[#1a3a34] block mb-1.5">
                  Punya Stiker Barcode QRIS Sendiri (Bank Sumut / BCA / GoPay)?
                </label>
                <PhotoUploadField
                  label="Unggah Foto Barcode QRIS Usaha Anda"
                  folder="qris"
                  showPresets={false}
                  value={mitraQrisImage || ""}
                  onChange={async (val) => {
                    setMitraQrisImage(val);
                    if (val) {
                      await updateMitraProfileWithSync(business.code, business.name, {
                        qrisImage: val,
                      });
                    }
                  }}
                  helperText="Format JPG/PNG foto cetakan QRIS di meja loket atau unduhan dari m-banking."
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#e8e2d9]">
                <button
                  type="button"
                  onClick={() => setIsQrisModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#e8e2d9] text-xs font-semibold text-[#575e5b] hover:bg-[#faf8f5] transition-colors"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQrisModalOpen(false);
                    showToast("Pengaturan Barcode QRIS berhasil disimpan!");
                  }}
                  className="px-5 py-2 rounded-full bg-[#1a3a34] text-[#c29d59] border border-[#c29d59] text-xs font-bold uppercase tracking-wider hover:bg-[#122a25]"
                >
                  Selesai & Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}
