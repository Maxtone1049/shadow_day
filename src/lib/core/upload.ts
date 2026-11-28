// File upload validation. We never trust the file name or the browser's
// Content-Type: the real type is read from the file's first bytes.
// SVG, HTML and other active content are always refused.

export type UploadPurpose = "avatar" | "listingPhoto" | "leadIdDocument" | "proofOfWork";
export type DetectedType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

const RULES: Record<UploadPurpose, { types: DetectedType[]; maxBytes: number }> = {
  avatar: { types: ["image/jpeg", "image/png", "image/webp"], maxBytes: 3 * 1024 * 1024 },
  listingPhoto: { types: ["image/jpeg", "image/png", "image/webp"], maxBytes: 8 * 1024 * 1024 },
  leadIdDocument: { types: ["image/jpeg", "image/png", "application/pdf"], maxBytes: 8 * 1024 * 1024 },
  proofOfWork: { types: ["image/jpeg", "image/png", "application/pdf"], maxBytes: 10 * 1024 * 1024 },
};

const EXT: Record<DetectedType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export function detectType(bytes: Uint8Array): DetectedType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  return null;
}

/** Looks for script content hidden inside an otherwise valid PDF. */
function pdfHasActiveContent(bytes: Uint8Array): boolean {
  const text = Buffer.from(bytes).toString("latin1");
  return /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b/.test(text);
}

export type UploadCheck =
  | { ok: true; type: DetectedType; extension: string; storageName: string }
  | { ok: false; reason: string };

export function validateUpload(purpose: UploadPurpose, bytes: Uint8Array, randomId: string): UploadCheck {
  const rule = RULES[purpose];
  if (!rule) return { ok: false, reason: "Unknown upload type." };
  if (bytes.length === 0) return { ok: false, reason: "The file is empty." };
  if (bytes.length > rule.maxBytes) {
    return { ok: false, reason: `The file is too large. The limit is ${Math.round(rule.maxBytes / 1024 / 1024)} MB.` };
  }
  const type = detectType(bytes);
  if (!type || !rule.types.includes(type)) {
    return { ok: false, reason: "This file type isn't allowed. Use JPG, PNG or WebP images (or PDF for documents)." };
  }
  if (type === "application/pdf" && pdfHasActiveContent(bytes)) {
    return { ok: false, reason: "This PDF contains scripts or attachments and can't be accepted." };
  }
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(randomId)) return { ok: false, reason: "Invalid upload id." };
  // We choose the stored name ourselves; the user's file name is never used on disk.
  return { ok: true, type, extension: EXT[type], storageName: `${randomId}.${EXT[type]}` };
}
