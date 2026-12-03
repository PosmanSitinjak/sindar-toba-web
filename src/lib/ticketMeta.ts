export interface TicketMetaPayload {
  customerCode: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  paymentChannel: string;
  paymentRef: string;
  proofDataUrl?: string;
  acquisitionChannel?: string;
  grossAmount?: number;
  discountAmount?: number;
  promoCode?: string;
  isRepeatBuyer?: boolean;
  visitDateDisplay?: string;
  purchasedAt: string;
}

const META_PREFIX = "__meta__:";

export function packTicketAddons(
  visibleAddons: string[],
  meta: TicketMetaPayload
): string[] {
  const cleanAddons = (visibleAddons || []).filter(
    (item) => typeof item === "string" && !item.startsWith(META_PREFIX)
  );
  return [...cleanAddons, `${META_PREFIX}${JSON.stringify(meta)}`];
}

export function unpackTicketAddons(rawAddons: unknown): {
  addons: string[];
  meta: Partial<TicketMetaPayload>;
} {
  if (!Array.isArray(rawAddons)) {
    return { addons: [], meta: {} };
  }

  const addons: string[] = [];
  let meta: Partial<TicketMetaPayload> = {};

  for (const entry of rawAddons) {
    if (typeof entry !== "string") continue;
    if (entry.startsWith(META_PREFIX)) {
      try {
        const parsed = JSON.parse(entry.slice(META_PREFIX.length));
        if (parsed && typeof parsed === "object") {
          meta = parsed;
        }
      } catch {
        // Ignore malformed meta tag
      }
    } else {
      addons.push(entry);
    }
  }

  return { addons, meta };
}

export function toSafeIsoDate(rawDate: string): string {
  const trimmed = (rawDate || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split("T")[0];
  }
  return new Date().toISOString().split("T")[0];
}

export function compressProofImage(
  file: File,
  maxDimension = 600,
  quality = 0.62
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file bukti pembayaran."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
