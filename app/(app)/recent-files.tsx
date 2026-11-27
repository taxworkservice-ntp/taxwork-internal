"use client";

import { useState } from "react";
import Link from "next/link";
import { downloadStoredFile } from "@/lib/download";
import { fileTypeBadge } from "@/lib/file-display";
import { ToastStack, useToasts } from "@/components/toast";

export type RecentFileItem = {
  id: string;
  file_name: string;
  storage_path: string;
  size_label: string;
  time_label: string;
  uploader_name: string | null;
  is_new: boolean;
  mime_type: string | null;
};

export default function RecentFiles({ items }: { items: RecentFileItem[] }) {
  const { toasts, push, dismiss } = useToasts();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function download(item: RecentFileItem) {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await downloadStoredFile({
        storagePath: item.storage_path,
        fileName: item.file_name,
      });
    } catch {
      push({
        type: "error",
        message: `ดาวน์โหลด "${item.file_name}" ไม่สำเร็จ กรุณาลองอีกครั้ง`,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold text-neutral-900">
            <span className="h-4 w-1 rounded-full bg-neutral-900" />
            ไฟล์ล่าสุด
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">ไฟล์ที่ทีมอัปโหลดล่าสุด</p>
        </div>
        <Link
          href="/files"
          className="shrink-0 text-sm font-medium text-blue-700 hover:underline"
        >
          ดูทั้งหมด →
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {items.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-neutral-600">ยังไม่มีไฟล์</p>
            <p className="mt-1 text-xs text-neutral-400">
              อัปโหลดไฟล์จากช่องด้านบนได้เลย
            </p>
            <Link href="/files" className="btn mt-4 inline-block text-xs">
              ไปที่หน้าไฟล์
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {items.map((item) => {
              const badge = fileTypeBadge(item);
              const busy = busyId === item.id;
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-3 px-4 py-3 sm:px-5"
                >
                  <span
                    className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold ${badge.className}`}
                    title={badge.description}
                  >
                    {badge.label}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="truncate text-sm font-medium text-neutral-900"
                        title={item.file_name}
                      >
                        {item.file_name}
                      </span>
                      {item.is_new && (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          ใหม่
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500">
                      {item.uploader_name && (
                        <>
                          <span className="truncate">{item.uploader_name}</span>
                          <span className="text-neutral-300">·</span>
                        </>
                      )}
                      <span>{item.size_label}</span>
                      <span className="text-neutral-300">·</span>
                      <span>{item.time_label}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => download(item)}
                    disabled={busy}
                    className="btn shrink-0 px-3 py-1.5 text-xs"
                  >
                    {busy ? "กำลังโหลด..." : "โหลด"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </section>
  );
}
