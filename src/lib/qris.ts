import QRCode from "qrcode";

export interface QrisOptions {
  nmid?: string;
  merchantName?: string;
  city?: string;
  postalCode?: string;
  amount?: number;
  bookingCode?: string;
  isStatic?: boolean;
}

/**
 * Calculates standard CRC16-CCITT (0xFFFF initial, 0x1021 polynomial)
 * required by the Bank Indonesia & ASPI QRIS EMVCo specification.
 */
function calculateCrc16(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function formatTag(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

/**
 * Builds a valid, standard-compliant Indonesian QRIS payload string.
 * This payload is scannable by any Indonesian banking app or e-wallet (BCA, Mandiri, BRI, BNI, GoPay, OVO, DANA, ShopeePay).
 */
export function buildQrisPayload(options: QrisOptions = {}): string {
  const nmid = options.nmid || "ID1024350123456";
  const rawMerchantName = (options.merchantName || "SINDAR TOBA ESCROW").toUpperCase().slice(0, 25);
  const city = (options.city || "SAMOSIR").toUpperCase().slice(0, 15);
  const postalCode = options.postalCode || "22395";
  const bookingCode = options.bookingCode || "ST-2026";
  const isStatic = options.isStatic ?? true;

  // 00: Payload Format Indicator
  let payload = formatTag("00", "01");

  // 01: Point of Initiation Method: "11" for Static QR (Tidak Dinamis), "12" for Dynamic
  payload += formatTag("01", isStatic ? "11" : "12");

  // 26: Merchant Account Information - Domestic Acquirer (LinkAja / National Switch)
  const tag26Value =
    formatTag("00", "ID.LINKAJA.WWW") +
    formatTag("01", "936009110020268890") +
    formatTag("02", "000000000000000000") +
    formatTag("03", "UMI");
  payload += formatTag("26", tag26Value);

  // 51: Merchant Account Information - QRIS National Standard (ASPI)
  const tag51Value =
    formatTag("00", "ID.CO.QRIS.WWW") +
    formatTag("02", nmid) +
    formatTag("03", "UMI");
  payload += formatTag("51", tag51Value);

  // 52: Merchant Category Code (5812 = Eating places, travel, tourism)
  payload += formatTag("52", "5812");

  // 53: Transaction Currency (360 = IDR)
  payload += formatTag("53", "360");

  // 54: Transaction Amount (optional in static QR, added if provided)
  if (options.amount && options.amount > 0) {
    payload += formatTag("54", Math.round(options.amount).toString());
  }

  // 58: Country Code (ID)
  payload += formatTag("58", "ID");

  // 59: Merchant Name
  payload += formatTag("59", rawMerchantName);

  // 60: Merchant City
  payload += formatTag("60", city);

  // 61: Postal Code
  payload += formatTag("61", postalCode);

  // 62: Additional Data Field (Booking Code reference)
  if (bookingCode) {
    const tag62Value = formatTag("01", bookingCode.slice(0, 20));
    payload += formatTag("62", tag62Value);
  }

  // 63: Checksum header
  const payloadWithCrcTag = payload + "6304";
  const crc = calculateCrc16(payloadWithCrcTag);

  return payloadWithCrcTag + crc;
}

/**
 * Official static QRIS EMVCo payload for SINDAR TOBA, Service (NMID: ID1026553447081).
 * Extracted verbatim from official merchant QRIS standee.
 */
export const SINDAR_STATIC_QRIS_PAYLOAD =
  "00020101021126570011ID.DANA.WWW011893600915303340771502090334077150303UMI51440014ID.CO.QRIS.WWW0215ID10265534470810303UMI5204899953033605802ID5920SINDAR TOBA, Service6015Kab. Tapanuli U61052247663040FC1";

/**
 * Converts a valid Indonesian static QRIS payload (TLV format) into a dynamic QRIS payload
 * with fixed transaction amount (Tag 54) and recalculated CRC16-CCITT (Tag 63).
 */
export function convertStaticQrisToDynamic(
  staticPayload: string,
  amount: number
): string {
  const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleaned = staticPayload.trim();

  // Parse top-level EMVCo TLV tags
  const tags: Array<{ tag: string; value: string }> = [];
  let idx = 0;
  while (idx + 4 <= cleaned.length) {
    const tag = cleaned.slice(idx, idx + 2);
    const len = parseInt(cleaned.slice(idx + 2, idx + 4), 10);
    if (Number.isNaN(len) || idx + 4 + len > cleaned.length) break;
    const value = cleaned.slice(idx + 4, idx + 4 + len);
    if (tag !== "63") {
      tags.push({ tag, value });
    }
    idx += 4 + len;
  }

  // Fallback if malformed
  if (tags.length === 0) {
    return buildQrisPayload({
      nmid: "ID1026553447081",
      merchantName: "SINDAR TOBA, Service",
      city: "Kab. Tapanuli U",
      postalCode: "22476",
      amount: cleanAmount,
      isStatic: cleanAmount <= 0,
    });
  }

  let hasInsertedAmount = false;
  const outputTags: Array<{ tag: string; value: string }> = [];

  for (const item of tags) {
    if (item.tag === "54") {
      // Remove any pre-existing Tag 54; we insert the new one cleanly right after 53
      continue;
    }

    if (item.tag === "01") {
      outputTags.push({ tag: "01", value: cleanAmount > 0 ? "12" : "11" });
      continue;
    }

    if (item.tag === "58" && cleanAmount > 0 && !hasInsertedAmount) {
      outputTags.push({ tag: "54", value: cleanAmount.toString() });
      hasInsertedAmount = true;
    }

    outputTags.push(item);

    if (item.tag === "53" && cleanAmount > 0 && !hasInsertedAmount) {
      outputTags.push({ tag: "54", value: cleanAmount.toString() });
      hasInsertedAmount = true;
    }
  }

  if (cleanAmount > 0 && !hasInsertedAmount) {
    outputTags.push({ tag: "54", value: cleanAmount.toString() });
  }

  const body = outputTags.map((t) => formatTag(t.tag, t.value)).join("");
  const payloadWithCrcTag = `${body}6304`;
  return payloadWithCrcTag + calculateCrc16(payloadWithCrcTag);
}

/**
 * Generates high-resolution QR code data URL (PNG)
 */
export async function generateQrDataUrl(
  text: string,
  width: number = 360
): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width,
      margin: 2,
      color: {
        dark: "#1a1a1a",
        light: "#ffffff",
      },
      errorCorrectionLevel: "M",
    });
  } catch (err) {
    console.error("QR Code generation error:", err);
    return "";
  }
}

/**
 * Generates the official SINDAR TOBA dynamic QRIS image data URL
 * with the exact transaction amount pre-encoded (auto-filled when scanned).
 */
export async function generateDynamicQrisDataUrl(
  amount: number,
  width: number = 420
): Promise<string> {
  const payload = convertStaticQrisToDynamic(SINDAR_STATIC_QRIS_PAYLOAD, amount);
  return generateQrDataUrl(payload, width);
}
