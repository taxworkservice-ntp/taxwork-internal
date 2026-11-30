import type { IntakeSubmission } from "@/lib/intake";
import { shareholderIdDocs } from "@/lib/intake-shared";

export type IntakeDocumentEntry = {
  /** Human-readable Thai label used in the copy summary and reviews. */
  label: string;
  /** Private R2 object key. */
  path: string;
  /** Path inside the downloadable ZIP (ASCII folders for cross-platform safety). */
  zipEntry: string;
};

function extensionOf(path: string): string {
  const name = path.split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : "bin";
}

/**
 * Canonical list of a submission's attached documents, with labels and ZIP
 * paths. Shared by the detail page, the copy summary and the ZIP download so
 * all three stay in sync.
 */
export function buildIntakeDocumentEntries(sub: IntakeSubmission): IntakeDocumentEntry[] {
  const entries: IntakeDocumentEntry[] = [];

  if (sub.company_house_path) {
    entries.push({
      label: "ทะเบียนบ้าน (ที่ตั้งบริษัท)",
      path: sub.company_house_path,
      zipEntry: `01-company/company-house.${extensionOf(sub.company_house_path)}`,
    });
  }
  if (sub.company_map_path) {
    entries.push({
      label: "ภาพแผนที่ Google Maps",
      path: sub.company_map_path,
      zipEntry: `01-company/company-map.${extensionOf(sub.company_map_path)}`,
    });
  }

  sub.shareholders.forEach((sh, index) => {
    const folder = `02-shareholders/shareholder-${String(index + 1).padStart(2, "0")}`;
    const who = sh.name || `ผู้ถือหุ้น #${index + 1}`;
    const { front, back } = shareholderIdDocs(sh);

    if (front && back && front !== back) {
      entries.push({
        label: `บัตรประชาชนด้านหน้า — ${who}`,
        path: front,
        zipEntry: `${folder}/id-front.${extensionOf(front)}`,
      });
      entries.push({
        label: `บัตรประชาชนด้านหลัง — ${who}`,
        path: back,
        zipEntry: `${folder}/id-back.${extensionOf(back)}`,
      });
    } else if (front) {
      entries.push({
        label: `บัตรประชาชน — ${who}`,
        path: front,
        zipEntry: `${folder}/id.${extensionOf(front)}`,
      });
    }

    if (sh.houseRegPath) {
      entries.push({
        label: `ทะเบียนบ้าน — ${who}`,
        path: sh.houseRegPath,
        zipEntry: `${folder}/house-registration.${extensionOf(sh.houseRegPath)}`,
      });
    }
  });

  if (sub.signature_path) {
    entries.push({
      label: `ลายมือชื่อ (${sub.signer_name || "ผู้ลงนาม"})`,
      path: sub.signature_path,
      zipEntry: `03-signature/signature.${extensionOf(sub.signature_path)}`,
    });
  }

  return entries;
}
