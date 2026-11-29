import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { signedUrl, R2_BUCKET } from "@/lib/r2";
import { generatePublicId } from "@/lib/ids";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import {
  loadIntakeByToken,
  intakeStatus,
  intakePathPrefix,
  safeFileName,
  INTAKE_ALLOWED_MIME,
  INTAKE_MAX_FILE_BYTES,
} from "@/lib/intake";

export const runtime = "nodejs";

const KINDS = new Set([
  "company_house",
  "company_map",
  "shareholder_id",
  "shareholder_id_front",
  "shareholder_id_back",
  "shareholder_house",
  "signature",
]);

/**
 * Token-gated presigned upload for the public onboarding form. Files go straight
 * to R2 (bypassing the serverless body-size limit); the returned path is later
 * validated on submit to ensure it lives under this link's folder.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const rl = rateLimit(clientKey(request.headers, "onboard-upload"), 60, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "อัปโหลดบ่อยเกินไป กรุณาลองใหม่อีกครั้ง" }, { status: 429 });

  const found = await loadIntakeByToken(token);
  if (!found || intakeStatus(found.link) !== "open") {
    return NextResponse.json({ error: "ลิงก์ไม่ถูกต้องหรือหมดอายุ" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" }, { status: 400 });
  }

  const kind = String(body.kind ?? "");
  const fileName = String(body.fileName ?? "");
  const contentType = String(body.contentType ?? "");
  const size = Number(body.size ?? 0);

  if (!KINDS.has(kind)) return NextResponse.json({ error: "ไม่รองรับชนิดไฟล์นี้" }, { status: 400 });
  if (!INTAKE_ALLOWED_MIME.includes(contentType)) {
    return NextResponse.json({ error: "รองรับเฉพาะไฟล์ JPG, PNG, WebP และ PDF" }, { status: 400 });
  }
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const extForType: Record<string, string[]> = {
    "application/pdf": ["pdf"],
    "image/png": ["png"],
    "image/webp": ["webp"],
    "image/jpeg": ["jpg", "jpeg", "jpe"],
  };
  if (ext && !extForType[contentType]?.includes(ext)) {
    return NextResponse.json(
      { error: "นามสกุลไฟล์ไม่ตรงกับชนิดไฟล์ (JPG, PNG, WebP หรือ PDF)" },
      { status: 400 }
    );
  }
  if ((kind === "company_map" || kind === "signature") && contentType === "application/pdf") {
    return NextResponse.json({ error: "ไฟล์นี้ต้องเป็นรูปภาพ (JPG, PNG หรือ WebP)" }, { status: 400 });
  }
  if (!(size > 0) || size > INTAKE_MAX_FILE_BYTES) {
    return NextResponse.json({ error: "ไฟล์มีขนาดเกิน 10 MB" }, { status: 400 });
  }

  const key = `${intakePathPrefix(found.link.id)}${kind}-${generatePublicId(8)}-${safeFileName(
    fileName
  )}`;
  const url = await signedUrl(
    new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, ContentType: contentType })
  );
  return NextResponse.json({ url, path: key });
}
