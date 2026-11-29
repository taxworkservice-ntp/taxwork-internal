import { NextResponse, type NextRequest } from "next/server";
import { DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { r2, R2_BUCKET, signedUrl } from "@/lib/r2";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { asciiFileName } from "@/lib/download";
import { intakeStatus, isValidIntakePath, loadIntakeByToken } from "@/lib/intake";

export const runtime = "nodejs";

function contentTypeFor(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

/**
 * Token-gated read access for files the prospect uploaded to this link.
 * Returns a short-lived signed R2 URL (never exposes the object publicly) and
 * lets the form render thumbnails / open the uploaded document for review.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const rl = rateLimit(clientKey(request.headers, "onboard-file"), 300, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "คำขอบ่อยเกินไป กรุณาลองใหม่อีกครั้ง" }, { status: 429 });

  const found = await loadIntakeByToken(token);
  if (!found || intakeStatus(found.link) !== "open") {
    return NextResponse.json({ error: "ลิงก์ไม่ถูกต้องหรือหมดอายุ" }, { status: 403 });
  }

  const path = request.nextUrl.searchParams.get("path") ?? "";
  if (!isValidIntakePath(path, found.link.id)) {
    return NextResponse.json({ error: "ไม่พบไฟล์" }, { status: 404 });
  }

  const name = path.split("/").pop() || "file";
  const url = await signedUrl(
    new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: path,
      ResponseContentDisposition: `inline; filename="${asciiFileName(name)}"`,
      ResponseContentType: contentTypeFor(path),
    })
  );

  const response = NextResponse.redirect(url, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/**
 * Token-gated deletion for a prospect's own upload. Used when they remove or
 * replace a document so the R2 object doesn't linger. Only allowed while the
 * link is still open (submitted links are immutable).
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const rl = rateLimit(clientKey(request.headers, "onboard-file-delete"), 60, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "คำขอบ่อยเกินไป กรุณาลองใหม่อีกครั้ง" }, { status: 429 });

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

  const path = String(body.path ?? "");
  if (!isValidIntakePath(path, found.link.id)) {
    return NextResponse.json({ error: "ไม่พบไฟล์" }, { status: 404 });
  }

  try {
    await r2.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: path }));
  } catch {
    return NextResponse.json({ error: "ลบไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
