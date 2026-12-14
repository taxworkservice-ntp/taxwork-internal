import Link from "next/link";
import PageHeader from "@/components/page-header";
import { listClients } from "@/lib/actions/clients";
import { listRecentFiles, listUploaderNames } from "@/lib/actions/files";
import { getDashboard } from "@/lib/actions/tasks";
import { formatThaiDate } from "@/lib/format-date";
import {
  formatFileSize,
  formatRelativeTime,
  isNewUpload,
  resolveUploaderName,
} from "@/lib/file-display";
import HomeUpload from "./home-upload";
import RecentFiles, { type RecentFileItem } from "./recent-files";

export const dynamic = "force-dynamic";

function PeopleIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M12 16V4M8 8l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
    </svg>
  );
}

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function HomePage() {
  const [clients, recentFiles, uploaderNames, dashboard] = await Promise.all([
    listClients(),
    listRecentFiles(5),
    listUploaderNames(),
    getDashboard(),
  ]);
  const total = clients.length;
  const active = clients.filter((client) => client.status === "active").length;

  const now = new Date();
  const recentItems: RecentFileItem[] = recentFiles.map((file) => ({
    id: file.id,
    file_name: file.file_name,
    storage_path: file.storage_path,
    size_label: formatFileSize(file.size_bytes),
    time_label: formatRelativeTime(file.uploaded_at, now),
    uploader_name: resolveUploaderName(file.uploaded_by, uploaderNames),
    is_new: isNewUpload(file.uploaded_at, now),
    mime_type: file.mime_type,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="หน้าแรก" subtitle="ภาพรวมและอัปโหลดไฟล์ด่วน" />

      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/clients"
          className="group flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-100">
              <PeopleIcon />
            </span>
            <ArrowIcon className="text-neutral-300 transition-colors group-hover:text-blue-500" />
          </div>
          <div className="mt-4">
            <h2 className="text-base font-semibold text-neutral-900">ลูกค้า</h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-500">
              ไปที่หน้าลูกค้า · จัดการรายชื่อ ข้อมูลติดต่อ และงานที่เกี่ยวข้อง
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-neutral-600">
                {total} ราย
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                ใช้งาน {active}
              </span>
            </div>
          </div>
        </Link>

        <section className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <UploadIcon />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-neutral-900">อัปโหลดไฟล์</h2>
              <p className="mt-0.5 text-sm leading-relaxed text-neutral-500">
                ลากไฟล์มาวางหรือเลือกจากเครื่อง อัปโหลดได้หลายไฟล์พร้อมกัน
              </p>
            </div>
          </div>

          <div className="mt-4 flex-1">
            <HomeUpload />
          </div>

          <Link
            href="/files"
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 active:bg-neutral-100"
          >
            ดูไฟล์ทั้งหมด
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </section>
      </div>

      {dashboard.overdue.length || dashboard.upcoming.length ? (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-neutral-900">งาน</h2>
            <Link href="/tasks" className="text-sm font-medium text-blue-700 hover:underline">
              ดูทั้งหมด
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-medium text-red-600">
                เกินกำหนด {dashboard.overdue.length}
              </p>
              {dashboard.overdue.length ? (
                <ul className="space-y-1.5">
                  {dashboard.overdue.slice(0, 4).map((task) => (
                    <li key={task.id} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-neutral-800">{task.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-red-600">
                        {formatThaiDate(task.due_date)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-400">ไม่มีงานเกินกำหนด</p>
              )}
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-neutral-500">
                ครบกำหนดใน 14 วัน
              </p>
              {dashboard.upcoming.length ? (
                <ul className="space-y-1.5">
                  {dashboard.upcoming.slice(0, 4).map((task) => (
                    <li key={task.id} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-neutral-800">{task.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-neutral-500">
                        {formatThaiDate(task.due_date)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-400">ไม่มีงานครบกำหนดเร็ว ๆ นี้</p>
              )}
            </div>
          </div>
        </section>
      ) : null}

      <RecentFiles items={recentItems} />

      <p className="text-center text-xs leading-relaxed text-neutral-400">
        ไฟล์ที่อัปโหลดจากหน้านี้จะถูกเก็บในรายการไฟล์ทั่วไป —
        เข้าไปจัดหมวดหมู่หรือผูกกับลูกค้าได้ที่หน้าไฟล์
      </p>
    </div>
  );
}
