import { describe, expect, it } from "vitest";
import { buildIntakeSummary, intakeRef } from "@/lib/intake-summary";
import { makeSubmission } from "./intake-fixture";

describe("intakeRef", () => {
  it("builds a short INT reference", () => {
    expect(intakeRef({ id: "12345678-aaaa-bbbb-cccc-1234567890ab" })).toBe("INT-123456");
  });
});

describe("buildIntakeSummary", () => {
  it("includes company, tax, shareholders, contact, documents and notes", () => {
    const text = buildIntakeSummary(makeSubmission());
    expect(text).toContain("บริษัท ตัวอย่าง จำกัด");
    expect(text).toContain("EXAMPLE CO., LTD.");
    expect(text).toContain("จด VAT");
    expect(text).toContain("ภ.พ.30");
    expect(text).toContain("สมชาย ใจดี");
    expect(text).toContain("60%");
    expect(text).toContain("กรรมการ");
    expect(text).toContain("0812345678");
    expect(text).toContain("ทะเบียนบ้าน (ที่ตั้งบริษัท)");
    expect(text).toContain("ขอใบกำกับภาษี");
    expect(text).toContain("ติดตามเลขบัญชีเพิ่ม");
    expect(text).toContain("staff@example.com");
    expect(text).not.toContain("null");
  });

  it("renders dashes for missing values", () => {
    const text = buildIntakeSummary(
      makeSubmission({
        name_en: null,
        reg_date: null,
        capital_registered: null,
        business_desc: null,
        company_email: null,
        company_phone: null,
        vat_registered: null,
        vat_reg_date: null,
        vat_place: null,
        fiscal_year_end: null,
        filings: [],
        contact_position: null,
        notes: null,
        admin_note: null,
        admin_note_updated_by: null,
        admin_note_updated_at: null,
        signature_path: null,
        signed_at: null,
        consent_at: null,
      })
    );
    expect(text).toContain("ชื่อบริษัท (อังกฤษ): -");
    expect(text).toContain("VAT: ไม่ทราบ");
    expect(text).toContain("แบบที่ต้องยื่น: -");
    expect(text).toContain("หมายเหตุภายใน (สำหรับทีม) —\n-");
    expect(text).not.toContain("null");
  });
});
