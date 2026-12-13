import type { CheckoutItem } from "@/components/checkout/PaymentModal";
import type {
  PartnerCatalogItem,
  PartnerCatalogResolved,
} from "./partnerCatalog";

export interface PartnerBookingState {
  selectedDate: string;
  // Multi-item quantities (umkm, kuliner)
  quantities: Record<string, number>;
  // Single-select state (rental_mobil, rental_motor, wisata, homestay, aktivitas)
  selectedItemId: string;
  unitCount: number;
  durationCount: number;
  serviceOption: string; // e.g., "Makan di Tempat" | "Bungkus / Bawa Pulang"
  addons: {
    ulos: boolean;
    guide: boolean;
  };
}

export interface ComputedBookingLine {
  id: string;
  name: string;
  qty: number;
  duration: number;
  unitPrice: number;
  unitLabel: string;
  durationLabel?: string;
  subtotal: number;
}

export interface ComputedPartnerBooking {
  isMultiMode: boolean;
  lines: ComputedBookingLine[];
  activeSingleItem: PartnerCatalogItem | null;
  totalQty: number;
  addonsTotal: number;
  totalPrice: number;
  hasSelection: boolean;
  summaryShortLabel: string;
  addonsDescriptions: string[];
  visitTimeLabel: string;
  visitorsLabel: string;
  checkoutItem: CheckoutItem;
}

export const ULOS_ADDON_PRICE = 25000;
export const GUIDE_ADDON_PRICE = 75000;

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createInitialBookingState(
  catalog: PartnerCatalogResolved
): PartnerBookingState {
  const firstItem = catalog.items[0];
  const quantities: Record<string, number> = {};
  if (catalog.meta.selectionMode === "multi" && firstItem) {
    quantities[firstItem.id] = 1;
  }

  return {
    selectedDate: getLocalTodayIso(),
    quantities,
    selectedItemId: firstItem?.id || "",
    unitCount: 1,
    durationCount: 1,
    serviceOption:
      catalog.meta.kind === "kuliner" ? "Makan di Tempat" : "",
    addons: {
      ulos: false,
      guide: false,
    },
  };
}

export function computePartnerBooking(params: {
  catalog: PartnerCatalogResolved;
  state: PartnerBookingState;
  partnerId: string;
  partnerTitle: string;
  badge: string;
  location: string;
  manager: string;
  phone: string;
  defaultHours?: string;
  mitraCode?: string;
}): ComputedPartnerBooking {
  const { catalog, state } = params;
  const isMultiMode = catalog.meta.selectionMode === "multi";
  const lines: ComputedBookingLine[] = [];

  let baseTotal = 0;
  let totalQty = 0;
  let activeSingleItem: PartnerCatalogItem | null = null;

  if (isMultiMode) {
    for (const item of catalog.items) {
      const qty = Math.max(0, state.quantities[item.id] || 0);
      if (qty <= 0) continue;
      const subtotal = item.price * qty;
      baseTotal += subtotal;
      totalQty += qty;
      lines.push({
        id: item.id,
        name: item.name,
        qty,
        duration: 1,
        unitPrice: item.price,
        unitLabel: item.unit,
        subtotal,
      });
    }
  } else {
    activeSingleItem =
      catalog.items.find((i) => i.id === state.selectedItemId) ||
      catalog.items[0] ||
      null;
    if (activeSingleItem) {
      const qty = Math.max(1, state.unitCount);
      const duration = activeSingleItem.supportsDuration
        ? Math.max(1, state.durationCount)
        : 1;
      const subtotal = activeSingleItem.price * qty * duration;
      baseTotal = subtotal;
      totalQty = qty;
      lines.push({
        id: activeSingleItem.id,
        name: activeSingleItem.name,
        qty,
        duration,
        unitPrice: activeSingleItem.price,
        unitLabel: activeSingleItem.unit,
        durationLabel: activeSingleItem.durationLabel,
        subtotal,
      });
    }
  }

  const effectiveUlos = Boolean(catalog.meta.supportsTourismAddons && state.addons.ulos);
  const effectiveGuide = Boolean(catalog.meta.supportsTourismAddons && state.addons.guide);
  const ulosMultiplier = Math.max(1, totalQty);
  const addonsTotal =
    (effectiveUlos ? ULOS_ADDON_PRICE * ulosMultiplier : 0) +
    (effectiveGuide ? GUIDE_ADDON_PRICE : 0);

  const totalPrice = baseTotal + addonsTotal;
  const hasSelection = lines.length > 0;

  const addonsDescriptions: string[] = [];
  if (isMultiMode) {
    for (const ln of lines) {
      addonsDescriptions.push(
        `${ln.qty}x ${ln.name} (Rp ${ln.subtotal.toLocaleString("id-ID")})`
      );
    }
    if (catalog.meta.supportsServiceType && state.serviceOption) {
      addonsDescriptions.push(`Penyajian: ${state.serviceOption}`);
    }
  } else if (activeSingleItem) {
    if (activeSingleItem.supportsDuration) {
      addonsDescriptions.push(
        `Pilihan: ${activeSingleItem.name} (${Math.max(1, state.durationCount)} ${
          activeSingleItem.durationLabel || "Hari"
        })`
      );
    } else {
      addonsDescriptions.push(`Pilihan: ${activeSingleItem.name}`);
    }
  }

  if (effectiveUlos) addonsDescriptions.push("Sewa Kain Ulos Tradisional");
  if (effectiveGuide) addonsDescriptions.push("Pemandu Cerita Adat Lokal");

  let visitTimeLabel = params.defaultHours || "08:00 - 17:00 WIB";
  if (catalog.meta.kind === "rental_mobil" || catalog.meta.kind === "rental_motor") {
    visitTimeLabel =
      activeSingleItem?.supportsDuration
        ? `Durasi ${Math.max(1, state.durationCount)} ${
            activeSingleItem.durationLabel || "Hari"
          }`
        : "Sesuai Jadwal Rute";
  } else if (catalog.meta.kind === "homestay") {
    visitTimeLabel = `${Math.max(1, state.durationCount)} Malam • Check-in 14.00 WIB`;
  } else if (catalog.meta.kind === "umkm") {
    visitTimeLabel = "Pesanan Produk UMKM";
  } else if (catalog.meta.kind === "kuliner") {
    visitTimeLabel = state.serviceOption || "Makan di Tempat";
  }

  let visitorsLabel = `${totalQty} ${catalog.meta.unitNoun}`;
  if (isMultiMode) {
    visitorsLabel = `${totalQty} ${catalog.meta.kind === "kuliner" ? "Porsi/Item" : "Produk"}`;
  } else if (activeSingleItem) {
    if (activeSingleItem.supportsDuration) {
      visitorsLabel = `${totalQty} Unit • ${Math.max(1, state.durationCount)} ${
        activeSingleItem.durationLabel || "Hari"
      }`;
    } else {
      visitorsLabel = `${totalQty} ${activeSingleItem.unit}`;
    }
  }

  const summaryShortLabel = isMultiMode
    ? `${totalQty} ${catalog.meta.kind === "kuliner" ? "Menu" : "Produk"}`
    : activeSingleItem?.supportsDuration
    ? `${Math.max(1, state.durationCount)} ${
        activeSingleItem.durationLabel || "Hari"
      } • ${totalQty} Unit`
    : `${totalQty} ${catalog.meta.unitNoun}`;

  const checkoutTitle =
    !isMultiMode && activeSingleItem && activeSingleItem.name !== params.partnerTitle
      ? `${params.partnerTitle} — ${activeSingleItem.name}`
      : params.partnerTitle;

  const checkoutItem: CheckoutItem = {
    id: params.partnerId,
    title: checkoutTitle,
    geositeLabel: params.badge || "Mitra SINDAR TOBA",
    visitDate: state.selectedDate,
    visitTime: visitTimeLabel,
    visitorsCount: Math.max(1, totalQty),
    visitorsLabel,
    addons: addonsDescriptions,
    totalAmount: totalPrice,
    location: params.location,
    organizerName: params.manager || "Mitra Lokal Danau Toba",
    organizerPhone: params.phone || "6281373517459",
    mitraCode: params.mitraCode,
  };

  return {
    isMultiMode,
    lines,
    activeSingleItem,
    totalQty,
    addonsTotal,
    totalPrice,
    hasSelection,
    summaryShortLabel,
    addonsDescriptions,
    visitTimeLabel,
    visitorsLabel,
    checkoutItem,
  };
}
