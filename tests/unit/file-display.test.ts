import { describe, expect, it } from "vitest";
import {
  fileTypeBadge,
  formatFileSize,
  formatRelativeTime,
  isNewUpload,
  resolveUploaderName,
} from "@/lib/file-display";

describe("file type badges", () => {
  it("tags common extensions distinctly", () => {
    expect(fileTypeBadge({ file_name: "report.pdf" }).label).toBe("PDF");
    expect(fileTypeBadge({ file_name: "slip.JPG" }).label).toBe("IMG");
    expect(fileTypeBadge({ file_name: "letter.docx" }).label).toBe("WORD");
    expect(fileTypeBadge({ file_name: "sales.xlsx" }).label).toBe("XLS");
    expect(fileTypeBadge({ file_name: "deck.pptx" }).label).toBe("PPT");
    expect(fileTypeBadge({ file_name: "backup.zip" }).label).toBe("ZIP");
    expect(fileTypeBadge({ file_name: "notes.txt" }).label).toBe("FILE");
  });

  it("falls back to the MIME type when there is no extension", () => {
    expect(fileTypeBadge({ file_name: "download", mime_type: "application/pdf" }).label).toBe("PDF");
    expect(fileTypeBadge({ file_name: "photo", mime_type: "image/png" }).label).toBe("IMG");
    expect(
      fileTypeBadge({
        file_name: "memo",
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }).label
    ).toBe("WORD");
    expect(
      fileTypeBadge({
        file_name: "sheet",
        mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }).label
    ).toBe("XLS");
  });

  it("gives every badge a description and style", () => {
    const badge = fileTypeBadge({ file_name: "report.pdf" });
    expect(badge.description).toBeTruthy();
    expect(badge.className).toContain("border-");
    expect(badge.className).toContain("text-");
  });
});

describe("formatFileSize", () => {
  it("formats bytes, kilobytes and megabytes", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(1.25 * 1048576)).toBe("1.3 MB");
  });

  it("handles invalid input", () => {
    expect(formatFileSize(Number.NaN)).toBe("0 B");
    expect(formatFileSize(-10)).toBe("0 B");
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-11-27T12:00:00.000Z");

  function minutesAgo(minutes: number) {
    return new Date(now.getTime() - minutes * 60_000).toISOString();
  }

  it("uses Thai relative buckets", () => {
    expect(formatRelativeTime(new Date(now.getTime() - 30_000).toISOString(), now)).toBe(
      "เมื่อสักครู่"
    );
    expect(formatRelativeTime(minutesAgo(5), now)).toBe("5 นาทีที่แล้ว");
    expect(formatRelativeTime(minutesAgo(60 * 3), now)).toBe("3 ชั่วโมงที่แล้ว");
    expect(formatRelativeTime(minutesAgo(60 * 25), now)).toBe("เมื่อวาน");
    expect(formatRelativeTime(minutesAgo(60 * 24 * 3), now)).toBe("3 วันที่แล้ว");
  });

  it("falls back to an absolute date for older files", () => {
    const label = formatRelativeTime(minutesAgo(60 * 24 * 30), now);
    expect(label).toBeTruthy();
    expect(label).not.toContain("ที่แล้ว");
  });

  it("handles invalid timestamps", () => {
    expect(formatRelativeTime("not-a-date", now)).toBe("—");
  });
});

describe("isNewUpload", () => {
  const now = new Date("2026-11-27T12:00:00.000Z");

  it("marks uploads within the window", () => {
    expect(isNewUpload(new Date(now.getTime() - 3_600_000).toISOString(), now)).toBe(true);
    expect(isNewUpload(new Date(now.getTime() - 25 * 3_600_000).toISOString(), now)).toBe(false);
  });

  it("rejects invalid and future timestamps", () => {
    expect(isNewUpload("not-a-date", now)).toBe(false);
    expect(isNewUpload(new Date(now.getTime() + 60_000).toISOString(), now)).toBe(false);
  });
});

describe("resolveUploaderName", () => {
  it("maps emails case-insensitively and falls back to the email", () => {
    const names = { "staff@example.com": "สมชาย" };
    expect(resolveUploaderName("Staff@Example.com", names)).toBe("สมชาย");
    expect(resolveUploaderName("other@example.com", names)).toBe("other@example.com");
    expect(resolveUploaderName(null, names)).toBeNull();
    expect(resolveUploaderName("  ", names)).toBeNull();
  });
});
