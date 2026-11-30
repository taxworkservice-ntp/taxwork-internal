import { describe, expect, it } from "vitest";
import { buildIntakeDocumentEntries } from "@/lib/intake-documents";
import { makeSubmission } from "./intake-fixture";

describe("buildIntakeDocumentEntries", () => {
  it("maps company, shareholder and signature documents in order", () => {
    const entries = buildIntakeDocumentEntries(makeSubmission());
    expect(entries.map((entry) => entry.zipEntry)).toEqual([
      "01-company/company-house.jpg",
      "01-company/company-map.png",
      "02-shareholders/shareholder-01/id-front.jpg",
      "02-shareholders/shareholder-01/id-back.jpg",
      "02-shareholders/shareholder-01/house-registration.pdf",
      "02-shareholders/shareholder-02/id.jpg",
      "02-shareholders/shareholder-02/house-registration.jpg",
      "03-signature/signature.png",
    ]);
    expect(entries[2].label).toContain("สมชาย");
  });

  it("falls back to a single legacy ID upload", () => {
    const entries = buildIntakeDocumentEntries(
      makeSubmission({
        shareholders: [
          {
            name: "Legacy",
            idNo: "",
            percent: "100",
            isDirector: true,
            phone: "",
            email: "",
            idCardPath: "intake/link-1/shareholder_id-old.JPG",
            idCardFrontPath: "",
            idCardBackPath: "",
            houseRegPath: "",
          },
        ],
      })
    );
    expect(entries).toContainEqual({
      label: "บัตรประชาชน — Legacy",
      path: "intake/link-1/shareholder_id-old.JPG",
      zipEntry: "02-shareholders/shareholder-01/id.jpg",
    });
  });

  it("omits missing documents", () => {
    const entries = buildIntakeDocumentEntries(
      makeSubmission({
        company_house_path: null,
        company_map_path: null,
        signature_path: null,
        shareholders: [],
      })
    );
    expect(entries).toEqual([]);
  });
});
