"use client";

import { useEffect, useRef, useState } from "react";
import type { FirmBranding } from "@/lib/branding";
import type { IntakeSubmission } from "@/lib/intake";
import EvidenceSheet, { type EvidenceData } from "@/components/evidence-sheet";
import ExampleDialog, { type ExampleTab } from "./example-dialog";
import {
  clearOnboardDraft,
  loadOnboardDraft,
  saveOnboardDraft,
  type StoredOnboardDraft,
} from "@/lib/onboard-draft";
import {
  INTAKE_TIMELINE_NOTE,
  INTAKE_MIN_SHAREHOLDERS,
  INTAKE_MAX_SHAREHOLDERS,
  hasCompleteShareholderDocs,
  shareholderIdDocs,
} from "@/lib/intake-shared";
import {
  autofillRemainingPercent,
  formatSharePercent,
  parseSharePercent,
  sumSharePercents,
} from "@/lib/share-percent";

type Sh = {
  key: string;
  name: string;
  percent: string;
  isDirector: boolean;
  phone: string;
  email: string;
  idCardFrontPath: string;
  idCardFrontName: string;
  idCardBackPath: string;
  idCardBackName: string;
  houseRegPath: string;
  houseRegName: string;
};

function newSh(): Sh {
  return {
    key: Math.random().toString(36).slice(2),
    name: "",
    percent: "",
    isDirector: false,
    phone: "",
    email: "",
    idCardFrontPath: "",
    idCardFrontName: "",
    idCardBackPath: "",
    idCardBackName: "",
    houseRegPath: "",
    houseRegName: "",
  };
}

function shDocCount(s: Sh): number {
  const { front, back } = shareholderIdDocs(s);
  return [front, back, s.houseRegPath].filter(Boolean).length;
}

/** Small thumbnail/link tile used in the review step. */
function DocTile({ label, path, href }: { label: string; path: string; href: string }) {
  const isImage = /\.(png|jpe?g|webp)$/i.test(path);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group overflow-hidden rounded-lg border border-neutral-200 bg-white transition-colors hover:border-neutral-300"
    >
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={href} alt={label} className="h-24 w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex h-24 items-center justify-center bg-neutral-50 text-xs font-semibold text-neutral-500">
          PDF
        </div>
      )}
      <div className="truncate px-2 py-1.5 text-[11px] text-neutral-600 group-hover:text-neutral-900" title={label}>
        {label}
      </div>
    </a>
  );
}

const WIZARD_STEPS = [
  { label: "ข้อมูลบริษัท", short: "บริษัท" },
  { label: "ที่ตั้งและเอกสารบริษัท", short: "ที่ตั้ง" },
  { label: "ผู้ถือหุ้นและเอกสาร", short: "ผู้ถือหุ้น" },
  { label: "ผู้ติดต่อและลายมือชื่อ", short: "ติดต่อ" },
  { label: "ตรวจสอบและส่ง", short: "ตรวจสอบ" },
] as const;

function mimeFor(file: File): string {
  if (file.type) {
    const type = file.type.toLowerCase();
    return type === "image/jpg" || type === "image/pjpeg" ? "image/jpeg" : type;
  }
  const l = file.name.toLowerCase();
  if (l.endsWith(".pdf")) return "application/pdf";
  if (l.endsWith(".png")) return "image/png";
  if (l.endsWith(".webp")) return "image/webp";
  if (l.endsWith(".jpg") || l.endsWith(".jpeg") || l.endsWith(".jpe")) return "image/jpeg";
  return "";
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const ALLOWED_UPLOAD_EXTENSIONS = ["jpg", "jpeg", "jpe", "png", "webp", "pdf"];

function validateUpload(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "heic" || ext === "heif") {
    return "ไม่รองรับไฟล์ HEIC — กรุณาแปลงเป็น JPG หรือบันทึกภาพหน้าจอก่อนแนบ";
  }
  if (ext && !ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
    return "รองรับเฉพาะไฟล์ JPG, PNG, WebP และ PDF";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "ไฟล์มีขนาดเกิน 10 MB — กรุณาลดขนาดไฟล์หรือบันทึกภาพหน้าจอใหม่";
  }
  const type = file.type || mimeFor(file);
  if (!ALLOWED_UPLOAD_TYPES.includes(type)) {
    return "รองรับเฉพาะไฟล์ JPG, PNG, WebP และ PDF";
  }
  return null;
}

function SectionTitle({ step, done, children }: { step: string; done?: boolean; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-semibold leading-snug">
      <span
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs text-white ${
          done ? "bg-emerald-500" : "bg-neutral-900"
        }`}
      >
        {done ? "✓" : step}
      </span>
      {children}
    </h2>
  );
}

function ReviewRow({
  title,
  lines,
  onEdit,
}: {
  title: string;
  lines: string[];
  onEdit: () => void;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-neutral-800">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 text-[13px] font-medium text-blue-700 hover:underline"
        >
          แก้ไข
        </button>
      </div>
      <ul className="mt-1.5 space-y-0.5 text-[13px] leading-relaxed text-neutral-600">
        {lines.length ? (
          lines.map((line, i) => <li key={i}>{line}</li>)
        ) : (
          <li>—</li>
        )}
      </ul>
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">{children}</p>;
}

function Field({
  label,
  required,
  value,
  onChange,
  onBlur,
  placeholder,
  hint,
  missing,
  inputMode,
  type = "text",
}: {
  label: string;
  required?: boolean;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  hint?: React.ReactNode;
  missing?: boolean;
  inputMode?: "text" | "tel" | "email" | "numeric" | "decimal";
  type?: string;
}) {
  return (
    <label className="block" data-missing={missing ? "true" : undefined}>
      <span className={`mb-1 block text-sm font-medium ${missing ? "text-red-700" : "text-neutral-700"}`}>
        {label} {required ? <span className="text-red-500">*</span> : <span className="text-neutral-500">(ไม่บังคับ)</span>}
      </span>
      <input
        className={`input text-base sm:text-sm ${missing ? "border-red-400 bg-red-50/40" : ""}`}
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={missing || undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      {missing && <p className="mt-1 text-[12px] font-medium text-red-600">กรุณากรอกข้อมูลในช่องนี้</p>}
      {hint && <Hint>{hint}</Hint>}
    </label>
  );
}

function UploadBox({
  label,
  required,
  hint,
  uploadedName,
  path,
  previewHref,
  busy,
  accept,
  missing,
  error,
  onExample,
  onPick,
  onRemove,
}: {
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  uploadedName: string;
  path: string;
  previewHref: string;
  busy: boolean;
  accept: string;
  missing?: boolean;
  error?: string | null;
  onExample?: () => void;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const formats = accept.includes("pdf") ? "JPG, PNG, WebP หรือ PDF" : "JPG, PNG หรือ WebP";
  const hasFile = Boolean(path);
  const isImage = /\.(png|jpe?g|webp)$/i.test(path || uploadedName);
  const showRequiredError = Boolean(missing) && !hasFile;
  const pick = (input: HTMLInputElement) => {
    const f = input.files?.[0];
    if (f) onPick(f);
    input.value = "";
  };
  return (
    <div
      data-missing={showRequiredError ? "true" : undefined}
      className={`rounded-xl border p-3 transition-colors ${
        showRequiredError
          ? "border-red-300 bg-red-50/50"
          : hasFile
            ? "border-emerald-200 bg-emerald-50/30"
            : "border-dashed border-neutral-300 bg-neutral-50"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-neutral-800">
            {label} {required && <span className="text-red-500">*</span>}
          </p>
          {hint && <Hint>{hint}</Hint>}
        </div>
        {hasFile && (
          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            ✓ แนบแล้ว
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn px-3 py-2 text-sm"
          onClick={() => ref.current?.click()}
          disabled={busy}
        >
          {busy ? "กำลังอัปโหลด…" : hasFile ? "เปลี่ยนไฟล์" : "แนบไฟล์"}
        </button>
        <button
          type="button"
          className="btn px-3 py-2 text-sm sm:hidden"
          onClick={() => cameraRef.current?.click()}
          disabled={busy}
        >
          ถ่ายรูป
        </button>
        {onExample && (
          <button
            type="button"
            onClick={onExample}
            className="ml-auto text-[13px] font-medium text-blue-700 hover:underline"
          >
            ดูตัวอย่าง
          </button>
        )}
      </div>

      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
        1 ไฟล์ · {formats} · ไม่เกิน 10 MB
      </p>

      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => pick(e.currentTarget)} />
      <input
        ref={cameraRef}
        type="file"
        accept={accept}
        capture="environment"
        className="hidden"
        onChange={(e) => pick(e.currentTarget)}
      />

      {showRequiredError && (
        <p className="mt-2 text-[13px] font-medium text-red-600">ยังไม่ได้แนบเอกสารนี้</p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">
          {error}
        </p>
      )}

      {hasFile && (
        <div className="mt-2 flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-2">
          {isImage ? (
            <a href={previewHref} target="_blank" rel="noopener noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewHref}
                alt={uploadedName || label}
                className="h-14 w-20 rounded border border-neutral-200 object-cover"
                loading="lazy"
              />
            </a>
          ) : (
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600"
            >
              PDF
            </a>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-neutral-800" title={uploadedName}>
              {uploadedName || "แนบไฟล์แล้ว"}
            </p>
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-medium text-blue-700 hover:underline"
            >
              เปิดดูไฟล์
            </a>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("ลบไฟล์นี้ออก?")) onRemove();
            }}
            className="shrink-0 text-[13px] font-medium text-red-600 hover:underline"
          >
            ลบ
          </button>
        </div>
      )}
    </div>
  );
}

function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ref.current;
    if (!c) return;
    drawing.current = true;
    c.setPointerCapture(e.pointerId);
    const ctx = c.getContext("2d")!;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const { x, y } = point(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const { x, y } = point(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  function end() {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(ref.current?.toDataURL("image/png") ?? "");
  }
  function clear() {
    const c = ref.current;
    if (!c) return;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    onChange("");
  }
  return (
    <div className="space-y-1">
      <canvas
        ref={ref}
        width={640}
        height={150}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        className="h-36 w-full touch-none rounded-lg border border-neutral-300 bg-white"
        style={{ touchAction: "none" }}
      />
      <button type="button" className="btn text-xs" onClick={clear}>
        ล้างลายมือชื่อ
      </button>
    </div>
  );
}

export default function OnboardForm({
  token,
  branding,
  initial,
  expiresAt,
}: {
  token: string;
  branding: FirmBranding;
  initial: IntakeSubmission | null;
  expiresAt: string | null;
}) {
  const [f, setF] = useState({
    name_th: initial?.name_th ?? "",
    name_en: initial?.name_en ?? "",
    company_email: initial?.company_email ?? "",
    company_phone: initial?.company_phone ?? "",
    reg_date: initial?.reg_date ?? "",
    capital_registered: initial?.capital_registered != null ? String(initial.capital_registered) : "",
    capital_paid: initial?.capital_paid != null ? String(initial.capital_paid) : "",
    business_desc: initial?.business_desc ?? "",
    contact_name: initial?.contact_name ?? "",
    contact_position: initial?.contact_position ?? "",
    contact_phone: initial?.contact_phone ?? "",
    contact_email: initial?.contact_email ?? "",
    notes: initial?.notes ?? "",
  });
  const [companyHouse, setCompanyHouse] = useState({
    path: initial?.company_house_path ?? "",
    name: initial?.company_house_path ? "แนบแล้ว" : "",
  });
  const [companyMap, setCompanyMap] = useState({
    path: initial?.company_map_path ?? "",
    name: initial?.company_map_path ? "แนบแล้ว" : "",
  });
  const [mapDesc, setMapDesc] = useState(initial?.company_map_desc ?? "");
  const [shs, setShs] = useState<Sh[]>(() => {
    if (initial?.shareholders?.length) {
      return initial.shareholders.map((s) => {
        const { front, back } = shareholderIdDocs(s);
        return {
          key: Math.random().toString(36).slice(2),
          name: s.name ?? "",
          percent: s.percent ?? "",
          isDirector: Boolean(s.isDirector),
          phone: s.phone ?? "",
          email: s.email ?? "",
          idCardFrontPath: front,
          idCardFrontName: front ? "แนบแล้ว" : "",
          idCardBackPath: back,
          idCardBackName: back ? "แนบแล้ว" : "",
          houseRegPath: s.houseRegPath ?? "",
          houseRegName: s.houseRegPath ? "แนบแล้ว" : "",
        };
      });
    }
    return [newSh(), newSh()];
  });
  const [consent, setConsent] = useState(Boolean(initial?.consent_at));
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState<{ kind: string; message: string } | null>(null);
  const [ref, setRef] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [exampleTab, setExampleTab] = useState<ExampleTab | null>(null);
  const [step, setStep] = useState(0);
  const [showMissing, setShowMissing] = useState(false);
  const [autoFilledKey, setAutoFilledKey] = useState<string | null>(null);
  const [draftChecked, setDraftChecked] = useState(false);
  const [restorePrompt, setRestorePrompt] = useState<StoredOnboardDraft | null>(null);

  useEffect(() => {
    const draft = loadOnboardDraft(token, expiresAt);
    if (draft) setRestorePrompt(draft);
    else setDraftChecked(true);
  }, [token, expiresAt]);

  useEffect(() => {
    if (!draftChecked || restorePrompt || ref) return;
    const hasContent =
      Object.values(f).some((value) => value.trim()) ||
      Boolean(companyHouse.path || companyMap.path || mapDesc.trim()) ||
      shs.some(
        (s) =>
          s.name.trim() ||
          s.phone.trim() ||
          s.email.trim() ||
          s.percent.trim() ||
          s.idCardFrontPath ||
          s.idCardBackPath ||
          s.houseRegPath
      );
    if (!hasContent) {
      clearOnboardDraft(token);
      return;
    }
    const timer = window.setTimeout(() => {
      saveOnboardDraft(token, { step, f, companyHouse, companyMap, mapDesc, shs });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [draftChecked, restorePrompt, ref, token, step, f, companyHouse, companyMap, mapDesc, shs]);

  useEffect(() => {
    if (!draftChecked || restorePrompt) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step, draftChecked, restorePrompt]);

  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const setSh = (key: string, patch: Partial<Sh>) => {
    if (patch.percent !== undefined) setAutoFilledKey(null);
    setShs((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const percentOf = (s: Sh) => parseSharePercent(s.percent);
  function autofillOnBlur(blurred: Sh) {
    if (parseSharePercent(blurred.percent) == null) return;
    const result = autofillRemainingPercent(shs.map((s) => s.percent));
    if (!result) return;
    const target = shs[result.index];
    if (!target) return;
    setShs((prev) =>
      prev.map((s) => (s.key === target.key ? { ...s, percent: result.value } : s))
    );
    setAutoFilledKey(target.key);
  }
  function addShareholder() {
    setAutoFilledKey(null);
    setShs((prev) => [...prev, newSh()]);
  }
  const shsInfoOk =
    shs.length >= INTAKE_MIN_SHAREHOLDERS &&
    shs.every((s) => s.name.trim() && s.phone.trim() && emailOk(s.email) && percentOf(s) != null);
  const shsDocsOk =
    shs.length >= INTAKE_MIN_SHAREHOLDERS &&
    shs.every((s) => hasCompleteShareholderDocs(s));
  const percentSum = sumSharePercents(shs.map((s) => s.percent));
  const percentOk =
    shs.length >= INTAKE_MIN_SHAREHOLDERS &&
    shs.every((s) => percentOf(s) != null) &&
    Math.abs(percentSum - 100) < 0.01;
  const percentFormatted = formatSharePercent(percentSum);
  const emptyPercentCount = shs.filter((s) => s.percent.trim() === "").length;
  const invalidPercentCount = shs.filter(
    (s) => s.percent.trim() !== "" && percentOf(s) == null
  ).length;
  const percentSummary = (() => {
    if (invalidPercentCount > 0) {
      return {
        tone: "text-red-600",
        text: "กรุณาระบุสัดส่วนหุ้นเป็นตัวเลข 0–100",
      };
    }
    if (percentOk) {
      return {
        tone: "text-emerald-600",
        text: "✓ สัดส่วนหุ้นรวม 100% ถูกต้อง",
      };
    }
    const over = percentSum - 100;
    if (over > 0.01) {
      return {
        tone: "text-red-600",
        text: `สัดส่วนหุ้นรวม ${percentFormatted}% — เกิน ${formatSharePercent(over)}%`,
      };
    }
    if (emptyPercentCount > 0) {
      if (Math.abs(over) <= 0.01) {
        return {
          tone: "text-red-600",
          text: "สัดส่วนรวมครบ 100% แล้ว แต่ยังมีผู้ถือหุ้นที่ไม่ได้ระบุสัดส่วน — กรุณาปรับสัดส่วนเดิมหรือลบรายชื่อ",
        };
      }
      const remaining = formatSharePercent(100 - percentSum);
      return {
        tone: "text-amber-700",
        text: `สัดส่วนหุ้นรวม ${percentFormatted}% · เหลืออีก ${remaining}%${
          emptyPercentCount > 1 ? ` สำหรับอีก ${emptyPercentCount} ท่าน` : ""
        }`,
      };
    }
    return {
      tone: "text-red-600",
      text: `สัดส่วนหุ้นรวม ${percentFormatted}% — ต้องเท่ากับ 100%`,
    };
  })();
  const shsDone = shsInfoOk && percentOk;
  const steps = [
    { label: "ชื่อบริษัท", done: Boolean(f.name_th.trim()) && Boolean(f.name_en.trim()) },
    { label: "ติดต่อบริษัท", done: emailOk(f.company_email) && Boolean(f.company_phone.trim()) },
    { label: "ทะเบียนบ้าน", done: Boolean(companyHouse.path) },
    { label: "แผนที่", done: Boolean(companyMap.path) },
    { label: "ผู้ถือหุ้น", done: shsDone },
    { label: "บัตรประจำตัวประชาชน + ทะเบียนบ้าน", done: shsDocsOk },
    {
      label: "ผู้ติดต่อ",
      done: Boolean(f.contact_name.trim()) && Boolean(f.contact_phone.trim()) && emailOk(f.contact_email),
    },
    {
      label: "ลงนาม",
      done: Boolean(f.contact_name.trim()) && (Boolean(signatureDataUrl) || Boolean(initial?.signature_path)) && consent,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;
  const dataDone = [steps[0], steps[1], steps[4], steps[6], steps[7]].filter((s) => s.done).length;
  const dataTotal = 5;
  const docTotal = 2 + shs.length * 3;
  const docDone =
    (companyHouse.path ? 1 : 0) +
    (companyMap.path ? 1 : 0) +
    shs.reduce((sum, s) => sum + shDocCount(s), 0);
  const docComplete = docDone >= docTotal;
  const signatureMissing = showMissing && !signatureDataUrl && !initial?.signature_path;
  const consentMissing = showMissing && !consent;
  const reviewDocs = [
    companyHouse.path ? { label: "สำเนาทะเบียนบ้าน (ที่ตั้งบริษัท)", path: companyHouse.path } : null,
    companyMap.path ? { label: "ภาพหน้าจอแผนที่ Google Maps", path: companyMap.path } : null,
    ...shs.flatMap((s, i) => {
      const { front, back } = shareholderIdDocs(s);
      const who = s.name || `ผู้ถือหุ้นลำดับที่ ${i + 1}`;
      return [
        front ? { label: `บัตรประจำตัวประชาชน (ด้านหน้า) — ${who}`, path: front } : null,
        back ? { label: `บัตรประจำตัวประชาชน (ด้านหลัง) — ${who}`, path: back } : null,
        s.houseRegPath ? { label: `สำเนาทะเบียนบ้าน — ${who}`, path: s.houseRegPath } : null,
      ];
    }),
  ].filter((doc): doc is { label: string; path: string } => Boolean(doc));
  const secDone = [
    steps[0].done && steps[1].done,
    steps[2].done && steps[3].done,
    steps[4].done && steps[5].done,
    steps[6].done && steps[7].done,
  ];

  function stepValid(n: number): boolean {
    switch (n) {
      case 0:
        return Boolean(
          f.name_th.trim() &&
            f.name_en.trim() &&
            f.company_phone.trim() &&
            emailOk(f.company_email)
        );
      case 1:
        return Boolean(companyHouse.path && companyMap.path);
      case 2:
        return shs.length >= INTAKE_MIN_SHAREHOLDERS && shsInfoOk && percentOk && shsDocsOk;
      case 3:
        return (
          Boolean(f.contact_name.trim()) &&
          Boolean(f.contact_phone.trim()) &&
          emailOk(f.contact_email) &&
          (Boolean(signatureDataUrl) || Boolean(initial?.signature_path)) &&
          consent
        );
      default:
        return allDone;
    }
  }

  function stepError(n: number, values: Sh[] = shs): string {
    switch (n) {
      case 0:
        if (!f.name_th.trim() || !f.name_en.trim())
          return "กรุณากรอกชื่อบริษัททั้งภาษาไทยและภาษาอังกฤษ";
        if (!emailOk(f.company_email)) return "กรุณากรอกอีเมลบริษัทให้ถูกต้อง";
        if (!f.company_phone.trim()) return "กรุณากรอกหมายเลขโทรศัพท์ของบริษัท";
        return "";
      case 1:
        if (!companyHouse.path) return "กรุณาแนบสำเนาทะเบียนบ้านของที่ตั้งบริษัท (ไฟล์ที่ 1 จาก 2)";
        if (!companyMap.path) return "กรุณาแนบภาพหน้าจอแผนที่ Google Maps (ไฟล์ที่ 2 จาก 2)";
        return "";
      case 2: {
        if (values.length < INTAKE_MIN_SHAREHOLDERS)
          return `กรุณาระบุผู้ถือหุ้นอย่างน้อย ${INTAKE_MIN_SHAREHOLDERS} ท่าน`;
        const infoOk =
          values.length >= INTAKE_MIN_SHAREHOLDERS &&
          values.every(
            (s) =>
              s.name.trim() &&
              s.phone.trim() &&
              emailOk(s.email) &&
              percentOf(s) != null
          );
        if (!infoOk)
          return "กรุณากรอกชื่อ หมายเลขโทรศัพท์ อีเมล และสัดส่วนหุ้นของผู้ถือหุ้นให้ครบ";
        const total = sumSharePercents(values.map((s) => s.percent));
        const pctOk =
          values.length >= INTAKE_MIN_SHAREHOLDERS &&
          values.every((s) => percentOf(s) != null) &&
          Math.abs(total - 100) < 0.01;
        if (!pctOk) return "สัดส่วนหุ้นรวมต้องเท่ากับ 100%";
        const docsOk =
          values.length >= INTAKE_MIN_SHAREHOLDERS &&
          values.every((s) => hasCompleteShareholderDocs(s));
        if (!docsOk)
          return "กรุณาแนบเอกสารผู้ถือหุ้นให้ครบ 3 ไฟล์ต่อท่าน (บัตรประจำตัวประชาชน ด้านหน้าและด้านหลัง และทะเบียนบ้าน)";
        return "";
      }
      case 3:
        if (!f.contact_name.trim() || !f.contact_phone.trim() || !emailOk(f.contact_email))
          return "กรุณากรอกชื่อ หมายเลขโทรศัพท์ และอีเมลของผู้ติดต่อให้ครบ";
        if (!signatureDataUrl && !initial?.signature_path)
          return "กรุณาลงลายมือชื่อก่อนดำเนินการต่อ";
        if (!consent) return "กรุณายืนยันความยินยอม (PDPA)";
        return "";
      default:
        return "";
    }
  }

  function canJumpTo(target: number): boolean {
    if (target <= step) return true;
    for (let i = 0; i < target; i += 1) {
      if (!stepValid(i)) return false;
    }
    return true;
  }

  function goToStep(target: number) {
    if (!canJumpTo(target)) return;
    setError("");
    setShowMissing(false);
    setStep(target);
  }

  function nextStep() {
    let values = shs;
    if (step === 2) {
      const result = autofillRemainingPercent(shs.map((s) => s.percent));
      if (result) {
        const target = shs[result.index];
        if (target) {
          values = shs.map((s) =>
            s.key === target.key ? { ...s, percent: result.value } : s
          );
          setShs(values);
          setAutoFilledKey(target.key);
        }
      }
    }
    const message = stepError(step, values);
    if (message) {
      setError(message);
      setShowMissing(true);
      window.setTimeout(() => {
        const container = document.getElementById(`onboard-step-${step}`);
        const target = container?.querySelector<HTMLElement>('[data-missing="true"]');
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      return;
    }
    setError("");
    setShowMissing(false);
    setStep((s) => Math.min(s + 1, WIZARD_STEPS.length - 1));
  }

  function prevStep() {
    setError("");
    setShowMissing(false);
    setStep((s) => Math.max(s - 1, 0));
  }

  function resumeDraft() {
    const draft = restorePrompt;
    if (!draft) return;
    setF((prev) => ({ ...prev, ...draft.f }));
    setCompanyHouse(draft.companyHouse);
    setCompanyMap(draft.companyMap);
    setMapDesc(draft.mapDesc);
    setShs(draft.shs.length ? draft.shs : [newSh(), newSh()]);
    setAutoFilledKey(null);
    setStep(Math.min(draft.step, 3));
    setRestorePrompt(null);
    setDraftChecked(true);
  }

  function startOver() {
    clearOnboardDraft(token);
    setRestorePrompt(null);
    setDraftChecked(true);
  }

  function expiryHint(): string | null {
    const e = expiresAt ? new Date(expiresAt).getTime() : NaN;
    if (!Number.isFinite(e)) return null;
    const days = Math.ceil((e - Date.now()) / 86400000);
    if (days < 0) return null;
    if (days <= 7) return `ลิงก์นี้จะหมดอายุในอีก ${days} วัน — กรุณาส่งแบบฟอร์มก่อนหมดอายุ`;
    return null;
  }


  async function upload(kind: string, blob: Blob, fileName: string, contentType: string): Promise<string> {
    const res = await fetch(`/api/onboard/${token}/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, fileName, contentType, size: blob.size }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; path?: string; error?: string };
    if (!res.ok || !data.url || !data.path) throw new Error(data.error || "แนบไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    const put = await fetch(data.url, { method: "PUT", headers: { "Content-Type": contentType }, body: blob });
    if (!put.ok) throw new Error("อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    return data.path;
  }

  function fileHref(path: string): string {
    if (!path) return "";
    return `/api/onboard/${encodeURIComponent(token)}/file?path=${encodeURIComponent(path)}`;
  }

  async function deleteStoredFile(path: string): Promise<void> {
    if (!path) return;
    try {
      await fetch(`/api/onboard/${encodeURIComponent(token)}/file`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
    } catch {
      // Best-effort cleanup; the form no longer references this file.
    }
  }

  async function pick(kind: string, file: File) {
    setError("");
    const problem = validateUpload(file);
    if (problem) {
      setUploadError({ kind, message: problem });
      return;
    }
    const previous =
      kind === "company_house"
        ? companyHouse.path
        : kind === "company_map"
          ? companyMap.path
          : "";
    setUploading(kind);
    setError("");
    setUploadError(null);
    try {
      const path = await upload(kind, file, file.name, mimeFor(file));
      if (kind === "company_house") setCompanyHouse({ path, name: file.name });
      else if (kind === "company_map") setCompanyMap({ path, name: file.name });
      if (previous && previous !== path) void deleteStoredFile(previous);
    } catch (e) {
      setUploadError({ kind, message: e instanceof Error ? e.message : "แนบไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" });
    } finally {
      setUploading("");
    }
  }

  async function pickShFile(sh: Sh, side: "front" | "back" | "house", file: File) {
    setError("");
    const kind = `${sh.key}:${side}`;
    const problem = validateUpload(file);
    if (problem) {
      setUploadError({ kind, message: problem });
      return;
    }
    const previous =
      side === "front"
        ? sh.idCardFrontPath
        : side === "back"
          ? sh.idCardBackPath
          : sh.houseRegPath;
    setUploading(kind);
    setError("");
    setUploadError(null);
    try {
      const uploadKind = side === "house" ? "shareholder_house" : `shareholder_id_${side}`;
      const path = await upload(uploadKind, file, file.name, mimeFor(file));
      if (side === "front") setSh(sh.key, { idCardFrontPath: path, idCardFrontName: file.name });
      else if (side === "back") setSh(sh.key, { idCardBackPath: path, idCardBackName: file.name });
      else setSh(sh.key, { houseRegPath: path, houseRegName: file.name });
      if (previous && previous !== path) void deleteStoredFile(previous);
    } catch (e) {
      setUploadError({ kind, message: e instanceof Error ? e.message : "แนบไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" });
    } finally {
      setUploading("");
    }
  }

  function removeCompanyHouse() {
    setUploadError(null);
    const previous = companyHouse.path;
    setCompanyHouse({ path: "", name: "" });
    void deleteStoredFile(previous);
  }

  function removeCompanyMap() {
    setUploadError(null);
    const previous = companyMap.path;
    setCompanyMap({ path: "", name: "" });
    void deleteStoredFile(previous);
  }

  function removeShFile(sh: Sh, side: "front" | "back" | "house") {
    setUploadError(null);
    const previous =
      side === "front"
        ? sh.idCardFrontPath
        : side === "back"
          ? sh.idCardBackPath
          : sh.houseRegPath;
    if (side === "front") setSh(sh.key, { idCardFrontPath: "", idCardFrontName: "" });
    else if (side === "back") setSh(sh.key, { idCardBackPath: "", idCardBackName: "" });
    else setSh(sh.key, { houseRegPath: "", houseRegName: "" });
    void deleteStoredFile(previous);
  }

  function removeShareholder(sh: Sh) {
    setUploadError(null);
    setAutoFilledKey(null);
    void deleteStoredFile(sh.idCardFrontPath);
    void deleteStoredFile(sh.idCardBackPath);
    void deleteStoredFile(sh.houseRegPath);
    setShs((prev) => prev.filter((item) => item.key !== sh.key));
  }

  async function submit() {
    setError("");
    if (shs.length < INTAKE_MIN_SHAREHOLDERS) {
      setError(`กรุณากรอกข้อมูลผู้ถือหุ้นอย่างน้อย ${INTAKE_MIN_SHAREHOLDERS} ราย`);
      return;
    }
    if (!f.contact_name.trim()) {
      setError("กรุณาระบุชื่อ–นามสกุลของผู้ติดต่อ (ใช้เป็นผู้ลงนาม)");
      return;
    }
    if (!signatureDataUrl && !initial?.signature_path) {
      setError("กรุณาลงลายมือชื่อเพื่อยืนยันข้อมูล");
      return;
    }
    setBusy(true);
    try {
      let signaturePath = initial?.signature_path ?? "";
      if (signatureDataUrl) {
        const blob = await (await fetch(signatureDataUrl)).blob();
        signaturePath = await upload("signature", blob, "signature.png", "image/png");
      }
      const res = await fetch(`/api/onboard/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...f,
          company_house_path: companyHouse.path,
          company_map_path: companyMap.path,
          company_map_desc: mapDesc,
          shareholders: shs.map((s) => ({
            name: s.name,
            percent: s.percent,
            isDirector: s.isDirector,
            phone: s.phone,
            email: s.email,
            idCardFrontPath: s.idCardFrontPath,
            idCardBackPath: s.idCardBackPath,
            houseRegPath: s.houseRegPath,
          })),
          consent,
          signer_name: f.contact_name,
          signature_path: signaturePath,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; ref?: string; submittedAt?: string };
      if (!res.ok) {
        setError(data.error || "ส่งแบบฟอร์มไม่สำเร็จ");
        return;
      }
      setRef(data.ref ?? null);
      setSubmittedAt(data.submittedAt ?? new Date().toISOString());
      clearOnboardDraft(token);
    } catch {
      setError("ส่งแบบฟอร์มไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  // ---- evidence view after submit --------------------------------------
  if (ref) {
    const evidence: EvidenceData = {
      firmName: branding.firmName,
      logoDataUri: branding.logoDataUri,
      ref,
      statusLabel: "รอตรวจสอบ",
      submittedAt: submittedAt ?? new Date().toISOString(),
      nameTh: f.name_th,
      nameEn: f.name_en,
      regDate: f.reg_date,
      capitalRegistered: f.capital_registered,
      capitalPaid: f.capital_paid,
      businessDesc: f.business_desc,
      companyEmail: f.company_email,
      companyPhone: f.company_phone,
      mapDesc,
      contactName: f.contact_name,
      contactPosition: f.contact_position,
      contactPhone: f.contact_phone,
      contactEmail: f.contact_email,
      notes: f.notes,
      shareholders: shs,
      signatureSrc: signatureDataUrl || null,
      signerName: f.contact_name,
      signedAt: submittedAt,
      consentAt: consent ? submittedAt : null,
      docs: [
        companyHouse.name ? { label: "สำเนาทะเบียนบ้าน (ที่ตั้งบริษัท)" } : { label: "" },
        companyMap.name ? { label: "ภาพหน้าจอแผนที่ Google Maps" } : { label: "" },
        ...shs.flatMap((s, i) => {
          const who = s.name || `ผู้ถือหุ้นลำดับที่ ${i + 1}`;
          return [
            { label: `บัตรประจำตัวประชาชน (ด้านหน้า) — ${who}` },
            { label: `บัตรประจำตัวประชาชน (ด้านหลัง) — ${who}` },
            { label: `สำเนาทะเบียนบ้าน — ${who}` },
          ];
        }),
      ].filter((d) => d.label),
      timelineNote: INTAKE_TIMELINE_NOTE,
    };
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            ✓ ส่งข้อมูลเรียบร้อยแล้ว — กรุณาเก็บหลักฐานนี้ไว้
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={() => window.print()}>
              บันทึกเป็น PDF
            </button>
          </div>
        </div>
        <EvidenceSheet data={evidence} />
      </main>
    );
  }

  // ---- draft restore / loading -----------------------------------------
  if (!draftChecked && !restorePrompt) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center px-4 py-8">
        <p className="text-sm text-neutral-500">กำลังโหลดแบบฟอร์ม…</p>
      </main>
    );
  }

  if (restorePrompt) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-4 px-4 py-12">
        {branding.logoDataUri ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={branding.logoDataUri}
            alt={branding.firmName}
            className="h-10 max-w-[60%] object-contain"
          />
        ) : (
          <div className="text-sm font-bold">{branding.firmName}</div>
        )}
        <div className="card w-full space-y-3">
          <p className="text-base font-semibold text-neutral-800">พบข้อมูลที่กรอกค้างไว้</p>
          <p className="text-sm leading-relaxed text-neutral-600">
            บันทึกไว้เมื่อ {new Date(restorePrompt.savedAt).toLocaleString("th-TH")} —
            ต้องการดำเนินการต่อหรือเริ่มใหม่?
          </p>
          <p className="rounded bg-neutral-50 px-2.5 py-2 text-[13px] leading-relaxed text-neutral-600">
            เพื่อความปลอดภัย ลายมือชื่อและความยินยอมต้องยืนยันใหม่
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={resumeDraft}>
              ดำเนินการต่อ
            </button>
            <button type="button" className="btn" onClick={startOver}>
              เริ่มใหม่
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ---- form -------------------------------------------------------------
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <header className="mb-4 flex items-center gap-3">
        {branding.logoDataUri ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={branding.logoDataUri} alt={branding.firmName} className="h-9 max-w-[40%] object-contain" />
        ) : null}
        <div>
          <h1 className="text-xl font-bold">แบบฟอร์มจดทะเบียนบริษัท</h1>
          <p className="mt-0.5 text-[13px] leading-relaxed text-neutral-600">
            {branding.firmName} · สำหรับจดทะเบียนกับกรมพัฒนาธุรกิจการค้า (DBD)
          </p>
          <p className="text-[12px] leading-relaxed text-neutral-500">
            {WIZARD_STEPS.length} ขั้นตอน · ใช้เวลาประมาณ 5–10 นาที · ข้อมูลของท่านจะถูกเก็บเป็นความลับ
          </p>
        </div>
      </header>

      <nav className="mb-4" aria-label="ขั้นตอนการกรอก">
        <ol className="grid grid-cols-5 gap-1">
          {WIZARD_STEPS.map((item, i) => {
            const active = i === step;
            const done = stepValid(i);
            const enabled = canJumpTo(i);
            return (
              <li key={item.label}>
                <button
                  type="button"
                  onClick={() => goToStep(i)}
                  disabled={!enabled}
                  aria-current={active ? "step" : undefined}
                  aria-label={`ขั้นที่ ${i + 1}: ${item.label}`}
                  className="flex w-full flex-col items-center gap-1 rounded-lg px-1 py-2 text-center disabled:cursor-not-allowed"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                      active
                        ? "bg-neutral-900 text-white"
                        : done
                          ? "bg-emerald-500 text-white"
                          : "bg-neutral-200 text-neutral-600"
                    }`}
                  >
                    {done && !active ? "✓" : i + 1}
                  </span>
                  <span
                    className={`hidden text-[11px] leading-tight sm:block ${
                      active ? "font-medium text-neutral-900" : "text-neutral-500"
                    }`}
                  >
                    {item.short}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-200">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${((step + 1) / WIZARD_STEPS.length) * 100}%` }}
          />
        </div>
      </nav>

      <div className="space-y-4">
        <div id="onboard-step-0" className={step === 0 ? "space-y-4" : "hidden"}>
        <section className="card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">เตรียมเอกสารให้พร้อม</h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-neutral-600">
                เตรียมไฟล์ให้พร้อมก่อนเริ่ม เพื่อความรวดเร็วในการกรอก
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                docComplete ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
              }`}
            >
              {docComplete ? `✓ ครบ ${docTotal} ไฟล์` : `รวม ${docTotal} ไฟล์`}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-neutral-200 bg-neutral-50/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-neutral-800">เอกสารบริษัท</h3>
                <span className="text-[11px] font-medium text-neutral-500">2 ไฟล์</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-neutral-600">
                <li className="flex gap-2">
                  <span className="text-neutral-400">•</span>
                  <span>สำเนาทะเบียนบ้าน (ที่ตั้งบริษัท)</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-neutral-400">•</span>
                  <span>ภาพหน้าจอแผนที่ Google Maps</span>
                </li>
              </ul>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-neutral-800">เอกสารผู้ถือหุ้น</h3>
                <span className="text-[11px] font-medium text-neutral-500">3 ไฟล์ต่อท่าน</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-neutral-600">
                <li className="flex gap-2">
                  <span className="text-neutral-400">•</span>
                  <span>บัตรประจำตัวประชาชน (ด้านหน้า)</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-neutral-400">•</span>
                  <span>บัตรประจำตัวประชาชน (ด้านหลัง)</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-neutral-400">•</span>
                  <span>สำเนาทะเบียนบ้าน (หน้าที่ปรากฏชื่อผู้ถือหุ้น)</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-1.5 rounded-lg bg-neutral-50 px-3 py-2.5 text-[12px] leading-relaxed text-neutral-600">
            <p>
              ผู้ถือหุ้น <strong className="font-semibold text-neutral-800">2 ท่าน ใช้ 8 ไฟล์</strong> · 3 ท่าน ใช้ 11 ไฟล์ · เพิ่มท่านละ 3 ไฟล์
            </p>
            <p>JPG, PNG, WebP หรือ PDF · ไฟล์ละไม่เกิน 10 MB · ลงลายมือชื่อในแบบฟอร์ม ไม่ต้องเตรียมไฟล์</p>
            <p>ผู้ถือหุ้นที่อยู่บ้านเดียวกันใช้สำเนาทะเบียนบ้านฉบับเดียวกันได้ โดยแนบในช่องของแต่ละท่าน</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setExampleTab("front")}
              className="btn py-2 text-sm"
            >
              ดูตัวอย่างเอกสาร
            </button>
            <span className="text-[11px] text-neutral-500">บัตรประจำตัวประชาชนต้องไม่หมดอายุ</span>
          </div>

          {expiryHint() && (
            <p className="rounded bg-amber-50 px-2.5 py-2 text-[13px] font-medium leading-relaxed text-amber-800">
              ⏳ {expiryHint()}
            </p>
          )}

          <div className="space-y-2 border-t border-neutral-100 pt-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-neutral-600">ข้อมูลที่กรอก</span>
              <span className="text-neutral-500">{dataDone}/{dataTotal}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-200">
              <div
                className="h-full rounded-full bg-neutral-900 transition-all"
                style={{ width: `${(dataDone / dataTotal) * 100}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-neutral-600">เอกสารแนบ</span>
              <span className={docComplete ? "font-medium text-emerald-600" : "text-neutral-500"}>
                {docDone}/{docTotal}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-200">
              <div
                className={`h-full rounded-full transition-all ${docComplete ? "bg-emerald-500" : "bg-blue-500"}`}
                style={{ width: `${docTotal ? (docDone / docTotal) * 100 : 0}%` }}
              />
            </div>
          </div>

          <p className="rounded bg-neutral-50 px-2.5 py-2 text-[12px] leading-relaxed text-neutral-600">
            {INTAKE_TIMELINE_NOTE}
          </p>
        </section>

        <section className="card space-y-3">
          <SectionTitle step="1" done={secDone[0]}>ส่วนที่ 1 — ข้อมูลนิติบุคคล</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ชื่อบริษัท (ภาษาไทย)" required missing={showMissing && !f.name_th.trim()} value={f.name_th} onChange={(v) => set("name_th", v)} placeholder="บริษัท ตัวอย่าง จำกัด" />
            <Field label="ชื่อบริษัท (ภาษาอังกฤษ)" required missing={showMissing && !f.name_en.trim()} value={f.name_en} onChange={(v) => set("name_en", v)} placeholder="EXAMPLE CO., LTD." hint="ชื่อที่จะใช้จดทะเบียนกับ DBD" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="อีเมลของบริษัท" required missing={showMissing && !emailOk(f.company_email)} inputMode="email" value={f.company_email} onChange={(v) => set("company_email", v)} placeholder="info@company.co.th" />
            <Field label="หมายเลขโทรศัพท์ของบริษัท" required missing={showMissing && !f.company_phone.trim()} inputMode="tel" value={f.company_phone} onChange={(v) => set("company_phone", v)} placeholder="02-000-0000" />
          </div>
          <details className="rounded-lg border border-neutral-200 p-3">
            <summary className="cursor-pointer text-sm font-medium text-neutral-600">ข้อมูลเพิ่มเติม (ถ้ามี)</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <Field label="วันที่จดทะเบียน" type="date" value={f.reg_date} onChange={(v) => set("reg_date", v)} />
              <Field label="ทุนจดทะเบียน" inputMode="numeric" value={f.capital_registered} onChange={(v) => set("capital_registered", v)} placeholder="เช่น 1000000" />
              <Field label="ทุนชำระแล้ว" inputMode="numeric" value={f.capital_paid} onChange={(v) => set("capital_paid", v)} />
            </div>
            <div className="mt-3">
              <Field
                label="ประเภทธุรกิจ / วัตถุประสงค์"
                value={f.business_desc}
                onChange={(v) => set("business_desc", v)}
                placeholder="เช่น ขายของออนไลน์"
              />
            </div>
          </details>
        </section>
        </div>

        <div id="onboard-step-1" className={step === 1 ? "" : "hidden"}>
        <section id="company-docs" className="card scroll-mt-4 space-y-3">
          <SectionTitle step="2" done={secDone[1]}>
            ส่วนที่ 2 — ที่ตั้งสถานประกอบการ <span className="text-sm font-normal text-neutral-500">(2 ไฟล์)</span>
          </SectionTitle>
          <p className="text-[13px] leading-relaxed text-neutral-600">
            แนบเอกสาร 2 ไฟล์ — ไม่ต้องพิมพ์ที่อยู่ · JPG, PNG, WebP หรือ PDF · ไฟล์ละไม่เกิน 10 MB
          </p>
          <UploadBox
            label="สำเนาทะเบียนบ้าน (ที่ตั้งบริษัท)"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf"
            uploadedName={companyHouse.name}
            path={companyHouse.path}
            previewHref={fileHref(companyHouse.path)}
            busy={uploading === "company_house"}
            missing={showMissing && !companyHouse.path}
            error={uploadError?.kind === "company_house" ? uploadError.message : null}
            onExample={() => setExampleTab("house")}
            onPick={(file) => pick("company_house", file)}
            onRemove={removeCompanyHouse}
          />
          <UploadBox
            label="ภาพหน้าจอแผนที่ Google Maps"
            required
            hint="เปิด Google Maps ขยายให้เห็นอาคารและซอย แล้วบันทึกภาพหน้าจอ"
            accept="image/jpeg,image/png,image/webp"
            uploadedName={companyMap.name}
            path={companyMap.path}
            previewHref={fileHref(companyMap.path)}
            busy={uploading === "company_map"}
            missing={showMissing && !companyMap.path}
            error={uploadError?.kind === "company_map" ? uploadError.message : null}
            onPick={(file) => pick("company_map", file)}
            onRemove={removeCompanyMap}
          />
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-neutral-700">
              คำอธิบายเส้นทางโดยสังเขป <span className="text-neutral-500">(ไม่บังคับ)</span>
            </span>
            <textarea className="input text-base sm:text-sm" rows={3} maxLength={500} value={mapDesc} onChange={(e) => setMapDesc(e.target.value)} placeholder="เช่น เข้าซอยสุขุมวิท 24 ตึกสีขาวชั้น 3 ใกล้ BTS พร้อมพงษ์" />
          </label>
        </section>
        </div>

        <div id="onboard-step-2" className={step === 2 ? "" : "hidden"}>
        <section id="shareholder-docs" className="card scroll-mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <SectionTitle step="3" done={secDone[2]}>
              ข้อมูลผู้ถือหุ้นและกรรมการ <span className="text-sm font-normal text-neutral-500">({shs.length}/{INTAKE_MAX_SHAREHOLDERS})</span>
            </SectionTitle>            {shs.length < INTAKE_MAX_SHAREHOLDERS && (
              <button type="button" className="btn py-2 text-sm" onClick={addShareholder}>
                + เพิ่มรายชื่อ
              </button>
            )}
          </div>
          <p className="text-[13px] text-neutral-600">
            ใช้สำหรับยืนยันตัวตนกับ DBD (อย่างน้อย {INTAKE_MIN_SHAREHOLDERS} ท่าน) · ท่านละ 3 ไฟล์
          </p>
          {shs.map((s, i) => (
            <div key={s.key} className="space-y-3 rounded-lg border border-neutral-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-neutral-700">ผู้ถือหุ้นลำดับที่ {i + 1}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      shDocCount(s) === 3 ? "bg-emerald-100 text-emerald-700" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {shDocCount(s)}/3 ไฟล์
                  </span>
                  {autoFilledKey === s.key && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                      เติมอัตโนมัติ
                    </span>
                  )}
                </div>
                {shs.length > INTAKE_MIN_SHAREHOLDERS && (
                  <button type="button" className="text-[13px] text-neutral-500 hover:text-red-600" onClick={() => removeShareholder(s)}>
                    ลบ
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="ชื่อ–นามสกุล" required missing={showMissing && !s.name.trim()} value={s.name} onChange={(v) => setSh(s.key, { name: v })} />
                <Field label="โทรศัพท์" required missing={showMissing && !s.phone.trim()} inputMode="tel" value={s.phone} onChange={(v) => setSh(s.key, { phone: v })} hint="DBD จะส่งรหัสยืนยันไปยังหมายเลขนี้" />
                <Field label="อีเมล" required missing={showMissing && !emailOk(s.email)} inputMode="email" value={s.email} onChange={(v) => setSh(s.key, { email: v })} />
                <Field
                  label="สัดส่วนหุ้น (%)"
                  required
                  missing={showMissing && percentOf(s) == null}
                  inputMode="decimal"
                  value={s.percent}
                  onChange={(v) => setSh(s.key, { percent: v })}
                  onBlur={() => autofillOnBlur(s)}
                  hint={
                    autoFilledKey === s.key
                      ? "เติมอัตโนมัติจากส่วนที่เหลือ · แก้ไขได้"
                      : "สัดส่วนรวมต้องเท่ากับ 100%"
                  }
                />
              </div>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={s.isDirector} onChange={(e) => setSh(s.key, { isDirector: e.target.checked })} />
                เป็นกรรมการ / ผู้มีอำนาจลงนามแทนนิติบุคคล
              </label>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-neutral-800">
                    บัตรประจำตัวประชาชน (ด้านหน้าและด้านหลัง) <span className="text-red-500">*</span>
                  </span>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setExampleTab("front")}
                    className="text-[13px] font-medium text-blue-700 hover:underline"
                  >
                    ดูตัวอย่าง →
                  </button>
                </div>
                <p className="rounded bg-blue-50 px-2.5 py-2 text-[13px] font-medium leading-relaxed text-blue-800">
                  ต้องแนบทั้งด้านหน้าและด้านหลัง และบัตรต้องไม่หมดอายุ
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <UploadBox
                    label="ด้านหน้า"
                    required
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    uploadedName={s.idCardFrontName}
                    path={s.idCardFrontPath}
                    previewHref={fileHref(s.idCardFrontPath)}
                    busy={uploading === `${s.key}:front`}
                    missing={showMissing && !s.idCardFrontPath}
                    error={uploadError?.kind === `${s.key}:front` ? uploadError.message : null}
                    onPick={(file) => pickShFile(s, "front", file)}
                    onRemove={() => removeShFile(s, "front")}
                  />
                  <UploadBox
                    label="ด้านหลัง"
                    required
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    uploadedName={s.idCardBackName}
                    path={s.idCardBackPath}
                    previewHref={fileHref(s.idCardBackPath)}
                    busy={uploading === `${s.key}:back`}
                    missing={showMissing && !s.idCardBackPath}
                    error={uploadError?.kind === `${s.key}:back` ? uploadError.message : null}
                    onPick={(file) => pickShFile(s, "back", file)}
                    onRemove={() => removeShFile(s, "back")}
                  />
                </div>
              </div>
              <div className="space-y-2 rounded-lg border border-neutral-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-neutral-800">
                    สำเนาทะเบียนบ้าน <span className="text-red-500">*</span>
                  </span>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setExampleTab("house")}
                    className="text-[13px] font-medium text-blue-700 hover:underline"
                  >
                    ดูตัวอย่าง →
                  </button>
                </div>
                <Hint>แนบหน้าที่ปรากฏชื่อผู้ถือหุ้น (และหน้ารายการบุคคลในบ้าน หากมี) · ผู้ถือหุ้นที่อยู่บ้านเดียวกันใช้ไฟล์เดียวกันได้ โดยแนบในช่องของแต่ละท่าน</Hint>
                <UploadBox
                  label="สำเนาทะเบียนบ้าน"
                  required
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  uploadedName={s.houseRegName}
                  path={s.houseRegPath}
                  previewHref={fileHref(s.houseRegPath)}
                  busy={uploading === `${s.key}:house`}
                  missing={showMissing && !s.houseRegPath}
                  error={uploadError?.kind === `${s.key}:house` ? uploadError.message : null}
                  onPick={(file) => pickShFile(s, "house", file)}
                  onRemove={() => removeShFile(s, "house")}
                />
              </div>
            </div>
          ))}
          <p
            role="status"
            aria-live="polite"
            className={`text-[13px] font-medium ${percentSummary.tone}`}
          >
            {percentSummary.text}
          </p>
        </section>
        </div>

        <div id="onboard-step-3" className={step === 3 ? "" : "hidden"}>
        <section className="card space-y-3">
          <SectionTitle step="4" done={secDone[3]}>ส่วนที่ 4 — ผู้ติดต่อและลายมือชื่อ</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ชื่อ–นามสกุลผู้ติดต่อ" required missing={showMissing && !f.contact_name.trim()} value={f.contact_name} onChange={(v) => set("contact_name", v)} hint="ผู้ที่สามารถติดต่อประสานงานได้" />
            <Field label="โทรศัพท์" required missing={showMissing && !f.contact_phone.trim()} inputMode="tel" value={f.contact_phone} onChange={(v) => set("contact_phone", v)} />
            <Field label="อีเมล" required missing={showMissing && !emailOk(f.contact_email)} inputMode="email" value={f.contact_email} onChange={(v) => set("contact_email", v)} />
          </div>
          <div
            data-missing={signatureMissing ? "true" : undefined}
            className={`rounded-xl border p-3 ${
              signatureMissing ? "border-red-300 bg-red-50/50" : "border-neutral-200"
            }`}
          >
            <span className={`mb-1 block text-sm font-medium ${signatureMissing ? "text-red-700" : "text-neutral-700"}`}>
              ลายมือชื่อผู้ลงนาม <span className="text-red-500">*</span>
            </span>
            <Hint>
              ลงลายมือชื่อในกรอบด้วยนิ้วหรือเมาส์ · ไม่ต้องเตรียมไฟล์ลายเซ็น · ผู้ลงนาม: “{f.contact_name || "ผู้ติดต่อที่กรอกด้านบน"}”
            </Hint>
            {initial?.signature_path && !signatureDataUrl && (
              <p className="mt-1 text-[13px] text-emerald-700">✓ มีลายมือชื่อที่บันทึกไว้แล้ว (วาดใหม่ได้หากต้องการแก้ไข)</p>
            )}
            <SignaturePad onChange={setSignatureDataUrl} />
            {signatureMissing && (
              <p className="mt-2 text-[13px] font-medium text-red-600">กรุณาลงลายมือชื่อก่อนดำเนินการต่อ</p>
            )}
          </div>
          <label
            data-missing={consentMissing ? "true" : undefined}
            className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
              consentMissing ? "border-red-300 bg-red-50/50 text-red-700" : "border-neutral-200"
            }`}
          >
            <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              ข้าพเจ้ายินยอมให้เก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคลของข้าพเจ้าเพื่อการให้บริการด้านบัญชีและภาษี
              ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 <span className="text-red-500">*</span>
            </span>
          </label>
          {consentMissing && (
            <p className="-mt-1 text-[13px] font-medium text-red-600">กรุณายืนยันความยินยอม (PDPA)</p>
          )}
          <label className="block">
            <span className="label">
              หมายเหตุเพิ่มเติม <span className="text-neutral-500">(ไม่บังคับ)</span>
            </span>
            <textarea className="input h-16 text-base sm:text-sm" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
        </section>
        </div>

        <div id="onboard-step-4" className={step === 4 ? "" : "hidden"}>
          <section className="card space-y-4">
            <SectionTitle step="✓" done>ตรวจสอบข้อมูลก่อนส่ง</SectionTitle>
            <p className="text-[13px] leading-relaxed text-neutral-600">
              โปรดตรวจสอบความถูกต้องอีกครั้ง หากต้องการแก้ไข ให้เลือก “แก้ไข” ในหัวข้อนั้น
            </p>

            <ReviewRow
              title="ข้อมูลบริษัท"
              onEdit={() => goToStep(0)}
              lines={[f.name_th, f.name_en, f.company_email, f.company_phone].filter(Boolean)}
            />
            <ReviewRow
              title="ที่ตั้งและเอกสารบริษัท"
              onEdit={() => goToStep(1)}
              lines={[
                companyHouse.name ? `สำเนาทะเบียนบ้าน: ${companyHouse.name}` : "ยังไม่แนบสำเนาทะเบียนบ้าน",
                companyMap.name ? `ภาพหน้าจอแผนที่: ${companyMap.name}` : "ยังไม่แนบภาพหน้าจอแผนที่",
                mapDesc,
              ].filter(Boolean)}
            />
            <ReviewRow
              title={`ผู้ถือหุ้น (${shs.length} ท่าน)`}
              onEdit={() => goToStep(2)}
              lines={shs.map(
                (s) =>
                  `${s.name || "—"} · ${s.percent || "—"}%${s.isDirector ? " · กรรมการ" : ""} · เอกสาร ${shDocCount(s)}/3 ไฟล์`
              )}
            />
            <ReviewRow
              title="ผู้ติดต่อและลายมือชื่อ"
              onEdit={() => goToStep(3)}
              lines={[
                f.contact_name,
                f.contact_phone,
                f.contact_email,
                signatureDataUrl || initial?.signature_path
                  ? "ลงลายมือชื่อแล้ว"
                  : "ยังไม่ได้ลงลายมือชื่อ",
                consent ? "ยืนยันความยินยอมแล้ว" : "ยังไม่ยืนยันความยินยอม",
              ].filter(Boolean)}
            />

            <div className="rounded-lg border border-neutral-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-neutral-800">เอกสารแนบ</h3>
                <span
                  className={`text-[11px] font-medium ${
                    docComplete ? "text-emerald-600" : "text-amber-700"
                  }`}
                >
                  {docComplete
                    ? `แนบแล้ว ${docDone}/${docTotal} ไฟล์`
                    : `แนบแล้ว ${docDone}/${docTotal} ไฟล์ · ขาดอีก ${docTotal - docDone} ไฟล์`}
                </span>
              </div>
              {reviewDocs.length ? (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {reviewDocs.map((doc, index) => (
                    <DocTile key={`${doc.path}-${index}`} label={doc.label} path={doc.path} href={fileHref(doc.path)} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[13px] text-neutral-500">ยังไม่มีเอกสารแนบ</p>
              )}
              {!docComplete && (
                <button
                  type="button"
                  onClick={() => goToStep(!companyHouse.path || !companyMap.path ? 1 : 2)}
                  className="mt-2 text-[13px] font-medium text-blue-700 hover:underline"
                >
                  ไปแนบเอกสารที่ยังขาด →
                </button>
              )}
            </div>

            <div
              className={`rounded-lg px-3 py-2 text-[13px] font-medium ${
                allDone ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
              }`}
            >
              {allDone && docComplete
                ? "✓ ข้อมูลและเอกสารครบถ้วน พร้อมส่ง"
                : `ยังไม่ครบถ้วน — ข้อมูล ${dataDone}/${dataTotal} · เอกสาร ${docDone}/${docTotal} ไฟล์`}
            </div>
          </section>
        </div>

        {error && (
          <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-neutral-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
          <button
            type="button"
            className="btn flex-1 py-3 text-base disabled:opacity-40 sm:flex-none sm:py-2 sm:text-sm"
            onClick={prevStep}
            disabled={step === 0 || busy}
          >
            ← ย้อนกลับ
          </button>
          <div className="flex shrink-0 flex-col items-center">
            <span className="text-[13px] font-medium text-neutral-600">
              ขั้นที่ {step + 1}/{WIZARD_STEPS.length}
            </span>
            <span className="text-[10px] text-neutral-400 sm:hidden">
              เอกสาร {docDone}/{docTotal}
            </span>
            <span className="hidden text-[10px] text-neutral-400 sm:block">
              เอกสาร {docDone}/{docTotal} · บันทึกร่างอัตโนมัติ
            </span>
          </div>
          {step < WIZARD_STEPS.length - 1 ? (
            <button
              type="button"
              className="btn-primary flex-1 py-3 text-base sm:flex-none sm:py-2 sm:text-sm"
              onClick={nextStep}
              disabled={busy || Boolean(uploading)}
            >
              ถัดไป →
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary flex-1 py-3 text-base sm:flex-none sm:py-2 sm:text-sm"
              onClick={submit}
              disabled={busy || Boolean(uploading) || !allDone}
              title={!allDone ? "กรุณากรอกข้อมูลและแนบเอกสารให้ครบก่อนส่ง" : ""}
            >
              {busy ? "กำลังส่งแบบฟอร์ม…" : "ส่งแบบฟอร์ม"}
            </button>
          )}
        </div>
      </div>

      <ExampleDialog
        open={exampleTab !== null}
        initialTab={exampleTab ?? "front"}
        onClose={() => setExampleTab(null)}
      />
    </main>
  );
}
