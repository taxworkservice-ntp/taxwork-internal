"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/modal";
import {
  HOUSE_REG_EXAMPLE_URL,
  ID_BACK_EXAMPLE_URL,
  ID_FRONT_EXAMPLE_URL,
} from "@/lib/intake-shared";

export type ExampleTab = "front" | "back" | "house";

const TABS: {
  id: ExampleTab;
  label: string;
  short: string;
  src: string;
  alt: string;
  hint: string;
}[] = [
  {
    id: "front",
    label: "บัตรประจำตัวประชาชน (ด้านหน้า)",
    short: "ด้านหน้า",
    src: ID_FRONT_EXAMPLE_URL,
    alt: "ตัวอย่างบัตรประจำตัวประชาชนด้านหน้า",
    hint: "ถ่ายภาพให้เห็นเลขบัตร ชื่อ และวันหมดอายุชัดเจน",
  },
  {
    id: "back",
    label: "บัตรประจำตัวประชาชน (ด้านหลัง)",
    short: "ด้านหลัง",
    src: ID_BACK_EXAMPLE_URL,
    alt: "ตัวอย่างบัตรประจำตัวประชาชนด้านหลัง",
    hint: "ถ่ายภาพให้เห็นข้อความและแถบด้านหลังบัตรชัดเจน",
  },
  {
    id: "house",
    label: "สำเนาทะเบียนบ้าน",
    short: "ทะเบียนบ้าน",
    src: HOUSE_REG_EXAMPLE_URL,
    alt: "ตัวอย่างสำเนาทะเบียนบ้าน",
    hint: "แนบหน้าที่ปรากฏชื่อผู้ถือหุ้น (และหน้ารายการบุคคลในบ้าน หากมี)",
  },
];

export default function ExampleDialog({
  open,
  initialTab,
  onClose,
}: {
  open: boolean;
  initialTab: ExampleTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<ExampleTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const active = TABS.find((item) => item.id === tab) ?? TABS[0];
  const index = TABS.findIndex((item) => item.id === active.id);

  function go(delta: number) {
    const next = Math.min(Math.max(index + delta, 0), TABS.length - 1);
    setTab(TABS[next].id);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ตัวอย่างเอกสาร"
      size="lg"
      footer={
        <>
          <a
            href={active.src}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            เปิดขนาดเต็ม
          </a>
          <button type="button" className="btn-primary" onClick={onClose}>
            ปิด
          </button>
        </>
      }
    >
      <p className="mb-3 text-[13px] leading-relaxed text-neutral-600">
        เลือกดูตัวอย่างที่ต้องการ — มีทั้งหมด {TABS.length} แบบ
      </p>

      <div>
        <p className="mb-2 text-sm font-medium text-neutral-700">เลือกดูตัวอย่าง</p>
        <div
          role="tablist"
          aria-label="ตัวอย่างเอกสาร"
          className="grid grid-cols-3 gap-1 rounded-xl bg-neutral-100 p-1"
        >
          {TABS.map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="example-panel"
                aria-label={item.label}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-2 py-2.5 text-xs font-medium transition-colors sm:text-sm ${
                  selected
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                {item.short}
              </button>
            );
          })}
        </div>
      </div>

      <div id="example-panel" role="tabpanel" className="mt-3">
        <a
          href={active.src}
          target="_blank"
          rel="noopener noreferrer"
          className="block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active.src}
            alt={active.alt}
            className="mx-auto max-h-[60vh] w-full select-none rounded-lg border border-neutral-200 bg-neutral-50 object-contain"
            loading="lazy"
          />
        </a>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={index <= 0}
            aria-label="ตัวอย่างก่อนหน้า"
            className="btn px-3 py-2.5 text-sm disabled:cursor-not-allowed"
          >
            ← ก่อนหน้า
          </button>
          <span
            aria-live="polite"
            className="text-[13px] font-medium text-neutral-600"
          >
            {index + 1} / {TABS.length}
          </span>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={index >= TABS.length - 1}
            aria-label="ตัวอย่างถัดไป"
            className="btn px-3 py-2.5 text-sm disabled:cursor-not-allowed"
          >
            ถัดไป →
          </button>
        </div>

        <p className="mt-2 text-center text-[13px] leading-relaxed text-neutral-600">
          {active.hint}
        </p>
      </div>
    </Modal>
  );
}
