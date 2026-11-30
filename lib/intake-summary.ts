import type { IntakeSubmission } from "@/lib/intake";
import { buildIntakeDocumentEntries } from "@/lib/intake-documents";
import { formatTaxId } from "@/lib/tax-id";

const STATUS_LABEL: Record<string, string> = {
  submitted: "รอตรวจสอบ",
  approved: "ยื่นจดทะเบียนแล้ว",
  rejected: "ปฏิเสธ",
};

/** Short display reference: INT-XXXXXX. */
export function intakeRef(sub: Pick<IntakeSubmission, "id">): string {
  return `INT-${sub.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function dateText(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function dateTimeText(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function money(value: number | null): string {
  if (value == null) return "-";
  return `${value.toLocaleString("th-TH")} บาท`;
}

function vatText(value: boolean | null): string {
  if (value == null) return "ไม่ทราบ";
  return value ? "จด VAT" : "ไม่จด VAT";
}

function addressText(sub: IntakeSubmission): string {
  return (
    [
      sub.addr_line,
      sub.addr_moo ? `หมู่ ${sub.addr_moo}` : null,
      sub.addr_soi ? `ซอย${sub.addr_soi}` : null,
      sub.addr_road ? `ถนน${sub.addr_road}` : null,
      sub.addr_subdistrict,
      sub.addr_district,
      sub.addr_province,
      sub.addr_postcode,
    ]
      .filter(Boolean)
      .join(" ") || "-"
  );
}

function valueOrDash(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim();
  return trimmed || "-";
}

/**
 * Complete, staff-facing plain-text summary of a submission — designed to be
 * pasted into LINE/email/a CRM. Missing values render as "-", never "null".
 */
export function buildIntakeSummary(sub: IntakeSubmission): string {
  const shareholders = sub.shareholders.length
    ? sub.shareholders.map((sh, index) => {
        const parts = [
          `${index + 1}. ${valueOrDash(sh.name)}`,
          sh.percent ? `${sh.percent}%` : "-%",
          sh.isDirector ? "กรรมการ" : null,
          sh.phone ? `โทร ${sh.phone}` : null,
          sh.email ? `อีเมล ${sh.email}` : null,
          sh.idNo ? `บัตร ${formatTaxId(sh.idNo)}` : null,
        ].filter(Boolean);
        return parts.join(" | ");
      })
    : ["-"];

  const documents = buildIntakeDocumentEntries(sub).map((entry) => `- ${entry.label}`);
  const adminNote = (sub.admin_note ?? "").trim()
    ? [
        sub.admin_note!.trim(),
        sub.admin_note_updated_by
          ? `(แก้ไขล่าสุดโดย ${sub.admin_note_updated_by}${
              sub.admin_note_updated_at ? ` เมื่อ ${dateTimeText(sub.admin_note_updated_at)}` : ""
            })`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : "-";

  return [
    "ข้อมูลคำขอจดทะเบียนบริษัท",
    `อ้างอิง: ${intakeRef(sub)}`,
    `สถานะ: ${STATUS_LABEL[sub.status] ?? sub.status}`,
    `ส่งเมื่อ: ${dateTimeText(sub.created_at)}`,
    "",
    "— ข้อมูลที่ผู้สนใจส่ง —",
    `ชื่อบริษัท (ไทย): ${valueOrDash(sub.name_th)}`,
    `ชื่อบริษัท (อังกฤษ): ${valueOrDash(sub.name_en)}`,
    `เลขทะเบียน: ${sub.juristic_id ? formatTaxId(sub.juristic_id) : "-"}`,
    `วันที่จดทะเบียน: ${dateText(sub.reg_date)}`,
    `ทุนจดทะเบียน: ${money(sub.capital_registered)}`,
    `ทุนชำระแล้ว: ${money(sub.capital_paid)}`,
    `ประเภทธุรกิจ: ${valueOrDash(sub.business_desc)}`,
    `ที่อยู่: ${addressText(sub)}`,
    `อีเมลบริษัท: ${valueOrDash(sub.company_email)}`,
    `โทรศัพท์บริษัท: ${valueOrDash(sub.company_phone)}`,
    `คำอธิบายแผนที่: ${valueOrDash(sub.company_map_desc)}`,
    "",
    "— ข้อมูลเพิ่มเติมสำหรับยื่นจด —",
    `ที่อยู่จดทะเบียน: ${addressText(sub)}`,
    `VAT: ${vatText(sub.vat_registered)}`,
    `วันจด VAT: ${dateText(sub.vat_reg_date)}`,
    `สถานที่ประกอบการ VAT: ${valueOrDash(sub.vat_place)}`,
    `รอบบัญชีสิ้นสุด: ${valueOrDash(sub.fiscal_year_end)}`,
    `แบบที่ต้องยื่น: ${sub.filings.length ? sub.filings.join(", ") : "-"}`,
    "",
    `— ผู้ถือหุ้น (${sub.shareholders.length} ท่าน) —`,
    ...shareholders,
    "",
    "— ผู้ติดต่อ —",
    `ชื่อ: ${valueOrDash(sub.contact_name)}`,
    `ตำแหน่ง: ${valueOrDash(sub.contact_position)}`,
    `โทร: ${valueOrDash(sub.contact_phone)}`,
    `อีเมล: ${valueOrDash(sub.contact_email)}`,
    "",
    "— เอกสารแนบ —",
    ...(documents.length ? documents : ["-"]),
    "",
    "— ลงนาม/ความยินยอม —",
    `ผู้ลงนาม: ${valueOrDash(sub.signer_name)}`,
    `ลงนามเมื่อ: ${dateTimeText(sub.signed_at)}`,
    `ยินยอม PDPA เมื่อ: ${dateTimeText(sub.consent_at)}`,
    "",
    "— หมายเหตุจากผู้สนใจ —",
    valueOrDash(sub.notes),
    "",
    "— หมายเหตุภายใน (สำหรับทีม) —",
    adminNote,
  ].join("\n");
}
