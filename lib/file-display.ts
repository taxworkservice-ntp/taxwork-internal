/**
 * Pure presentation helpers for file lists: type tags, sizes, and relative
 * timestamps. Kept framework-free so both server and client components (and
 * unit tests) can share one set of rules.
 */

export type FileTypeBadge = {
  label: string;
  description: string;
  className: string;
};

const BADGES = {
  pdf: {
    label: "PDF",
    description: "ไฟล์ PDF",
    className: "border-red-200 bg-red-50 text-red-700",
  },
  image: {
    label: "IMG",
    description: "ไฟล์รูปภาพ",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  word: {
    label: "WORD",
    description: "ไฟล์เอกสาร Word",
    className: "border-blue-200 bg-blue-50 text-blue-700",
  },
  excel: {
    label: "XLS",
    description: "ไฟล์ตาราง Excel",
    className: "border-teal-200 bg-teal-50 text-teal-700",
  },
  powerpoint: {
    label: "PPT",
    description: "ไฟล์นำเสนอ PowerPoint",
    className: "border-orange-200 bg-orange-50 text-orange-700",
  },
  archive: {
    label: "ZIP",
    description: "ไฟล์บีบอัด",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  other: {
    label: "FILE",
    description: "ไฟล์ทั่วไป",
    className: "border-neutral-200 bg-neutral-50 text-neutral-600",
  },
} satisfies Record<string, FileTypeBadge>;

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "heic"]);
const WORD_EXT = new Set(["doc", "docx"]);
const EXCEL_EXT = new Set(["xls", "xlsx", "csv"]);
const POWERPOINT_EXT = new Set(["ppt", "pptx"]);
const ARCHIVE_EXT = new Set(["zip", "rar", "7z", "tar", "gz"]);

function extensionOf(name: string): string {
  const clean = name.trim().toLowerCase();
  const dot = clean.lastIndexOf(".");
  return dot >= 0 ? clean.slice(dot + 1) : "";
}

/**
 * Pick a tag for a file. The extension wins, with the MIME type as a fallback
 * for files stored without one.
 */
export function fileTypeBadge(file: {
  file_name: string;
  mime_type?: string | null;
}): FileTypeBadge {
  const ext = extensionOf(file.file_name);
  const mime = (file.mime_type ?? "").toLowerCase();

  if (ext === "pdf" || mime === "application/pdf") return BADGES.pdf;
  if (IMAGE_EXT.has(ext) || mime.startsWith("image/")) return BADGES.image;
  if (WORD_EXT.has(ext) || mime.includes("wordprocessingml") || mime === "application/msword")
    return BADGES.word;
  if (
    EXCEL_EXT.has(ext) ||
    mime.includes("spreadsheetml") ||
    mime === "text/csv" ||
    mime === "application/vnd.ms-excel"
  )
    return BADGES.excel;
  if (
    POWERPOINT_EXT.has(ext) ||
    mime.includes("presentationml") ||
    mime === "application/vnd.ms-powerpoint"
  )
    return BADGES.powerpoint;
  if (
    ARCHIVE_EXT.has(ext) ||
    mime === "application/zip" ||
    mime === "application/x-rar-compressed" ||
    mime === "application/x-7z-compressed"
  )
    return BADGES.archive;
  return BADGES.other;
}

/** Human-readable byte size: `1.2 MB`, `480 KB`, `12 B`. */
export function formatFileSize(bytes: number): string {
  const n = Number(bytes ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.ceil(n / 1024)} KB`;
  return `${Math.round(n)} B`;
}

/** Relative Thai timestamp used by the recent-files list. */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  const diff = now.getTime() - date.getTime();
  if (diff < 60_000) return "เมื่อสักครู่";

  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;

  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;

  const days = Math.floor(diff / 86_400_000);
  if (days === 1) return "เมื่อวาน";
  if (days < 7) return `${days} วันที่แล้ว`;

  return date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** True when a file was uploaded within the given window (default 24 hours). */
export function isNewUpload(
  iso: string,
  now: Date = new Date(),
  withinHours = 24
): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const diff = now.getTime() - date.getTime();
  return diff >= 0 && diff < withinHours * 3_600_000;
}

/** Map an uploader email to a staff display name, falling back to the email. */
export function resolveUploaderName(
  email: string | null | undefined,
  names: Record<string, string>
): string | null {
  const value = (email ?? "").trim();
  if (!value) return null;
  return names[value.toLowerCase()] ?? value;
}
