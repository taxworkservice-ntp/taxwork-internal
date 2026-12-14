"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { listClients, type Client } from "@/lib/actions/clients";
import { listContacts, type Contact } from "@/lib/actions/contacts";
import { deleteFileRecord, listWhtFiles, recordFile } from "@/lib/actions/files";
import {
  deleteWhtHistory,
  listWhtHistory,
  saveWhtHistory,
  type WhtHistoryRow,
} from "@/lib/actions/wht-history";
import { whtExportFileName } from "@/lib/file-names";
import { formatThaiDate } from "@/lib/format-date";
import { downloadStoredFile } from "@/lib/download";
import { useClientFavorites } from "@/lib/use-client-favorites";
import EntityPicker, { type EntityItem } from "@/components/entity-picker";
import {
  WHT_CHECKMARK_POS,
  WHT_DESCRIPTION_PRESETS,
  WHT_DESCRIPTION_RATE_MAP,
  WHT_FORM_TYPES,
  WHT_FORM_TYPE_LABELS,
  WHT_PAGE_H,
  WHT_PAGE_W,
  WHT_SIGNATURE_BOX,
  WHT_SIG_FONT_DEFAULT,
  WHT_SIG_FONT_MAX,
  WHT_SIG_FONT_MIN,
  WHT_SIG_OFFSET_LIMIT,
  WHT_STAMP_BOX,
  buildWhtOverlay,
  calcWht,
  checkTaxId,
  clampSigFontSize,
  deleteCustomPreset,
  fmtNum,
  loadCustomPresets,
  loadSigFontSize,
  loadSigOffset,
  maskTaxIdInput,
  parseAmount,
  saveCustomPreset,
  saveSigFontSize,
  saveSigOffset,
  taxIdDigits,
  validateWhtForm,
  whtAmountThaiText,
  type WhtCustomPreset,
  type WhtFormType,
  type WhtFormValues,
} from "@/lib/wht/fields";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={`transition-transform duration-150 ${open ? "rotate-90" : ""}`}
    >
      <path d="M6 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fieldError(
  errors: { field: string; message: string }[],
  field: string
): string | null {
  return errors.find((e) => e.field === field)?.message ?? null;
}

async function fileToDataUri(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const b64 = btoa(binary);
  const mime = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  return `data:${mime};base64,${b64}`;
}

// Typed signature font (preview + PDF share these values).
const SIG_TEXT_FONT = "'Cordia New','Sarabun',sans-serif";

function WhtPreview({
  values,
  signature,
  sigText,
  sigFontSize,
  sigOffsetY,
  stamp,
  showSig,
  showStamp,
}: {
  values: WhtFormValues;
  signature: string | null;
  sigText: string;
  sigFontSize: number;
  sigOffsetY: number;
  stamp: string | null;
  showSig: boolean;
  showStamp: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / WHT_PAGE_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fields = useMemo(() => buildWhtOverlay(values), [values]);
  const check = WHT_CHECKMARK_POS[values.formType];

  return (
    <div ref={wrapRef} className="w-full overflow-hidden rounded border border-neutral-200 bg-neutral-100">
      <div
        style={{
          width: WHT_PAGE_W * scale,
          height: WHT_PAGE_H * scale,
        }}
        className="relative"
      >
        <div
          className="absolute left-0 top-0 origin-top-left bg-white"
          style={{
            width: WHT_PAGE_W,
            height: WHT_PAGE_H,
            transform: `scale(${scale})`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/wht/form_page_final.png"
            alt="แบบฟอร์มหนังสือรับรองการหักภาษี ณ ที่จ่าย"
            style={{
              position: "absolute",
              inset: 0,
              width: WHT_PAGE_W,
              height: WHT_PAGE_H,
            }}
            draggable={false}
          />
          {showSig && signature && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={signature}
              alt="ลายเซ็น"
              style={{
                position: "absolute",
                top: WHT_SIGNATURE_BOX.top + sigOffsetY,
                left: WHT_SIGNATURE_BOX.left,
                width: WHT_SIGNATURE_BOX.width,
                height: WHT_SIGNATURE_BOX.height,
                objectFit: "contain",
              }}
              draggable={false}
            />
          )}
          {showSig && !signature && sigText.trim() && (
            <div
              style={{
                position: "absolute",
                top: WHT_SIGNATURE_BOX.top + sigOffsetY,
                left: WHT_SIGNATURE_BOX.left,
                width: WHT_SIGNATURE_BOX.width,
                height: WHT_SIGNATURE_BOX.height,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                fontFamily: SIG_TEXT_FONT,
                fontSize: sigFontSize,
                lineHeight: 1.2,
                color: "#000",
                overflow: "hidden",
              }}
            >
              {sigText.trim()}
            </div>
          )}
          {showStamp && stamp && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={stamp}
              alt="ตราประทับ"
              style={{
                position: "absolute",
                top: WHT_STAMP_BOX.top,
                left: WHT_STAMP_BOX.left,
                width: WHT_STAMP_BOX.width,
                height: WHT_STAMP_BOX.height,
                objectFit: "contain",
              }}
              draggable={false}
            />
          )}
          <svg
            style={{
              position: "absolute",
              top: check.top - check.fs + 3,
              left: check.left,
              width: check.fs,
              height: check.fs,
            }}
            viewBox="0 0 32 32"
            fill="none"
            stroke="#000"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 6 17 C 6 17, 10 23, 13 25 C 16 19, 22 12, 27 7" />
          </svg>
          {fields.map((f) => (
            <div
              key={f.name}
              style={{
                position: "absolute",
                top: f.top,
                left: f.left,
                fontSize: f.fontSize,
                fontWeight: f.bold ? 700 : 400,
                lineHeight: 1.35,
                whiteSpace: f.wrap ? "normal" : "pre",
                wordBreak: f.wrap ? "break-word" : "normal",
                color: "#000",
                fontFamily: "'Cordia New','Sarabun',sans-serif",
                ...(f.width ? { width: f.width } : {}),
                ...(f.rightAlign ? { textAlign: "right" as const } : {}),
              }}
            >
              {f.value}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function WhtPage() {
  const [values, setValues] = useState<WhtFormValues>(() => ({
    formType: "pnd3",
    certificateNo: "",
    payerName: "",
    payerTaxId: "",
    payerAddress: "",
    payeeName: "",
    payeeTaxId: "",
    payeeAddress: "",
    description: WHT_DESCRIPTION_PRESETS[0],
    issueDate: todayIso(),
    signDate: todayIso(),
    amount: "",
    whtRate: "3",
  }));
  const [descMode, setDescMode] = useState<"preset" | "custom">("preset");
  const [customPresets, setCustomPresets] = useState<WhtCustomPreset[]>([]);

  useEffect(() => {
    setCustomPresets(loadCustomPresets());
  }, []);
  const [signature, setSignature] = useState<string | null>(null);
  const [stamp, setStamp] = useState<string | null>(null);
  const [stampName, setStampName] = useState<string | null>(null);
  const [sigText, setSigText] = useState("");
  const [sigFontSize, setSigFontSize] = useState(WHT_SIG_FONT_DEFAULT);

  useEffect(() => {
    setSigFontSize(loadSigFontSize());
  }, []);

  function changeSigFontSize(delta: number) {
    setSigFontSize((prev) => {
      const next = clampSigFontSize(prev + delta);
      saveSigFontSize(next);
      return next;
    });
  }
  const [showSig, setShowSig] = useState(true);
  const [showStamp, setShowStamp] = useState(true);
  const [sigOffsetY, setSigOffsetY] = useState(0);

  // Export history (latest 15). Expandable rows + paging.
  const [history, setHistory] = useState<WhtHistoryRow[]>([]);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyExpanded, setHistoryExpanded] = useState<string | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [editingFromHistory, setEditingFromHistory] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const HISTORY_PER_PAGE = 5;

  useEffect(() => {
    listWhtHistory()
      .then(setHistory)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setSigOffsetY(loadSigOffset());
  }, []);

  function nudgeSig(delta: number) {
    setSigOffsetY((prev) => {
      const next = Math.max(-WHT_SIG_OFFSET_LIMIT, Math.min(WHT_SIG_OFFSET_LIMIT, prev + delta));
      saveSigOffset(next);
      return next;
    });
  }

  function resetSigOffset() {
    setSigOffsetY(0);
    saveSigOffset(0);
  }
  const [errors, setErrors] = useState<{ field: string; message: string }[]>([]);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Payer/payee pickers: pull name/tax ID/address from the clients and
  // contacts databases. Favorites reuse the shared clients.favorites store
  // (same stars as the Clients page).
  const CONTACT_TYPE_LABELS: Record<Contact["type"], string> = {
    auditor: "ผู้สอบบัญชี",
    accountant: "นักบัญชี",
    both: "ผู้สอบบัญชี + นักบัญชี",
  };

  const { favorites, toggleFav } = useClientFavorites();
  const [dbClients, setDbClients] = useState<Client[]>([]);
  const [dbContacts, setDbContacts] = useState<Contact[]>([]);
  const [dbLoading, setDbLoading] = useState(true);
  const [payerSel, setPayerSel] = useState("");
  const [payeeSel, setPayeeSel] = useState("");
  const [pickerResetKey, setPickerResetKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listClients(), listContacts()])
      .then(([clients, contacts]) => {
        if (cancelled) return;
        setDbClients(clients.filter((c) => c.status === "active"));
        setDbContacts(
          [...contacts].sort((a, b) => a.name.localeCompare(b.name, "th"))
        );
      })
      .catch(() => {
        if (cancelled) return;
        setDbClients([]);
        setDbContacts([]);
      })
      .finally(() => {
        if (!cancelled) setDbLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const payerItems: EntityItem[] = useMemo(
    () =>
      dbClients.map((c) => ({
        key: `client:${c.id}`,
        rawId: c.id,
        kind: "client" as const,
        name: c.name,
        detail: null,
        taxId: c.tax_id,
      })),
    [dbClients]
  );

  const payeeItems: EntityItem[] = useMemo(
    () => [
      ...dbClients.map((c) => ({
        key: `client:${c.id}`,
        rawId: c.id,
        kind: "client" as const,
        name: c.name,
        detail: null,
        taxId: c.tax_id,
      })),
      ...dbContacts.map((c) => ({
        key: `contact:${c.id}`,
        rawId: c.id,
        kind: "contact" as const,
        name: c.name,
        detail: [c.firm, CONTACT_TYPE_LABELS[c.type]].filter(Boolean).join(" · ") || null,
        taxId: c.tax_id,
      })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dbClients, dbContacts]
  );

  function clearPayerErrors() {
    setErrors((prev) =>
      prev.filter(
        (e) => e.field !== "payerName" && e.field !== "payerTaxId" && e.field !== "payerAddress"
      )
    );
  }

  function clearPayeeErrors() {
    setErrors((prev) =>
      prev.filter(
        (e) => e.field !== "payeeName" && e.field !== "payeeTaxId" && e.field !== "payeeAddress"
      )
    );
  }

  function fillPayerFromClient(c: Client) {
    setValues((prev) => ({
      ...prev,
      payerName: c.name ?? "",
      payerTaxId: c.tax_id ? maskTaxIdInput(c.tax_id) : prev.payerTaxId,
      payerAddress: c.address ?? prev.payerAddress,
    }));
    clearPayerErrors();
  }

  function fillPayeeFromClient(c: Client) {
    setValues((prev) => ({
      ...prev,
      payeeName: c.name ?? "",
      payeeTaxId: c.tax_id ? maskTaxIdInput(c.tax_id) : prev.payeeTaxId,
      payeeAddress: c.address ?? prev.payeeAddress,
    }));
    clearPayeeErrors();
  }

  function pickPayer(item: EntityItem) {
    const c = dbClients.find((x) => x.id === item.rawId);
    if (!c) return;
    setPayerSel(item.key);
    fillPayerFromClient(c);
  }

  function pickPayee(item: EntityItem) {
    setPayeeSel(item.key);
    if (item.kind === "client") {
      const c = dbClients.find((x) => x.id === item.rawId);
      if (!c) return;
      fillPayeeFromClient(c);
    } else {
      const c = dbContacts.find((x) => x.id === item.rawId);
      if (!c) return;
      setValues((prev) => ({
        ...prev,
        payeeName: c.name ?? "",
        payeeTaxId: c.tax_id ? maskTaxIdInput(c.tax_id) : prev.payeeTaxId,
        payeeAddress: c.address ?? prev.payeeAddress,
      }));
      clearPayeeErrors();
    }
  }

  const set = (k: keyof WhtFormValues, v: string | WhtFormType) =>
    setValues((prev) => ({ ...prev, [k]: v }));

  const wht = calcWht(values.amount, values.whtRate);
  const thaiText = whtAmountThaiText(wht);

  function pickPreset(value: string) {
    if (value === "__custom") {
      setDescMode("custom");
      return;
    }
    if (value.startsWith("saved:")) {
      const desc = value.slice("saved:".length);
      const saved = customPresets.find((p) => p.description === desc);
      setDescMode("preset");
      setValues((prev) => ({
        ...prev,
        description: desc,
        ...(saved && saved.rate !== "" ? { whtRate: saved.rate } : {}),
      }));
      return;
    }
    setDescMode("preset");
    const rate = WHT_DESCRIPTION_RATE_MAP[value];
    setValues((prev) => ({
      ...prev,
      description: value,
      ...(rate ? { whtRate: rate } : {}),
    }));
  }

  function rememberCustomPreset() {
    const desc = values.description.trim();
    if (!desc) {
      setSubmitMsg("พิมพ์ชื่อรายการก่อนกดจำ");
      return;
    }
    const next = saveCustomPreset(desc, values.whtRate);
    setCustomPresets(next);
    setDescMode("preset");
    setValues((prev) => ({ ...prev, description: desc }));
    setSubmitMsg(`จำ “${desc}” (${values.whtRate || 0}%) ไว้ใช้ครั้งหน้าแล้ว`);
  }

  function forgetCustomPreset(desc: string) {
    setCustomPresets(deleteCustomPreset(desc));
    if (values.description === desc) setDescMode("custom");
  }

  // Current select value: custom typing, a saved preset, or a built-in.
  const descSelectValue =
    descMode === "custom"
      ? "__custom"
      : customPresets.some((p) => p.description === values.description)
        ? `saved:${values.description}`
        : (WHT_DESCRIPTION_PRESETS as readonly string[]).includes(values.description)
          ? values.description
          : "__custom";

  // Image priority: an uploaded image always wins over typed text.
  const typedText = sigText.trim();
  const effectiveSignature = signature;

  async function onImage(
    file: File | undefined,
    kind: "signature" | "stamp"
  ) {
    setSubmitMsg(null);
    if (!file) return;
    if (!/^image\/(png|jpe?g)$/.test(file.type)) {
      setSubmitMsg("ไฟล์ลายเซ็น/ตราต้องเป็น PNG หรือ JPG");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setSubmitMsg("ไฟล์ใหญ่เกินไป (สูงสุด 4 MB)");
      return;
    }
    const uri = await fileToDataUri(file);
    if (kind === "signature") setSignature(uri);
    else setStamp(uri);
  }

  async function download() {
    setSubmitMsg(null);
    const problems = validateWhtForm(values);
    setErrors(problems);
    if (problems.length) {
      setSubmitMsg(`กรุณาตรวจสอบ ${problems.length} จุดที่ยังไม่ถูกต้อง`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/wht/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          // Sign date always follows the payment date (single date field).
          signDate: values.issueDate,
          signatureDataUri: showSig ? effectiveSignature : null,
          signatureText: showSig && !effectiveSignature ? typedText.slice(0, 200) : "",
          signatureFontSize: sigFontSize,
          signatureOffsetY: sigOffsetY,
          stampDataUri: showStamp ? stamp : null,
          hideSignature: !showSig,
          hideStamp: !showStamp,
        }),
      });
      if (!res.ok) {
        let msg = `สร้าง PDF ไม่สำเร็จ (HTTP ${res.status})`;
        try {
          const j = await res.json();
          if (j?.error) msg = j.error;
        } catch {
          /* keep default */
        }
        setSubmitMsg(msg);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const fileName = whtExportFileName({
        formType: values.formType,
        issueDate: values.issueDate,
        certificateNo: values.certificateNo,
        payerName: values.payerName,
        payeeName: values.payeeName,
        amount: values.amount,
        description: values.description,
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);

      // Archive a copy to R2 + the files history (หัก ณ ที่จ่าย tab).
      // Same filename = same certificate: replace the old entry instead of
      // duplicating. Upload the new copy first so a failure keeps the old
      // one intact. A failed archive never fails the download itself.
      let archiveState: "created" | "replaced" | "failed" = "failed";
      try {
        const signRes = await fetch("/api/files/sign-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: "wht", fileName }),
        });
        if (!signRes.ok) throw new Error("sign");
        const { url: putUrl, path } = await signRes.json();
        const putRes = await fetch(putUrl, {
          method: "PUT",
          body: blob,
          headers: { "Content-Type": "application/pdf" },
        });
        if (!putRes.ok) throw new Error("put");
        await recordFile({
          client_id: null,
          storage_path: path,
          file_name: fileName,
          size_bytes: blob.size,
          mime_type: "application/pdf",
          category: "wht",
          note: `ผู้จ่าย ${values.payerName.trim()} → ผู้รับ ${values.payeeName.trim()} · ${WHT_FORM_TYPE_LABELS[values.formType]} · หัก ${fmtNum(wht) || "0.00"} บาท`,
        });
        const stale = (await listWhtFiles()).filter(
          (f) => f.file_name === fileName && f.storage_path !== path
        );
        for (const old of stale) {
          try {
            await fetch("/api/files/delete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ storagePath: old.storage_path }),
            });
          } catch {
            /* best effort — orphaned keys don't affect the listing */
          }
          try {
            await deleteFileRecord(old.id);
          } catch {
            /* already gone */
          }
        }
        archiveState = stale.length ? "replaced" : "created";

        // Snapshot the form values so this certificate can be edited or
        // copied into a new one from the history section. Non-fatal: the
        // download and file archive already succeeded.
        try {
          const currentFile = (await listWhtFiles()).find(
            (f) => f.file_name === fileName && f.storage_path === path
          );
          await saveWhtHistory({
            formType: values.formType,
            certificateNo: values.certificateNo,
            payerName: values.payerName,
            payerTaxId: values.payerTaxId,
            payerAddress: values.payerAddress,
            payeeName: values.payeeName,
            payeeTaxId: values.payeeTaxId,
            payeeAddress: values.payeeAddress,
            description: values.description,
            issueDate: values.issueDate,
            amount: values.amount,
            whtRate: values.whtRate,
            signatureText: typedText,
            fileId: currentFile?.id ?? null,
          });
          listWhtHistory().then(setHistory).catch(() => undefined);
        } catch {
          /* history table missing or write failed — archive still valid */
        }
      } catch {
        archiveState = "failed";
      }
      setSubmitMsg(
        archiveState === "created"
          ? "ดาวน์โหลดแล้ว และบันทึกสำเนาในไฟล์หัก ณ ที่จ่ายแล้ว"
          : archiveState === "replaced"
            ? "ดาวน์โหลดแล้ว และอัปเดตสำเนาเดิมในไฟล์หัก ณ ที่จ่ายแล้ว"
            : "ดาวน์โหลดแล้ว แต่บันทึกสำเนาเข้าไฟล์ไม่สำเร็จ"
      );
    } catch {
      setSubmitMsg("สร้าง PDF ไม่สำเร็จ — ตรวจสอบการเชื่อมต่อแล้วลองใหม่");
    } finally {
      setBusy(false);
    }
  }

  function loadHistoryIntoForm(row: WhtHistoryRow, mode: "edit" | "copy") {
    setValues({
      formType: (WHT_FORM_TYPES as string[]).includes(row.form_type)
        ? (row.form_type as WhtFormType)
        : "pnd3",
      certificateNo: mode === "copy" ? "" : row.certificate_no,
      payerName: row.payer_name,
      payerTaxId: row.payer_tax_id,
      payerAddress: row.payer_address,
      payeeName: row.payee_name,
      payeeTaxId: row.payee_tax_id,
      payeeAddress: row.payee_address,
      description: row.description,
      issueDate: row.issue_date,
      signDate: row.issue_date,
      amount: row.amount,
      whtRate: row.wht_rate,
    });
    setSigText(row.signature_text);
    setSignature(null);
    setErrors([]);
    setSubmitMsg(null);
    setEditingFromHistory(row.id);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function downloadHistory(row: WhtHistoryRow) {
    if (!row.storage_path) return;
    setHistoryBusy(true);
    try {
      await downloadStoredFile({
        storagePath: row.storage_path,
        fileName: row.file_name ?? undefined,
      });
    } catch {
      setSubmitMsg("เปิดไฟล์จากประวัติไม่สำเร็จ");
    } finally {
      setHistoryBusy(false);
    }
  }

  async function removeHistory(row: WhtHistoryRow) {
    setHistoryBusy(true);
    try {
      if (row.storage_path) {
        try {
          await fetch("/api/files/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ storagePath: row.storage_path }),
          });
        } catch {
          /* best effort */
        }
      }
      if (row.file_id) {
        try {
          await deleteFileRecord(row.file_id);
        } catch {
          /* already gone */
        }
      }
      await deleteWhtHistory(row.id);
      setHistory(await listWhtHistory());
      setHistoryExpanded(null);
    } catch {
      setSubmitMsg("ลบประวัติไม่สำเร็จ");
    } finally {
      setHistoryBusy(false);
    }
  }

  const historyPageCount = Math.max(1, Math.ceil(history.length / HISTORY_PER_PAGE));
  const safeHistoryPage = Math.min(historyPage, historyPageCount - 1);
  const historySlice = history.slice(
    safeHistoryPage * HISTORY_PER_PAGE,
    safeHistoryPage * HISTORY_PER_PAGE + HISTORY_PER_PAGE
  );

  const payerCheck = values.payerTaxId.trim()
    ? checkTaxId(values.payerTaxId)
    : null;
  const payeeCheck = values.payeeTaxId.trim()
    ? checkTaxId(values.payeeTaxId)
    : null;

  return (
    <>
      <style>{`@font-face{font-family:'Cordia New';font-style:normal;font-weight:400;src:url('/fonts/cordia-new-regular.ttf') format('truetype');}@font-face{font-family:'Cordia New';font-style:normal;font-weight:700;src:url('/fonts/cordia-new-bold.ttf') format('truetype');}`}</style>
      <h1 className="mb-1 text-lg font-semibold">หัก ณ ที่จ่าย</h1>
      <p className="mb-6 text-xs text-neutral-500">
        กรอกข้อมูลบนแบบฟอร์มหนังสือรับรองการหักภาษี ณ ที่จ่าย แล้วดาวน์โหลด PDF — ข้อมูลไม่ถูกบันทึก
      </p>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div ref={formRef} className="min-w-0 space-y-4">
          {editingFromHistory && (
            <div className="flex flex-wrap items-center gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <span>กำลังดึงข้อมูลจากประวัติ — ตรวจสอบก่อนดาวน์โหลด</span>
              <button
                type="button"
                className="underline"
                onClick={() => setEditingFromHistory(null)}
              >
                ปิด
              </button>
            </div>
          )}
          <section className="card">
            <h2 className="mb-3 font-medium">แบบฟอร์ม</h2>
            <div className="flex flex-wrap gap-2">
              {WHT_FORM_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => set("formType", t)}
                  aria-pressed={values.formType === t}
                  className={
                    values.formType === t
                      ? "btn-primary"
                      : "btn"
                  }
                >
                  {WHT_FORM_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <label className="label" htmlFor="wht-cert">เลขที่ใบรับรอง (ถ้ามี)</label>
              <input
                id="wht-cert"
                className="input"
                placeholder="เช่น WT6908001"
                value={values.certificateNo}
                onChange={(e) => set("certificateNo", e.target.value)}
              />
            </div>
          </section>

          <section className="card">
            <h2 className="mb-3 font-medium">ผู้จ่ายเงิน</h2>
            <EntityPicker
              id="wht-payer-search"
              title="ค้นหาจากฐานข้อมูลลูกค้า"
              meta={dbLoading ? "(กำลังโหลด…)" : `(${dbClients.length} ราย)`}
              placeholder="พิมพ์ชื่อลูกค้า…"
              items={payerItems}
              loading={dbLoading}
              favorites={favorites}
              onToggleFav={toggleFav}
              selectedKey={payerSel}
              onPick={pickPayer}
              onClearSelection={() => setPayerSel("")}
              resetKey={pickerResetKey}
              emptyText="ไม่พบลูกค้าที่ตรง — พิมพ์เองในช่องด้านล่างได้เลย"
              footText="เลือกแล้วแก้ต่อได้ — ดาวซิงก์กับหน้ารายชื่อลูกค้า"
            />
            <div className="space-y-3">
              <div>
                <label className="label" htmlFor="wht-payer-name">ชื่อผู้จ่าย *</label>
                <input
                  id="wht-payer-name"
                  className="input"
                  value={values.payerName}
                  onChange={(e) => set("payerName", e.target.value)}
                />
                {fieldError(errors, "payerName") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "payerName")}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="wht-payer-tax">เลขผู้เสียภาษีผู้จ่าย (13 หลัก) *</label>
                <input
                  id="wht-payer-tax"
                  className="input font-mono"
                  inputMode="numeric"
                  value={values.payerTaxId}
                  onChange={(e) => set("payerTaxId", maskTaxIdInput(e.target.value))}
                />
                {payerCheck && !payerCheck.ok && taxIdDigits(values.payerTaxId).length === 13 && (
                  <p className="mt-1 text-xs text-amber-600">คำเตือน: {payerCheck.reason} — ตรวจสอบอีกครั้ง</p>
                )}
                {fieldError(errors, "payerTaxId") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "payerTaxId")}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="wht-payer-addr">ที่อยู่ผู้จ่าย *</label>
                <textarea
                  id="wht-payer-addr"
                  className="input min-h-16"
                  value={values.payerAddress}
                  onChange={(e) => set("payerAddress", e.target.value)}
                />
                {fieldError(errors, "payerAddress") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "payerAddress")}</p>
                )}
              </div>
            </div>
          </section>

          <section className="card">
            <h2 className="mb-3 font-medium">ผู้รับเงิน</h2>
            <EntityPicker
              id="wht-payee-search"
              title="ค้นหาจากฐานข้อมูลลูกค้าและผู้เกี่ยวข้อง"
              meta={dbLoading ? "(กำลังโหลด…)" : `(${payeeItems.length} รายการ)`}
              placeholder="พิมพ์ชื่อลูกค้าหรือผู้เกี่ยวข้อง…"
              items={payeeItems}
              loading={dbLoading}
              favorites={favorites}
              onToggleFav={toggleFav}
              selectedKey={payeeSel}
              onPick={pickPayee}
              onClearSelection={() => setPayeeSel("")}
              resetKey={pickerResetKey}
              emptyText="ไม่พบที่ตรง — พิมพ์เองในช่องด้านล่างได้เลย"
              footText="เลือกแล้วแก้ต่อได้ — ดาวซิงก์กับหน้ารายชื่อลูกค้า"
            />
            <div className="space-y-3">
              <div>
                <label className="label" htmlFor="wht-payee-name">ชื่อผู้รับ *</label>
                <input
                  id="wht-payee-name"
                  className="input"
                  value={values.payeeName}
                  onChange={(e) => set("payeeName", e.target.value)}
                />
                {fieldError(errors, "payeeName") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "payeeName")}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="wht-payee-tax">เลขผู้เสียภาษีผู้รับ (13 หลัก) *</label>
                <input
                  id="wht-payee-tax"
                  className="input font-mono"
                  inputMode="numeric"
                  value={values.payeeTaxId}
                  onChange={(e) => set("payeeTaxId", maskTaxIdInput(e.target.value))}
                />
                {payeeCheck && !payeeCheck.ok && taxIdDigits(values.payeeTaxId).length === 13 && (
                  <p className="mt-1 text-xs text-amber-600">คำเตือน: {payeeCheck.reason} — ตรวจสอบอีกครั้ง</p>
                )}
                {fieldError(errors, "payeeTaxId") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "payeeTaxId")}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="wht-payee-addr">ที่อยู่ผู้รับ *</label>
                <textarea
                  id="wht-payee-addr"
                  className="input min-h-16"
                  value={values.payeeAddress}
                  onChange={(e) => set("payeeAddress", e.target.value)}
                />
                {fieldError(errors, "payeeAddress") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "payeeAddress")}</p>
                )}
              </div>
            </div>
          </section>

          <section className="card">
            <h2 className="mb-3 font-medium">รายการ</h2>
            <div className="space-y-3">
              <div>
                <label className="label" htmlFor="wht-desc-preset">รายการ</label>
                <select
                  id="wht-desc-preset"
                  className="input mb-2"
                  value={descSelectValue}
                  onChange={(e) => pickPreset(e.target.value)}
                >
                  {WHT_DESCRIPTION_PRESETS.map((p) => (
                    <option key={p} value={p}>
                      {p} ({WHT_DESCRIPTION_RATE_MAP[p]}%)
                    </option>
                  ))}
                  {customPresets.length > 0 && (
                    <optgroup label="★ ที่บันทึกไว้">
                      {customPresets.map((p) => (
                        <option key={p.description} value={`saved:${p.description}`}>
                          {p.description} ({p.rate || 0}%)
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value="__custom">กำหนดเอง…</option>
                </select>
                {(descMode === "custom" || descSelectValue === "__custom") && (
                  <>
                    <input
                      className="input"
                      placeholder="พิมพ์รายการเอง"
                      value={values.description}
                      onChange={(e) => {
                        setDescMode("custom");
                        set("description", e.target.value);
                      }}
                    />
                    <button
                      type="button"
                      className="btn mt-2"
                      onClick={rememberCustomPreset}
                    >
                      ★ จำรายการนี้ ({values.whtRate || 0}%) ไว้ใช้ครั้งหน้า
                    </button>
                  </>
                )}
                {customPresets.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {customPresets.map((p) => (
                      <span
                        key={p.description}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800"
                      >
                        {p.description} ({p.rate || 0}%)
                        <button
                          type="button"
                          className="text-amber-400 hover:text-red-600"
                          title={`ลบ “${p.description}”`}
                          onClick={() => forgetCustomPreset(p.description)}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {fieldError(errors, "description") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "description")}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="wht-issue">วันที่จ่าย * (ใช้เป็นวันที่ลงนามด้วย)</label>
                <input
                  id="wht-issue"
                  type="date"
                  className="input"
                  value={values.issueDate}
                  onChange={(e) => set("issueDate", e.target.value)}
                />
                {values.issueDate ? (
                  <p className="mt-1 text-xs text-neutral-500">
                    วันที่ในเอกสาร: {formatThaiDate(values.issueDate)}
                  </p>
                ) : null}
                {fieldError(errors, "issueDate") && (
                  <p className="mt-1 text-xs text-red-600">{fieldError(errors, "issueDate")}</p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="wht-amount">จำนวนเงิน (บาท) *</label>
                  <input
                    id="wht-amount"
                    className="input font-mono"
                    inputMode="decimal"
                    placeholder="เช่น 50000"
                    value={values.amount}
                    onChange={(e) => set("amount", e.target.value)}
                  />
                  {fieldError(errors, "amount") && (
                    <p className="mt-1 text-xs text-red-600">{fieldError(errors, "amount")}</p>
                  )}
                </div>
                <div>
                  <label className="label" htmlFor="wht-rate">อัตรา (%)</label>
                  <input
                    id="wht-rate"
                    className="input font-mono"
                    inputMode="decimal"
                    list="wht-rate-list"
                    value={values.whtRate}
                    onChange={(e) => set("whtRate", e.target.value)}
                  />
                  <datalist id="wht-rate-list">
                    <option value="1" />
                    <option value="2" />
                    <option value="3" />
                    <option value="5" />
                  </datalist>
                  {fieldError(errors, "whtRate") && (
                    <p className="mt-1 text-xs text-red-600">{fieldError(errors, "whtRate")}</p>
                  )}
                </div>
              </div>
              <div className="rounded bg-neutral-50 p-3 text-sm">
                <div>
                  ภาษีหัก:{" "}
                  <span className="font-mono font-medium">
                    {wht > 0 ? fmtNum(wht) : "—"} บาท
                  </span>
                </div>
                {thaiText && (
                  <div className="mt-1 text-neutral-600">({thaiText})</div>
                )}
                <div className="mt-1">
                  จ่ายสุทธิ:{" "}
                  <span className="font-mono font-medium">
                    {parseAmount(values.amount) > 0
                      ? fmtNum(parseAmount(values.amount) - wht)
                      : "—"}{" "}
                    บาท
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <h2 className="mb-1 font-medium">ลายเซ็น / ตราประทับ</h2>
            <p className="mb-3 text-xs text-neutral-500">
              อัปโหลดรูป หรือพิมพ์ชื่อก็ได้ — ถ้ามีรูปจะใช้รูปก่อนเสมอ ไฟล์อยู่แค่ในเบราว์เซอร์ ไม่ถูกบันทึก
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">ลายเซ็น (รูปมี priority สูงสุด)</label>
                <label
                  htmlFor="wht-sig"
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50/50 px-4 py-4 text-sm font-medium text-blue-700 transition-colors hover:border-blue-500 hover:bg-blue-50"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 16V4M8 8l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
                  </svg>
                  {signature ? "คลิกเพื่อเปลี่ยนรูปภาพ" : "คลิกเพื่อเลือกรูปภาพ"}
                </label>
                <input
                  id="wht-sig"
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => onImage(e.target.files?.[0], "signature")}
                />
                {signature && (
                  <div className="mt-2 flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={signature} alt="ตัวอย่างลายเซ็น" className="h-12 border border-neutral-200 bg-white object-contain" />
                    <button type="button" className="btn !px-2 !py-1 text-xs" onClick={() => setSignature(null)}>
                      เอาออก
                    </button>
                  </div>
                )}
                <div className="my-2 text-xs text-neutral-400">— หรือพิมพ์ชื่อ —</div>
                <input
                  id="wht-sig-text"
                  className="input"
                  placeholder="พิมพ์ชื่อ-นามสกุล"
                  autoComplete="off"
                  value={sigText}
                  onChange={(e) => setSigText(e.target.value)}
                />
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs text-neutral-500">ขนาดตัวอักษร:</span>
                  <button
                    type="button"
                    className="btn !px-2 !py-1 text-xs"
                    onClick={() => changeSigFontSize(-2)}
                    disabled={sigFontSize <= WHT_SIG_FONT_MIN}
                    title="ลดขนาด"
                  >
                    A−
                  </button>
                  <button
                    type="button"
                    className="btn !px-2 !py-1 text-xs"
                    onClick={() => changeSigFontSize(2)}
                    disabled={sigFontSize >= WHT_SIG_FONT_MAX}
                    title="เพิ่มขนาด"
                  >
                    A+
                  </button>
                  <span className="font-mono text-xs text-neutral-600">{sigFontSize}px</span>
                  {sigFontSize !== WHT_SIG_FONT_DEFAULT && (
                    <button
                      type="button"
                      className="text-xs text-blue-600 underline"
                      onClick={() => {
                        setSigFontSize(WHT_SIG_FONT_DEFAULT);
                        saveSigFontSize(WHT_SIG_FONT_DEFAULT);
                      }}
                    >
                      รีเซ็ต
                    </button>
                  )}
                </div>
                {typedText && !signature && (
                  <div className="mt-2 flex items-center gap-2">
                    <div
                      className="flex h-12 flex-1 items-center justify-center overflow-hidden border border-neutral-200 bg-white px-2 text-center"
                      style={{ fontFamily: SIG_TEXT_FONT, fontSize: 20, lineHeight: 1.2 }}
                    >
                      <span className="truncate">{typedText}</span>
                    </div>
                    <button type="button" className="btn !px-2 !py-1 text-xs" onClick={() => setSigText("")}>
                      เอาออก
                    </button>
                  </div>
                )}
                {typedText && signature && (
                  <p className="mt-1 text-xs text-neutral-500">
                    กำลังใช้รูปที่อัปโหลด (รูปชนะข้อความเสมอ)
                  </p>
                )}
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={showSig} onChange={(e) => setShowSig(e.target.checked)} />
                  แสดงลายเซ็นใน PDF
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs text-neutral-500">ตำแหน่ง:</span>
                  <button type="button" className="btn !px-2 !py-1 text-xs" onClick={() => nudgeSig(-5)} title="เลื่อนขึ้น 5px">
                    ▲ ขึ้น
                  </button>
                  <button type="button" className="btn !px-2 !py-1 text-xs" onClick={() => nudgeSig(5)} title="เลื่อนลง 5px">
                    ▼ ลง
                  </button>
                  <span className="font-mono text-xs text-neutral-600">
                    {sigOffsetY > 0 ? `+${sigOffsetY}` : sigOffsetY} px
                  </span>
                  {sigOffsetY !== 0 && (
                    <button type="button" className="text-xs text-blue-600 underline" onClick={resetSigOffset}>
                      รีเซ็ต
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="label" htmlFor="wht-stamp">ตราประทับ</label>
                <label
                  htmlFor="wht-stamp"
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-600 transition-colors hover:border-blue-400 hover:bg-blue-50/40"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <path d="M12 16V4M8 8l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
                  </svg>
                  <span className="truncate">{stampName ?? "เลือกรูปตราประทับ (PNG หรือ JPG)"}</span>
                </label>
                <input
                  id="wht-stamp"
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    setStampName(e.target.files?.[0]?.name ?? null);
                    onImage(e.target.files?.[0], "stamp");
                  }}
                />
                {stamp && (
                  <div className="mt-2 flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={stamp} alt="ตัวอย่างตราประทับ" className="h-12 border border-neutral-200 bg-white object-contain" />
                    <button
                      type="button"
                      className="btn !px-2 !py-1 text-xs"
                      onClick={() => {
                        setStamp(null);
                        setStampName(null);
                      }}
                    >
                      เอาออก
                    </button>
                  </div>
                )}
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={showStamp} onChange={(e) => setShowStamp(e.target.checked)} />
                  แสดงตราใน PDF
                </label>
              </div>
            </div>
          </section>
        </div>

        <div className="min-w-0">
          <div className="xl:sticky xl:top-6">
            <h2 className="mb-3 font-medium">ตัวอย่างก่อนพิมพ์</h2>
            <WhtPreview
              values={{ ...values, signDate: values.issueDate }}
              signature={effectiveSignature}
              sigText={showSig && !effectiveSignature ? typedText : ""}
              sigFontSize={sigFontSize}
              sigOffsetY={sigOffsetY}
              stamp={stamp}
              showSig={showSig}
              showStamp={showStamp}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className="btn-primary" onClick={download} disabled={busy}>
                {busy ? "กำลังสร้าง PDF…" : "ดาวน์โหลด PDF"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => {
                  setPayerSel("");
                  setPayeeSel("");
                  setPickerResetKey((k) => k + 1);
                  setDescMode("preset");
                  setErrors([]);
                  setSubmitMsg(null);
                  setValues({
                    formType: "pnd3",
                    certificateNo: "",
                    payerName: "",
                    payerTaxId: "",
                    payerAddress: "",
                    payeeName: "",
                    payeeTaxId: "",
                    payeeAddress: "",
                    description: WHT_DESCRIPTION_PRESETS[0],
                    issueDate: todayIso(),
                    signDate: todayIso(),
                    amount: "",
                    whtRate: "3",
                  });
                }}
              >
                ล้างฟอร์ม
              </button>
            </div>
            {submitMsg && (
              <p className="mt-2 text-sm text-neutral-600">{submitMsg}</p>
            )}
            {errors.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-600">
                {errors.map((e, i) => (
                  <li key={`${e.field}-${i}`}>{e.message}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Export history — latest 15, expandable + paged. */}
      <section className="card mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">ประวัติที่ออกแล้ว</h2>
          <span className="text-xs text-neutral-500">
            {history.length ? `${history.length} รายการ (ล่าสุด 15)` : ""}
          </span>
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-400">
            ยังไม่มีประวัติ — เมื่อดาวน์โหลด PDF รายการจะปรากฏที่นี่
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded border border-neutral-200">
              <table className="table-base w-full min-w-[640px]">
                <thead>
                  <tr>
                    <th className="w-10"></th>
                    <th>วันที่</th>
                    <th>ผู้จ่าย → ผู้รับ</th>
                    <th>แบบ</th>
                    <th className="text-right">ยอดหัก</th>
                    <th className="w-56"></th>
                  </tr>
                </thead>
                <tbody>
                  {historySlice.map((h) => {
                    const open = historyExpanded === h.id;
                    const d = new Date(h.created_at);
                    const pad = (n: number) => String(n).padStart(2, "0");
                    const dateStr = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
                    return (
                      <Fragment key={h.id}>
                        <tr className={open ? "bg-blue-50/40" : "hover:bg-neutral-50"}>
                          <td>
                            <button
                              type="button"
                              aria-label="รายละเอียด"
                              aria-expanded={open}
                              className="rounded p-1 text-neutral-400 hover:text-neutral-700"
                              onClick={() => setHistoryExpanded(open ? null : h.id)}
                            >
                              <Chevron open={open} />
                            </button>
                          </td>
                          <td className="whitespace-nowrap text-neutral-700">{dateStr}</td>
                          <td className="max-w-64 truncate" title={`${h.payer_name} → ${h.payee_name}`}>
                            {h.payer_name} <span className="text-neutral-400">→</span> {h.payee_name}
                          </td>
                          <td className="whitespace-nowrap">
                            {WHT_FORM_TYPE_LABELS[h.form_type as WhtFormType] ?? h.form_type}
                          </td>
                          <td className="whitespace-nowrap text-right font-mono">
                            {fmtNum(calcWht(h.amount, h.wht_rate)) || "0.00"}
                          </td>
                          <td className="text-right">
                            <span className="inline-flex items-center gap-1.5">
                              {h.storage_path ? (
                                <button
                                  type="button"
                                  className="btn px-2 py-1 text-xs"
                                  disabled={historyBusy}
                                  onClick={() => downloadHistory(h)}
                                >
                                  ดาวน์โหลด
                                </button>
                              ) : (
                                <span className="text-xs text-neutral-400">ไฟล์ถูกลบ</span>
                              )}
                              <button
                                type="button"
                                className="btn px-2 py-1 text-xs"
                                disabled={historyBusy}
                                onClick={() => loadHistoryIntoForm(h, "edit")}
                              >
                                แก้ไข
                              </button>
                              <button
                                type="button"
                                className="btn-primary px-2 py-1 text-xs"
                                disabled={historyBusy}
                                onClick={() => loadHistoryIntoForm(h, "copy")}
                              >
                                ออกใหม่
                              </button>
                              <button
                                type="button"
                                className="btn-danger px-2 py-1 text-xs"
                                disabled={historyBusy}
                                onClick={() => removeHistory(h)}
                              >
                                ลบ
                              </button>
                            </span>
                          </td>
                        </tr>
                        {open && (
                          <tr className="bg-neutral-50/70">
                            <td></td>
                            <td colSpan={5} className="pb-4">
                              <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                                <div>
                                  <span className="text-xs text-neutral-500">ผู้จ่าย</span>
                                  <div className="text-neutral-800">{h.payer_name || "—"}</div>
                                  <div className="font-mono text-xs text-neutral-500">{h.payer_tax_id || "—"}</div>
                                  <div className="text-xs text-neutral-500">{h.payer_address || "—"}</div>
                                </div>
                                <div>
                                  <span className="text-xs text-neutral-500">ผู้รับ</span>
                                  <div className="text-neutral-800">{h.payee_name || "—"}</div>
                                  <div className="font-mono text-xs text-neutral-500">{h.payee_tax_id || "—"}</div>
                                  <div className="text-xs text-neutral-500">{h.payee_address || "—"}</div>
                                </div>
                                <div>
                                  <span className="text-xs text-neutral-500">รายการ</span>
                                  <div className="text-neutral-800">{h.description || "—"}</div>
                                </div>
                                <div>
                                  <span className="text-xs text-neutral-500">วันที่จ่าย / อัตรา / จำนวนเงิน</span>
                                  <div className="text-neutral-800">
                                    {h.issue_date || "—"} · {h.wht_rate || "0"}% · {fmtNum(parseFloat(h.amount)) || "0.00"} บาท
                                  </div>
                                </div>
                                <div className="sm:col-span-2">
                                  <span className="text-xs text-neutral-500">เลขที่ใบรับรอง / ไฟล์</span>
                                  <div className="text-neutral-800">
                                    {h.certificate_no || "—"}
                                    {h.file_name ? ` · ${h.file_name}` : h.file_id ? "" : " · ไม่มีไฟล์"}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {historyPageCount > 1 && (
              <div className="mt-3 flex items-center justify-end gap-2 text-xs">
                <button
                  type="button"
                  className="btn px-2 py-1"
                  disabled={safeHistoryPage === 0}
                  onClick={() => setHistoryPage((p) => Math.max(0, p - 1))}
                >
                  ก่อนหน้า
                </button>
                <span className="text-neutral-500">
                  หน้า {safeHistoryPage + 1} / {historyPageCount}
                </span>
                <button
                  type="button"
                  className="btn px-2 py-1"
                  disabled={safeHistoryPage >= historyPageCount - 1}
                  onClick={() => setHistoryPage((p) => Math.min(historyPageCount - 1, p + 1))}
                >
                  ถัดไป
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
