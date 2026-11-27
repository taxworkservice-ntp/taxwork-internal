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
  src: string;
  alt: string;
  hint: string;
}[] = [
  {
    id: "front",
    label: "บัตรประชาชนด้านหน้า",
    src: ID_FRONT_EXAMPLE_URL,
    alt: "ตัวอย่างบัตรประชาชนด้านหน้า",
    hint: "ถ่ายให้เห็นเลขบัตร ชื่อ และวันหมดอายุชัดเจน",
  },
  {
    id: "back",
    label: "บัตรประชาชนด้านหลัง",
    src: ID_BACK_EXAMPLE_URL,
    alt: "ตัวอย่างบัตรประชาชนด้านหลัง",
    hint: "ถ่ายให้เห็นข้อความและแถบด้านหลังบัตรชัดเจน",
  },
  {
    id: "house",
    label: "ทะเบียนบ้าน",
    src: HOUSE_REG_EXAMPLE_URL,
    alt: "ตัวอย่างสำเนาทะเบียนบ้าน",
    hint: "แนบหน้าที่มีชื่อผู้ถือหุ้น (และหน้ารายการบุคคลในบ้าน ถ้ามี)",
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
      <div
        role="tablist"
        aria-label="ตัวอย่างเอกสาร"
        className="flex flex-wrap gap-1.5"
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
              onClick={() => setTab(item.id)}
              className={
                selected
                  ? "rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white"
                  : "rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-600 hover:bg-neutral-50"
              }
            >
              {item.label}
            </button>
          );
        })}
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
            className="mx-auto max-h-[65vh] w-full rounded-lg border border-neutral-200 bg-neutral-50 object-contain"
            loading="lazy"
          />
        </a>
        <p className="mt-2 text-center text-[13px] leading-relaxed text-neutral-600">
          {active.hint}
        </p>
      </div>
    </Modal>
  );
}
