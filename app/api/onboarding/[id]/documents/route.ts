import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { requireUserApi } from "@/lib/session";
import { loadIntakeSubmissionById } from "@/lib/intake";
import { r2, R2_BUCKET } from "@/lib/r2";
import { asciiFileName, sanitizeFileName } from "@/lib/download";
import { buildIntakeDocumentEntries } from "@/lib/intake-documents";
import { buildIntakeSummary } from "@/lib/intake-summary";

export const runtime = "nodejs";

const MAX_TOTAL_BYTES = 150 * 1024 * 1024;

/**
 * Staff-only ZIP of every document attached to an intake submission, plus a
 * plain-text summary and structured JSON. Missing R2 objects are skipped and
 * listed in `missing-files.txt` rather than failing the whole download.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUserApi();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const sub = await loadIntakeSubmissionById(id);
  if (!sub) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const missing: string[] = [];
  let total = 0;

  for (const entry of buildIntakeDocumentEntries(sub)) {
    try {
      const obj = await r2.send(
        new GetObjectCommand({ Bucket: R2_BUCKET, Key: entry.path })
      );
      const bytes = await obj.Body?.transformToByteArray();
      if (!bytes) {
        missing.push(entry.label);
        continue;
      }
      total += bytes.byteLength;
      if (total > MAX_TOTAL_BYTES) {
        return NextResponse.json(
          { error: "เอกสารรวมมีขนาดเกิน 150 MB กรุณาดาวน์โหลดทีละไฟล์" },
          { status: 413 }
        );
      }
      zip.file(entry.zipEntry, bytes, { compression: "STORE" });
    } catch {
      missing.push(entry.label);
    }
  }

  zip.file("00-summary.txt", buildIntakeSummary(sub), { compression: "DEFLATE" });
  zip.file("00-data.json", JSON.stringify(sub, null, 2), { compression: "DEFLATE" });
  if (missing.length) {
    zip.file(
      "missing-files.txt",
      `ไม่พบไฟล์ต่อไปนี้ในระบบ:\n${missing.map((label) => `- ${label}`).join("\n")}\n`,
      { compression: "DEFLATE" }
    );
  }

  const buffer = await zip.generateAsync({ type: "nodebuffer" });
  const base = sanitizeFileName(`intake-${sub.name_th || "company"}-${sub.id.slice(0, 6)}`);
  const fileName = `${base}.zip`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${asciiFileName(
        fileName
      )}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
    },
  });
}
