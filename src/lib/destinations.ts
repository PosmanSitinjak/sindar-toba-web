import { supabase, isSupabaseConfigured } from "./supabase";
import {
  CURATED_BY_ID,
  CURATED_CATALOG,
  CuratedCatalogEntry,
  CuratedPhotoStatus,
  NEEDS_VERIFICATION_IMAGE,
} from "./curatedCatalog";

export type BookingMode = "mitra_qr" | "info_only" | "umkm_wa";
export type HalalStatus = "unspecified" | "halal" | "non_halal";
export type PhotoStatus = CuratedPhotoStatus;

export interface DestinationMeta {
  bookingMode: BookingMode;
  halalStatus: HalalStatus;
  photoStatus: PhotoStatus;
  whatsappNumber: string;
  mitraCode: string;
  catalogTag?: string;
  displayTags: string[];
}

export function parseDestinationMeta(tags?: string[], image?: string): DestinationMeta {
  const list = Array.isArray(tags) ? tags.map(String) : [];
  let bookingMode: BookingMode = "mitra_qr";
  let halalStatus: HalalStatus = "unspecified";
  let photoStatus: PhotoStatus =
    image && image.includes("needs-verification") ? "needs_verification" : "verified";
  let hasExplicitPhotoTag = false;
  let whatsappNumber = "";
  let mitraCode = "";
  let catalogTag = "";
  const displayTags: string[] = [];

  for (const tag of list) {
    if (tag === "mode:info_only") {
      bookingMode = "info_only";
    } else if (tag === "mode:umkm_wa") {
      bookingMode = "umkm_wa";
    } else if (tag === "mode:mitra_qr") {
      bookingMode = "mitra_qr";
    } else if (tag === "halal:halal") {
      halalStatus = "halal";
    } else if (tag === "halal:non_halal") {
      halalStatus = "non_halal";
    } else if (tag === "photo:verified") {
      photoStatus = "verified";
      hasExplicitPhotoTag = true;
    } else if (tag === "photo:location_only") {
      photoStatus = "location_only";
      hasExplicitPhotoTag = true;
    } else if (tag === "photo:needs_verification") {
      photoStatus = "needs_verification";
      hasExplicitPhotoTag = true;
    } else if (tag.startsWith("wa:")) {
      whatsappNumber = tag.slice(3).trim();
    } else if (tag.startsWith("mitra:")) {
      mitraCode = tag.slice(6).trim();
    } else if (tag.startsWith("catalog:")) {
      catalogTag = tag;
    } else if (tag.trim()) {
      displayTags.push(tag);
    }
  }

  if (!hasExplicitPhotoTag && (!image || image.includes("needs-verification"))) {
    photoStatus = "needs_verification";
  }

  return {
    bookingMode,
    halalStatus,
    photoStatus,
    whatsappNumber,
    mitraCode,
    catalogTag: catalogTag || undefined,
    displayTags,
  };
}

export function buildDestinationTags(params: {
  baseTags?: string[];
  bookingMode?: BookingMode;
  halalStatus?: HalalStatus;
  photoStatus?: PhotoStatus;
  whatsappNumber?: string;
  mitraCode?: string;
  catalogTag?: string;
}): string[] {
  const cleaned = (params.baseTags || []).filter(
    (t) =>
      t &&
      !t.startsWith("mode:") &&
      !t.startsWith("halal:") &&
      !t.startsWith("photo:") &&
      !t.startsWith("wa:") &&
      !t.startsWith("mitra:") &&
      !t.startsWith("catalog:") &&
      t !== "Mitra Resmi"
  );

  const mode = params.bookingMode || "mitra_qr";
  cleaned.push(`mode:${mode}`);

  if (params.halalStatus && params.halalStatus !== "unspecified") {
    cleaned.push(`halal:${params.halalStatus}`);
  }

  if (params.photoStatus) {
    cleaned.push(`photo:${params.photoStatus}`);
  }

  const cleanWa = (params.whatsappNumber || "").replace(/[^\d+]/g, "");
  if (cleanWa.length >= 8) {
    cleaned.push(`wa:${cleanWa}`);
  }

  const cleanMitra = (params.mitraCode || "").trim().toUpperCase();
  if (cleanMitra) {
    cleaned.push("Mitra Resmi");
    cleaned.push(`mitra:${cleanMitra}`);
  }

  if (params.catalogTag && params.catalogTag.startsWith("catalog:")) {
    cleaned.push(params.catalogTag);
  }

  return Array.from(new Set(cleaned));
}

export function toWhatsappHref(phone: string, text?: string): string {
  let digits = (phone || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  if (!digits) return "";
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${digits}${query}`;
}

export interface Destination {
  id: string;
  title: string;
  category: string;
  regency: string;
  subregion: string;
  rating: number;
  reviews: number;
  price: string;
  priceDisplay?: string;
  priceUnit: string;
  image: string;
  description: string;
  tags: string[];
  status?: "Aktif" | "Nonaktif";
  mapsUrl?: string;
  contact?: string;
  hours?: string;
  address?: string;
  facilities?: string[];
  ownerOrManager?: string;
  photoNote?: string;
  dataNote?: string;
  source?: string;
}

export function curatedToDestination(item: CuratedCatalogEntry): Destination {
  return {
    id: item.id,
    title: item.title,
    category: item.category,
    regency: item.regency,
    subregion: item.subregion,
    rating: item.rating,
    reviews: item.reviews,
    price: item.price > 0 ? item.price.toLocaleString("id-ID") : "Konfirmasi",
    priceDisplay: item.priceDisplay,
    priceUnit: item.priceUnit,
    image: item.image || NEEDS_VERIFICATION_IMAGE,
    description: item.description,
    tags: buildDestinationTags({
      baseTags: item.displayTags,
      bookingMode: item.bookingMode,
      halalStatus: item.halalStatus,
      photoStatus: item.photoStatus,
      whatsappNumber: item.whatsapp,
      mitraCode: item.mitraCode,
    }),
    status: "Aktif",
    mapsUrl: item.mapsUrl,
    contact: item.contact,
    hours: item.hours,
    address: item.address,
    facilities: item.facilities,
    ownerOrManager: item.ownerOrManager,
    photoNote: item.photoNote,
    dataNote: item.dataNote,
    source: item.source,
  };
}

export const fallbackDestinations: Destination[] =
  CURATED_CATALOG.map(curatedToDestination);

const LEGACY_REMOVED_IDS = new Set([
  "kopi-lintong-roastery",
  "tenun-ulos-suhi-suhi",
  "bukit-tarabunga",
]);

export function applyLocalOverrides(items: Destination[]): Destination[] {
  if (typeof window === "undefined") return items;
  try {
    const photoOverrides = JSON.parse(
      localStorage.getItem("sindar_mitra_listing_photos") || "{}"
    ) as Record<string, string>;
    const statusOverrides = JSON.parse(
      localStorage.getItem("sindar_mitra_listing_status") || "{}"
    ) as Record<string, "Aktif" | "Nonaktif">;
    return items.map((item) => {
      const overrideImg = photoOverrides[item.id];
      const nextTags = overrideImg
        ? buildDestinationTags({
            ...parseDestinationMeta(item.tags, overrideImg),
            baseTags: parseDestinationMeta(item.tags, item.image).displayTags,
            photoStatus: "verified",
          })
        : item.tags;
      return {
        ...item,
        image: overrideImg || item.image,
        tags: nextTags,
        status: statusOverrides[item.id] || item.status || "Aktif",
      };
    });
  } catch {
    return items;
  }
}

// Backward compatibility alias
export const applyLocalPhotoOverrides = applyLocalOverrides;

export async function fetchDestinations(): Promise<Destination[]> {
  if (!isSupabaseConfigured || !supabase) {
    return applyLocalOverrides(fallbackDestinations);
  }

  try {
    const { data, error } = await supabase
      .from("destinations")
      .select("*")
      .order("rating", { ascending: false });

    if (error) {
      console.warn("Supabase query error, falling back to local curated catalog:", error.message);
      return applyLocalOverrides(fallbackDestinations);
    }

    if (!data || data.length === 0) {
      return applyLocalOverrides(fallbackDestinations);
    }

    // Jika tabel Supabase masih hanya berisi 6 entri seed dummy lama (belum tersinkron 50 data riset),
    // tetap tampilkan katalog terkurasi terbaru sambil mempertahankan item custom jika ada.
    const hasCuratedEntries = data.some(
      (d: any) =>
        d.id === "homestay-amir-hakim-hariara" ||
        d.id === "pizza-andaliman-balige" ||
        d.id === "bukit-sibea-bea"
    );
    if (!hasCuratedEntries && data.every((d: any) => LEGACY_REMOVED_IDS.has(d.id) || ["bukit-holbung", "desa-tomok", "lembah-bakkara"].includes(d.id))) {
      return applyLocalOverrides(fallbackDestinations);
    }

    const mapped = data
      .filter((d: any) => !LEGACY_REMOVED_IDS.has(d.id))
      .map((d: any) => {
        const curated = CURATED_BY_ID[d.id];
        const numericPrice = d.price !== null && d.price !== undefined ? Number(d.price) : 0;
        const dbIsPlaceholder =
          !d.image || String(d.image).includes("needs-verification");
        const rawImage =
          !dbIsPlaceholder
            ? d.image
            : curated?.image || NEEDS_VERIFICATION_IMAGE;
        const dbHasCustomPhoto =
          !dbIsPlaceholder &&
          curated &&
          d.image !== curated.image;
        const baseMeta = parseDestinationMeta(
          Array.isArray(d.tags) && d.tags.length > 0 ? d.tags : curated ? curatedToDestination(curated).tags : [],
          rawImage
        );
        const resolvedPhotoStatus: PhotoStatus = dbHasCustomPhoto
          ? "verified"
          : baseMeta.photoStatus;

        return {
          id: d.id,
          title: d.title || curated?.title || d.id,
          category: d.category || curated?.category || "Geosite Alam",
          regency: d.regency || curated?.regency || "Samosir",
          subregion: d.subregion || curated?.subregion || "Danau Toba",
          rating: Number(d.rating || curated?.rating || 4.8),
          reviews: Number(d.reviews || curated?.reviews || 10),
          price:
            numericPrice > 0
              ? numericPrice.toLocaleString("id-ID")
              : curated?.price === 0
              ? "Konfirmasi"
              : "Free",
          priceDisplay: curated?.priceDisplay,
          priceUnit: d.price_unit || curated?.priceUnit || "orang",
          image: rawImage,
          description: d.description || curated?.description || "",
          tags: buildDestinationTags({
            baseTags: baseMeta.displayTags,
            bookingMode: baseMeta.bookingMode,
            halalStatus: baseMeta.halalStatus,
            photoStatus: resolvedPhotoStatus,
            whatsappNumber: baseMeta.whatsappNumber || curated?.whatsapp,
            mitraCode: baseMeta.mitraCode || curated?.mitraCode,
            catalogTag: baseMeta.catalogTag,
          }),
          status: (d.status as "Aktif" | "Nonaktif") || "Aktif",
          mapsUrl: curated?.mapsUrl,
          contact: curated?.contact,
          hours: curated?.hours,
          address: curated?.address,
          facilities: curated?.facilities,
          ownerOrManager: curated?.ownerOrManager,
          photoNote: dbHasCustomPhoto ? "Foto diperbarui langsung oleh pengelola." : curated?.photoNote,
          dataNote: curated?.dataNote,
          source: curated?.source,
        };
      });

    return applyLocalOverrides(mapped);
  } catch {
    return applyLocalOverrides(fallbackDestinations);
  }
}
