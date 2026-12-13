"use client";

import React, { useEffect, useMemo, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PaymentModal from "@/components/checkout/PaymentModal";
import { fetchItinerariesWithSync, saveItinerariesWithSync } from "@/lib/userData";
import {
  Clock,
  Compass,
  ArrowRight,
  Share2,
  Download,
  Sparkles,
  Car,
  Ship,
  Sun,
  ShieldCheck,
  Utensils,
} from "lucide-react";

interface DayActivity {
  time: string;
  place: string;
  activity: string;
  icon: typeof Compass;
}

interface DayPlan {
  day: string;
  title: string;
  theme: string;
  items: DayActivity[];
}

function buildDynamicDayPlans(daysCount: number, travelStyle: string): {
  plans: DayPlan[];
  routeSummary: string;
} {
  const isKuliner = travelStyle === "kuliner";
  const isAlam = travelStyle === "alam";
  const isPetualangan = travelStyle === "petualangan";
  const isSantai = travelStyle === "santai";

  const day1: DayPlan = isKuliner
    ? {
        day: "Hari ke-1",
        title: "Silangit, Kopi Arabika Lintong & Kuliner Andaliman Balige",
        theme: "Kopi & Rempah Batak",
        items: [
          {
            time: "09:30 WIB",
            place: "Bandara Silangit — Antar-Jemput Traveltoba (WA: 0822-8776-3355)",
            activity: "Penjemputan oleh driver lokal Traveltoba menuju jalur selatan Danau Toba & Humbang Hasundutan.",
            icon: Car,
          },
          {
            time: "11:00 WIB",
            place: "Si Talbak Coffee — Koperasi Kopi Lintong Humbahas",
            activity: "Sesi seduh & cupping Kopi Arabika Lintong langsung bersama pengelola koperasi petani lokal.",
            icon: Utensils,
          },
          {
            time: "13:30 WIB",
            place: "Pizza Andaliman & RM Panca Putra (Balige)",
            activity: "Makan siang olahan rempah andaliman, Ikan Mas Arsik, serta berbelanja oleh-oleh di Batikta / BOAN Toba.",
            icon: Sparkles,
          },
          {
            time: "17:30 WIB",
            place: "Check-in Sinok Homestay / Amir Hakim Homestay",
            activity: "Istirahat sore menikmati ketenangan pesisir Danau Toba lengkap dengan hidangan malam rumahan.",
            icon: Ship,
          },
        ],
      }
    : isAlam || isPetualangan
    ? {
        day: "Hari ke-1",
        title: "Sipinsur, Lembah Bakkara & Panorama Punggung Kaldera Tele",
        theme: "Geosite & Trekking Alam",
        items: [
          {
            time: "09:00 WIB",
            place: "Bandara Silangit — Penjemputan Traveltoba",
            activity: "Perjalanan darat menuju dataran tinggi Geosite Sipinsur dan Lembah Bakkara dengan driver berpengalaman.",
            icon: Car,
          },
          {
            time: "11:00 WIB",
            place: "Geosite Sipinsur & Mata Air Aek Sipangolu (Bakkara)",
            activity: "Menikmati lanskap hutan pinus menghadap Pulau Sibandang dan air jernih bersejarah di Lembah Bakkara.",
            icon: Compass,
          },
          {
            time: "15:30 WIB",
            place: "Air Terjun Efrata & Savana Bukit Holbung (Harian)",
            activity: isPetualangan
              ? "Trekking menyusuri Air Terjun Efrata lalu mendaki bukit savana 360° Bukit Holbung menjelang matahari terbenam."
              : "Bersantai memandangi lembah Air Terjun Efrata dan hamparan bukit hijau Bukit Holbung di tepi barat Samosir.",
            icon: Sun,
          },
          {
            time: "18:30 WIB",
            place: "Check-in Homestay Dolok Pottas / Rumah Sopo Simarmata",
            activity: "Bermalam di akomodasi lokal Desa Wisata Hariara Pohan lengkap dengan sarapan hangat warga.",
            icon: Ship,
          },
        ],
      }
    : {
        day: "Hari ke-1",
        title: isSantai
          ? "Penyambutan Silangit, Aek Rangat & Retret Tepi Danau"
          : "Penyambutan Silangit, Tele & Savana Bukit Holbung",
        theme: isSantai ? "Kedatangan & Relaksasi" : "Kedatangan & Sunset",
        items: [
          {
            time: "09:30 WIB",
            place: "Bandara Silangit — Antar-Jemput Traveltoba (WA: 0822-8776-3355)",
            activity: "Penjemputan oleh driver lokal Traveltoba menuju kawasan Pulau Samosir via jalur panorama Tele.",
            icon: Car,
          },
          {
            time: "12:00 WIB",
            place: "Menara Pandang Tele & Pemandian Air Panas Aek Rangat",
            activity: "Istirahat di punggung kaldera barat melihat panorama Samosir dan berendam belerang alami Aek Rangat.",
            icon: Compass,
          },
          {
            time: "15:30 WIB",
            place: isSantai
              ? "Tepi Coffee Pangururan & Pantai Pasir Putih Parbaba"
              : "Bukit Holbung & Air Terjun Efrata (Kec. Harian)",
            activity: isSantai
              ? "Menikmati seduhan kopi lokal sambil bersantai menatap senja di tepian Danau Toba yang tenang."
              : "Menikmati air terjun Efrata di Sosor Dolok lalu trekking savana 360° Bukit Holbung untuk sunset kaldera.",
            icon: Sun,
          },
          {
            time: "18:30 WIB",
            place: "Check-in Amir Hakim Homestay / Rumah Sopo Simarmata (Hariara Pohan)",
            activity: "Bermalam di Rumah Bolon / Sopo tradisional Desa Wisata Hariara Pohan lengkap dengan sarapan warga.",
            icon: Ship,
          },
        ],
      };

  const day2Extended: DayPlan = isKuliner
    ? {
        day: "Hari ke-2",
        title: "Wisata Bagot Parlondut, Edukasi Dali ni Horbo & Tuktuk Siadong",
        theme: "Kuliner Tradisional & Desa Wisata",
        items: [
          {
            time: "08:30 WIB",
            place: "Desa Wisata Huta Tinggi — Edukasi Susu Kerbau Dali ni Horbo",
            activity: "Mencicipi olahan keju tradisional Dali ni Horbo langsung bersama peternak lokal kaki Gunung Pusuk Buhit.",
            icon: Sparkles,
          },
          {
            time: "11:30 WIB",
            place: "Wisata Bagot Parlondut & Palito Coffee Pangururan",
            activity: "Menikmati air nira segar (bagot) langsung dari sadapan aren, Ayam Napinadar, dan kopi Pangururan.",
            icon: Utensils,
          },
          {
            time: "15:00 WIB",
            place: "Tuktuk Siadong & Kampung Ulos Huta Raja",
            activity: "Kuliner malam khas Samosir di kawasan Tuktuk Siadong sekaligus melihat motif tenun Ulos gedogan.",
            icon: Compass,
          },
        ],
      }
    : isPetualangan
    ? {
        day: "Hari ke-2",
        title: "Pendakian Pusuk Buhit, Sewa Motor Samosir & Eksplorasi Tuktuk",
        theme: "Pendakian & Touring Lingkar Samosir",
        items: [
          {
            time: "05:30 WIB",
            place: "Pendakian Gunung Pusuk Buhit bersama Guide Lorista Limbong",
            activity: "Trekking pagi menyusuri punggungan sakral Gunung Pusuk Buhit (1.972 mdpl) dengan pemandangan danau luas.",
            icon: Sun,
          },
          {
            time: "12:30 WIB",
            place: "Annas Rental Motor / Sidabutar Rental (Tuktuk – Tomok)",
            activity: "Tur santai sore hari menyusuri jalan lingkar Samosir melewati pantai pasir putih Parbaba dan Batu Hobon.",
            icon: Car,
          },
          {
            time: "16:30 WIB",
            place: "Huta Siallagan & Tanjung Tuktuk Siadong",
            activity: "Menyaksikan situs batu persidangan purba Huta Siallagan sebelum bersantap malam di pesisir Tuktuk.",
            icon: Compass,
          },
        ],
      }
    : {
        day: "Hari ke-2",
        title: "Warisan Huta Siallagan, Tenun Ulos & Edukasi Huta Tinggi",
        theme: "Desa Wisata & Budaya",
        items: [
          {
            time: "08:30 WIB",
            place: "Desa Wisata Tomok & Huta Siallagan (Ambarita)",
            activity: "Mengunjungi Makam Batu Raja Sidabutar, Patung Sigale-gale, serta situs batu persidangan purba Huta Siallagan.",
            icon: Compass,
          },
          {
            time: "11:00 WIB",
            place: "Kampung Ulos Huta Raja & Ulos Harungguan (Pangururan)",
            activity: "Melihat tenun gedogan di Lumban Suhi-Suhi dan karya diversifikasi ulos Kelompok Harungguan.",
            icon: Sparkles,
          },
          {
            time: "13:30 WIB",
            place: "Wisata Bagot Parlondut / Palito Coffee & Resto Pangururan",
            activity: "Makan siang Ayam Napinadar bumbu andaliman, air nira (bagot) segar, atau sajian kopi lokal Samosir.",
            icon: Utensils,
          },
          {
            time: "16:00 WIB",
            place: "Desa Wisata Huta Tinggi — Edukasi Keju Dali ni Horbo",
            activity: "Mengikuti wisata edukasi memerah susu kerbau & membuat keju tradisional Dali ni Horbo di kaki Pusuk Buhit.",
            icon: Sun,
          },
        ],
      };

  const dayLastShortOrDay3: DayPlan = {
    day: daysCount === 2 ? "Hari ke-2" : "Hari ke-3",
    title:
      daysCount === 2
        ? "Huta Siallagan, Tenun Ulos, Oleh-Oleh Balige & Bandara Silangit"
        : "Pelayaran Danau Toba, Kopi Lintong & Oleh-oleh Balige",
    theme: daysCount === 2 ? "Budaya & Kepulangan" : "Danau & Balige",
    items: [
      {
        time: "08:00 WIB",
        place:
          daysCount === 2
            ? "Huta Siallagan & Kampung Ulos Huta Raja"
            : "Pravda Holidays / Speedboat Lake Toba 999 (Parapat – Situmurun)",
        activity:
          daysCount === 2
            ? "Mengenal warisan budaya Batak dan proses tenun ulos tradisional langsung bersama pengrajin lokal."
            : "Charter kapal wisata kayu atau speedboat privat menuju Batu Gantung dan Air Terjun 7 Tingkat Situmurun.",
        icon: Ship,
      },
      {
        time: "12:00 WIB",
        place: "Pizza Andaliman & Batikta / BOAN Pusat Oleh-Oleh Balige",
        activity:
          "Makan siang Pizza Andaliman di Jl. Tarutung dan belanja oleh-oleh Bolu Gulung Hutanta, Sasagun, Tipa-tipa, serta Batik Gorga.",
        icon: Sparkles,
      },
      {
        time: "14:30 WIB",
        place: "Si Talbak Coffee (Koperasi Kopi Lintong) & Bandara Silangit",
        activity:
          "Cicipi & beli Kopi Arabika Lintong sebelum diantar menuju Bandara Internasional Silangit (DTB).",
        icon: Car,
      },
    ],
  };

  const day4: DayPlan = {
    day: "Hari ke-4",
    title: isAlam || isPetualangan
      ? "Bukit Sibea-bea, Air Terjun Sipiso-piso & Tao Silalahi Dairi"
      : "Desa Wisata Meat, Sibea-bea & Pesisir Utara Tao Silalahi",
    theme: "Kaldera Barat & Utara",
    items: [
      {
        time: "08:30 WIB",
        place: "Bukit Sibea-bea (Harian) & Desa Wisata Meat (Tampahan)",
        activity: "Menyusuri jalan berkelok ikon Bukit Sibea-bea sebelum berkunjung ke lembah tenun ulos Desa Wisata Meat.",
        icon: Compass,
      },
      {
        time: "12:30 WIB",
        place: "Vhi Vhi Resto Terapung Tongging & Air Terjun Sipiso-piso",
        activity: "Santap siang Nila Arsik terapung di Tongging lalu menyaksikan air terjun tertinggi Danau Toba setinggi 120 meter.",
        icon: Utensils,
      },
      {
        time: "16:30 WIB",
        place: "Tao Silalahi Dairi & Ecovillage Silimalombu",
        activity: isSantai
          ? "Menikmati ketenangan pesisir Tao Silalahi yang jernih serta bermalam di homestay ramah lingkungan tepi danau."
          : "Eksplorasi pesisir Tao Silalahi di sisi utara kaldera sebelum beristirahat di akomodasi pesisir.",
        icon: Sun,
      },
    ],
  };

  const day5: DayPlan = {
    day: "Hari ke-5",
    title: "Taman Eden 100, Museum TB Silalahi Center & Kepulangan Silangit",
    theme: "Konservasi, Sejarah & Kepulangan",
    items: [
      {
        time: "08:30 WIB",
        place: "Taman Eden 100 (Lumban Julu) & Desa Wisata Sigapiton",
        activity: "Berjalan santai di hutan konservasi anggrek & buah andaliman Taman Eden 100 atau menikmati lanskap lembah Sigapiton.",
        icon: Sun,
      },
      {
        time: "12:00 WIB",
        place: "Museum Batak TB Silalahi Center & Piltik Coffee Siborong-borong",
        activity: "Menutup perjalanan dengan wisata sejarah Batak di Balige dan singgah ngopi di Piltik Coffee menuju Bandara Silangit.",
        icon: Compass,
      },
      {
        time: "15:30 WIB",
        place: "Pengantaran Akhir ke Bandara Silangit (DTB) — Traveltoba",
        activity: "Check-out dan pengantaran tepat waktu ke terminal keberangkatan Bandara Internasional Silangit.",
        icon: Car,
      },
    ],
  };

  if (daysCount === 2) {
    return {
      plans: [day1, dayLastShortOrDay3],
      routeSummary: isKuliner
        ? "Silangit → Lintong → Balige → Samosir → Silangit"
        : "Silangit → Bakkara / Tele → Samosir → Balige → Silangit",
    };
  }
  if (daysCount === 3) {
    return {
      plans: [day1, day2Extended, dayLastShortOrDay3],
      routeSummary: "Silangit → Tele → Samosir → Parapat / Situmurun → Balige → Silangit",
    };
  }
  if (daysCount === 4) {
    return {
      plans: [day1, day2Extended, day4, dayLastShortOrDay3],
      routeSummary: "Silangit → Samosir → Sibea-bea → Tongging & Silalahi → Balige → Silangit",
    };
  }
  return {
    plans: [day1, day2Extended, day4, { ...dayLastShortOrDay3, day: "Hari ke-3" }, day5].map((p, idx) => ({
      ...p,
      day: `Hari ke-${idx + 1}`,
    })),
    routeSummary: "Silangit → Tele → Samosir → Situmurun → Tongging → Taman Eden → Balige → Silangit",
  };
}

export default function RencanaPerjalananPage() {
  const [duration, setDuration] = useState("3D2N");
  const [travelStyle, setTravelStyle] = useState("budaya");
  const [groupType, setGroupType] = useState("pasangan");
  const [budgetLevel, setBudgetLevel] = useState("nyaman");
  const [customBudgetInput, setCustomBudgetInput] = useState("2500000");
  const [activePresetLabel, setActivePresetLabel] = useState<string | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [plannerToast, setPlannerToast] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const preset = (params.get("preset") || "").toLowerCase().trim();
    if (preset === "3d2n-samosir") {
      setDuration("3D2N");
      setTravelStyle("budaya");
      setActivePresetLabel("Desa Wisata Samosir, Tenun Ulos & Savana Holbung (3D2N)");
    } else if (preset === "2d1n-bakkara") {
      setDuration("2D1N");
      setTravelStyle("alam");
      setActivePresetLabel("Lembah Bakkara, Kopi Lintong & Kuliner Andaliman Balige (2D1N)");
    }
  }, []);

  const showPlannerToast = (msg: string) => {
    setPlannerToast(msg);
    setTimeout(() => setPlannerToast(null), 4000);
  };

  const daysMap: Record<string, number> = {
    "2D1N": 2,
    "3D2N": 3,
    "4D3N": 4,
    "5D4N": 5,
  };
  const participantsMap: Record<string, number> = {
    solo: 1,
    pasangan: 2,
    keluarga: 4,
    rombongan: 8,
  };
  const tierMultiplierMap: Record<string, number> = {
    hemat: 0.72,
    nyaman: 1,
    premium: 1.48,
    kustom: 1,
  };
  const styleLabelMap: Record<string, string> = {
    budaya: "Budaya & Adat",
    alam: "Alam & Bukit",
    petualangan: "Petualangan",
    kuliner: "Kuliner Khas",
    santai: "Santai & Danau",
  };

  const daysCount = daysMap[duration] || 3;
  const nightsCount = Math.max(1, daysCount - 1);
  const participantsCount = participantsMap[groupType] || 2;
  const tierMultiplier = tierMultiplierMap[budgetLevel] || 1;
  const geositeCount = daysCount * 2;

  const baseTicketCost = daysCount * 30000 * participantsCount;
  const baseTransportCost =
    Math.round((daysCount * 550000 * (participantsCount > 5 ? 1.45 : 1) * tierMultiplier) / 10000) * 10000;
  const baseStayCost =
    Math.round((nightsCount * Math.ceil(participantsCount / 2) * 450000 * tierMultiplier) / 10000) * 10000;
  const baseExperienceCost =
    Math.round((125000 * participantsCount * (tierMultiplier > 1 ? 1.15 : 1)) / 5000) * 5000;
  const baseGuideCost =
    Math.round((daysCount * 100000 * (budgetLevel === "hemat" ? 0.7 : 1)) / 10000) * 10000;

  const baseSum = baseTicketCost + baseTransportCost + baseStayCost + baseExperienceCost + baseGuideCost;
  const parsedCustomBudget = parseInt(customBudgetInput.replace(/\D/g, ""), 10) || 0;
  const useCustomTarget = budgetLevel === "kustom" && parsedCustomBudget >= 250000;
  const customFactor = useCustomTarget && baseSum > 0 ? parsedCustomBudget / baseSum : 1;

  const ticketCost = useCustomTarget ? Math.round((baseTicketCost * customFactor) / 5000) * 5000 : baseTicketCost;
  const transportCost = useCustomTarget ? Math.round((baseTransportCost * customFactor) / 10000) * 10000 : baseTransportCost;
  const stayCost = useCustomTarget ? Math.round((baseStayCost * customFactor) / 10000) * 10000 : baseStayCost;
  const experienceCost = useCustomTarget ? Math.round((baseExperienceCost * customFactor) / 5000) * 5000 : baseExperienceCost;
  const guideCost = useCustomTarget
    ? Math.max(0, parsedCustomBudget - ticketCost - transportCost - stayCost - experienceCost)
    : baseGuideCost;

  const totalEstimatedCost = ticketCost + transportCost + stayCost + experienceCost + guideCost;
  const perPersonEstimatedCost = Math.round(totalEstimatedCost / participantsCount);

  const { plans: dayPlans, routeSummary } = useMemo(
    () => buildDynamicDayPlans(daysCount, travelStyle),
    [daysCount, travelStyle]
  );

  const handleSaveAndShareItinerary = async () => {
    const itineraryId = `itinerary-${duration.toLowerCase()}-${travelStyle}-${groupType}`;
    const styleTitle = styleLabelMap[travelStyle] || "Eksplorasi Kaldera";
    const newItinerary = {
      id: itineraryId,
      duration,
      title: `Rute Kaldera Toba: ${styleTitle}`,
      route: routeSummary,
      estimatedCost: `Rp ${totalEstimatedCost.toLocaleString("id-ID")}`,
    };

    if (typeof window !== "undefined") {
      try {
        const list = await fetchItinerariesWithSync();
        const filtered = list.filter((it: any) => it.id !== itineraryId);
        await saveItinerariesWithSync([newItinerary, ...filtered]);
      } catch (err) {
        console.error(err);
      }

      const shareUrl = window.location.href;
      try {
        if (navigator.share) {
          await navigator.share({
            title: `${newItinerary.title} (${duration}) — SINDAR TOBA`,
            url: shareUrl,
          });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareUrl);
        }
      } catch {
        // Ignore clipboard/share cancel
      }
    }

    showPlannerToast("Itinerary disimpan ke Dashboard (Itinerary Saya) & tautan siap dibagikan!");
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#faf8f5]">
      <Navbar />

      <main className="flex-grow pb-28 lg:pb-12">
        {/* Header Container */}
        <section className="bg-[#1a3a34] text-white pt-12 pb-16 sm:pt-16 sm:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#c29d59]/30 relative overflow-hidden">
          <div className="max-w-[1280px] mx-auto relative z-10 flex flex-col items-center text-center">
            <span className="font-cinzel text-[10.5px] sm:text-[11px] font-semibold text-[#c29d59] tracking-[2px] sm:tracking-[2.75px] uppercase mb-2 sm:mb-3">
              Perencana Perjalanan Cerdas
            </span>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-newsreader font-normal text-white max-w-3xl leading-tight mb-3 sm:mb-4">
              Susun Itinerary Impian Kawasan Danau Toba
            </h1>
            <p className="text-white/80 text-[13px] sm:text-[15px] max-w-2xl leading-relaxed px-2">
              Atur durasi hari, gaya liburan, dan anggaran Anda. Sistem secara otomatis menyusun rute paling efisien yang terhubung dengan geosite resmi dan mitra lokal.
            </p>
          </div>
        </section>

        {/* Preferences Customizer Module */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 relative z-20">
          <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-7 shadow-lg space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#e8e2d9]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#c29d59]" />
                <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#1a3a34] uppercase tracking-wide">
                  Parameter Perjalanan Anda
                </h3>
              </div>

              {activePresetLabel && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                  Preset Rute: {activePresetLabel}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* Duration */}
              <div>
                <label className="text-[10.5px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Durasi Liburan:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {["2D1N", "3D2N", "4D3N", "5D4N"].map((d) => (
                    <button
                      type="button"
                      key={d}
                      onClick={() => {
                        setDuration(d);
                        setActivePresetLabel(null);
                      }}
                      className={`py-2 px-3 rounded-xl text-[12px] font-semibold transition-all border active:scale-95 ${
                        duration === d
                          ? "bg-[#1a3a34] text-white border-[#1a3a34] shadow-sm"
                          : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9] hover:border-[#1a3a34]"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Travel Style */}
              <div>
                <label className="text-[10.5px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Gaya Perjalanan:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "budaya", label: "Budaya & Adat" },
                    { id: "alam", label: "Alam & Bukit" },
                    { id: "petualangan", label: "Petualangan" },
                    { id: "kuliner", label: "Kuliner Khas" },
                    { id: "santai", label: "Santai & Danau" },
                  ].map((s, idx) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => {
                        setTravelStyle(s.id);
                        setActivePresetLabel(null);
                      }}
                      className={`py-2 px-2 rounded-xl text-[11px] font-semibold transition-all border text-center truncate active:scale-95 ${
                        idx === 4 ? "col-span-2" : ""
                      } ${
                        travelStyle === s.id
                          ? "bg-[#1a3a34] text-white border-[#1a3a34] shadow-sm"
                          : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9] hover:border-[#1a3a34]"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Group Type */}
              <div>
                <label className="text-[10.5px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Jumlah Wisatawan:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "solo", label: "Solo Traveler" },
                    { id: "pasangan", label: "Pasangan (2)" },
                    { id: "keluarga", label: "Keluarga (3-5)" },
                    { id: "rombongan", label: "Rombongan" },
                  ].map((g) => (
                    <button
                      type="button"
                      key={g.id}
                      onClick={() => setGroupType(g.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-semibold transition-all border text-center truncate active:scale-95 ${
                        groupType === g.id
                          ? "bg-[#1a3a34] text-white border-[#1a3a34] shadow-sm"
                          : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9] hover:border-[#1a3a34]"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Budget */}
              <div>
                <label className="text-[10.5px] font-bold text-[#575e5b] uppercase tracking-wider block mb-1.5">
                  Kategori Anggaran:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "hemat", label: "Hemat / Ransel" },
                    { id: "nyaman", label: "Nyaman & Asri" },
                    { id: "premium", label: "Eksklusif" },
                    { id: "kustom", label: "Custom" },
                  ].map((b) => (
                    <button
                      type="button"
                      key={b.id}
                      onClick={() => setBudgetLevel(b.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-semibold transition-all border text-center truncate active:scale-95 ${
                        budgetLevel === b.id
                          ? "bg-[#1a3a34] text-white border-[#1a3a34] shadow-sm"
                          : "bg-[#faf8f5] text-[#575e5b] border-[#e8e2d9] hover:border-[#1a3a34]"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                {budgetLevel === "kustom" && (
                  <div className="mt-2.5">
                    <label
                      htmlFor="custom-budget-input"
                      className="text-[10px] font-semibold text-[#575e5b] block mb-1"
                    >
                      Target Total Anggaran (min. Rp 250.000):
                    </label>
                    <input
                      id="custom-budget-input"
                      type="number"
                      min={250000}
                      step={50000}
                      value={customBudgetInput}
                      onChange={(e) => setCustomBudgetInput(e.target.value)}
                      placeholder="Contoh: 2500000"
                      className="w-full px-3 py-2 rounded-xl bg-[#faf8f5] border border-[#c29d59] text-[12px] font-semibold text-[#1a3a34] focus:outline-none focus:border-[#1a3a34]"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Main Two-Column Layout */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 sm:gap-10 items-start">
            {/* Left Column: Timeline */}
            <div className="lg:col-span-2 space-y-6 sm:space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e8e2d9]">
                <div>
                  <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34]">
                    Rincian Jadwal Perjalanan ({duration} • {styleLabelMap[travelStyle] || "Kaldera"})
                  </h3>
                  <p className="text-[12.5px] sm:text-[13px] text-[#575e5b]">
                    Rute rekomendasi: {routeSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveAndShareItinerary}
                  className="self-start sm:self-auto flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#e8e2d9] bg-white text-[11.5px] font-semibold text-[#1a3a34] hover:bg-[#1a3a34] hover:text-white transition-colors active:scale-95"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Simpan & Bagikan</span>
                </button>
              </div>

              {/* Day-by-Day Accordion / Timeline */}
              <div className="space-y-5 sm:space-y-6">
                {dayPlans.map((day, dIdx) => (
                  <div
                    key={`${duration}-${travelStyle}-${dIdx}`}
                    className="bg-white border border-[#e8e2d9] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e8e2d9]/60">
                      <div>
                        <span className="font-cinzel text-[11px] font-bold text-[#b8653a] uppercase tracking-wider block">
                          {day.day}
                        </span>
                        <h4 className="font-newsreader text-base sm:text-lg font-semibold text-[#1a3a34]">
                          {day.title}
                        </h4>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#faf8f5] text-[10.5px] font-medium text-[#575e5b] border border-[#e8e2d9]">
                        {day.theme}
                      </span>
                    </div>

                    <div className="space-y-4 relative pl-5 sm:pl-6 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#c29d59]/40">
                      {day.items.map((item, iIdx) => {
                        return (
                          <div key={iIdx} className="relative flex items-start gap-3 sm:gap-4">
                            <div className="absolute -left-5 sm:-left-6 top-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#1a3a34] border-2 border-white flex items-center justify-center shadow-sm">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#c29d59]" />
                            </div>
                            <div className="flex-grow">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11.5px] sm:text-[12px] font-bold text-[#b8653a]">
                                <Clock className="w-3 h-3 text-[#c29d59]" />
                                <span>{item.time}</span>
                                <span className="text-[#575e5b] font-normal">• {item.place}</span>
                              </div>
                              <p className="text-[12.5px] sm:text-[13px] text-[#2c3531] mt-0.5 leading-relaxed">
                                {item.activity}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Sticky Summary & Cost Estimator Card */}
            <div className="bg-white border border-[#e8e2d9] rounded-3xl p-5 sm:p-6 shadow-xl text-[#1a3a34] lg:sticky lg:top-28">
              <span className="font-cinzel text-[10.5px] font-bold text-[#c29d59] tracking-wider uppercase block mb-1">
                Kalkulasi Perkiraan Biaya
              </span>
              <h3 className="font-newsreader text-xl sm:text-2xl font-semibold text-[#1a3a34] mb-3.5">
                Ringkasan Paket Perjalanan
              </h3>

              <div className="space-y-2.5 py-3 border-t border-b border-[#e8e2d9] text-[12px] text-[#575e5b]">
                <div className="flex justify-between">
                  <span>Tiket Masuk {geositeCount} Geosite & Cagar ({participantsCount} org)</span>
                  <span className="font-semibold text-[#1a3a34]">Rp {ticketCost.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex justify-between">
                  <span>Sewa Mobil + Driver + BBM ({daysCount} Hari)</span>
                  <span className="font-semibold text-[#1a3a34]">Rp {transportCost.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    {budgetLevel === "premium" ? "Resort / Villa Danau" : "Homestay Tradisional"} ({nightsCount} Malam)
                  </span>
                  <span className="font-semibold text-[#1a3a34]">Rp {stayCost.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tur Perahu Solu Bolon & Pengalaman Lokal</span>
                  <span className="font-semibold text-[#1a3a34]">Rp {experienceCost.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pemandu Cerita Adat Lokal ({daysCount} Hari)</span>
                  <span className="font-semibold text-[#1a3a34]">Rp {guideCost.toLocaleString("id-ID")}</span>
                </div>

                <div className="pt-3 border-t border-[#e8e2d9]/60 flex justify-between items-baseline text-[13px] sm:text-[14px] font-bold text-[#1a3a34]">
                  <span>Total Estimasi</span>
                  <div className="text-right">
                    <span className="font-cinzel text-lg sm:text-xl text-[#1a3a34] block">
                      Rp {totalEstimatedCost.toLocaleString("id-ID")}
                    </span>
                    <span className="text-[10px] text-[#575e5b] font-normal">
                      (± Rp {perPersonEstimatedCost.toLocaleString("id-ID")} / orang untuk {participantsCount} peserta)
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="w-full py-3 sm:py-3.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white font-semibold text-[12.5px] uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <span>Pesan Semua Paket</span>
                  <ArrowRight className="w-4 h-4 text-[#c29d59]" />
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 sm:py-3 rounded-full border border-[#e8e2d9] hover:border-[#1a3a34] bg-[#faf8f5] text-[#1a3a34] font-semibold text-[11.5px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2 active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Cetak / Simpan PDF</span>
                </button>
              </div>

              <div className="mt-4 pt-3.5 border-t border-[#e8e2d9]/60 flex items-center gap-2 text-[11px] text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Rute terkurasi SINDAR TOBA &amp; didampingi mitra lokal</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Mobile Floating Bottom Booking Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e8e2d9] pt-3.5 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 lg:hidden shadow-lg">
        <div className="min-w-0">
          <span className="text-[10px] text-[#575e5b] block">Estimasi Paket ({duration})</span>
          <span className="font-cinzel text-base sm:text-lg font-bold text-[#1a3a34] truncate block">
            Rp {totalEstimatedCost.toLocaleString("id-ID")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsPaymentModalOpen(true)}
          className="px-5 sm:px-6 py-2.5 rounded-full bg-[#1a3a34] hover:bg-[#122a25] text-white text-[11.5px] sm:text-[12px] font-semibold uppercase tracking-wider shadow-sm flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <span>Pesan Sekarang</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#c29d59]" />
        </button>
      </div>

      {plannerToast && (
        <div className="fixed bottom-24 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-[#1a3a34] text-white px-4 py-3 rounded-xl shadow-lg border border-[#c5a059]/40 flex items-center gap-2.5 text-[12px] font-medium sm:max-w-sm">
          <Sparkles className="w-4 h-4 text-[#c5a059] shrink-0" />
          <span>{plannerToast}</span>
        </div>
      )}

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        item={{
          id: `itinerary-${duration.toLowerCase()}-${travelStyle}`,
          title: `Paket Itinerary Kaldera Toba (${duration} • ${styleLabelMap[travelStyle] || "Kaldera"})`,
          geositeLabel: "Paket Wisata Terpadu",
          visitDate: new Date().toISOString().split("T")[0],
          visitTime: `${duration} • ${styleLabelMap[travelStyle] || "Fleksibel"}`,
          visitorsCount: participantsCount,
          visitorsLabel: `${participantsCount} Peserta`,
          addons: [
            `${geositeCount} Geosite`,
            `Transportasi + Driver ${daysCount} Hari`,
            `Akomodasi ${nightsCount} Malam`,
            "Tur Solu Bolon & Pemandu",
          ],
          totalAmount: totalEstimatedCost,
          location: "Kawasan Kaldera Danau Toba",
          organizerName: "Concierge Resmi SINDAR TOBA",
          organizerPhone: "6281373517459",
        }}
      />

      <Footer />
    </div>
  );
}
