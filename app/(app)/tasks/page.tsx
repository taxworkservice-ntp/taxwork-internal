"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/empty-state";
import PageHeader from "@/components/page-header";
import { cycleTaskStatus, listMonthTasks } from "@/lib/actions/tasks";
import { formatThaiDate } from "@/lib/format-date";
import { generateDueTasks } from "@/lib/tasks";

type Task = {
  id: string;
  title: string;
  period_label: string;
  due_date: string;
  status: string;
  client_id: string | null;
  clients: { name: string } | null;
};

const STATUS_LABELS = {
  todo: "รอทำ",
  in_progress: "กำลังทำ",
  done: "เสร็จแล้ว",
  skipped: "ข้าม",
} as const;

const STATUS_CLASS: Record<string, string> = {
  todo: "border-neutral-300 bg-white text-neutral-700",
  in_progress: "border-amber-300 bg-amber-50 text-amber-800",
  done: "border-emerald-300 bg-emerald-50 text-emerald-700",
  skipped: "border-neutral-200 bg-neutral-50 text-neutral-400",
};

export default function TasksPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [generating, setGenerating] = useState(false);
  const year = now.getFullYear() + Math.floor(month / 12);
  const normMonth = ((month % 12) + 12) % 12;

  const load = useCallback(async () => {
    const first = new Date(year, normMonth, 1);
    const last = new Date(year, normMonth + 1, 0);
    const pad2 = (n: number) => String(n).padStart(2, "0");
    setTasks(
      await listMonthTasks(
        `${first.getFullYear()}-${pad2(first.getMonth() + 1)}-01`,
        `${last.getFullYear()}-${pad2(last.getMonth() + 1)}-${last.getDate()}`,
      ),
    );
  }, [year, normMonth]);

  useEffect(() => {
    setTasks(null);
    load();
  }, [load]);

  async function generate() {
    setGenerating(true);
    await generateDueTasks();
    setGenerating(false);
    load();
  }

  async function changeStatus(task: Task, next: string) {
    if (next === task.status) return;
    setTasks((current) =>
      current?.map((item) => (item.id === task.id ? { ...item, status: next } : item)) ?? current,
    );
    await cycleTaskStatus(task.id, next);
    load();
  }

  const today = new Date().toISOString().slice(0, 10);
  const monthLabel = new Date(year, normMonth, 1).toLocaleDateString("th-TH", {
    month: "long",
    year: "numeric",
  });

  return (
    <>
      <PageHeader
        title="งาน"
        subtitle="งานที่ถึงกำหนดในเดือนนี้ — วันครบกำหนดสีแดงคือเกินกำหนดแล้ว"
        meta={
          tasks?.length ? (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
              {tasks.length} งาน
            </span>
          ) : null
        }
        actions={
          <>
            <div className="flex items-center rounded border border-neutral-300 bg-white">
              <button
                type="button"
                aria-label="เดือนก่อนหน้า"
                className="px-2.5 py-1.5 text-sm hover:bg-neutral-100"
                onClick={() => setMonth(month - 1)}
              >
                ←
              </button>
              <span className="min-w-[8.5rem] px-1 text-center text-sm font-medium">
                {monthLabel}
              </span>
              <button
                type="button"
                aria-label="เดือนถัดไป"
                className="px-2.5 py-1.5 text-sm hover:bg-neutral-100"
                onClick={() => setMonth(month + 1)}
              >
                →
              </button>
            </div>
            <Link href="/tasks/templates" className="btn">
              จัดการเทมเพลต
            </Link>
            <button className="btn-primary" onClick={generate} disabled={generating}>
              {generating ? "กำลังสร้าง..." : "สร้างงาน"}
            </button>
          </>
        }
      />

      {tasks === null ? (
        <p className="py-10 text-center text-sm text-neutral-500">กำลังโหลด…</p>
      ) : tasks.length === 0 ? (
        <div className="card">
          <EmptyState
            title="ยังไม่มีงานในเดือนนี้"
            hint="สร้างงานจากเทมเพลตที่ตั้งไว้ หรือเพิ่มเทมเพลตก่อน"
            action={
              <div className="flex items-center gap-2">
                <button className="btn-primary" onClick={generate} disabled={generating}>
                  {generating ? "กำลังสร้าง..." : "สร้างงาน"}
                </button>
                <Link href="/tasks/templates" className="btn">
                  เพิ่มเทมเพลต
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th className="w-32">กำหนดส่ง</th>
                <th>งาน</th>
                <th className="w-64">ลูกค้า</th>
                <th className="w-36">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => {
                const overdue = t.due_date < today && t.status !== "done";

                return (
                  <tr key={t.id}>
                    <td
                      className={`whitespace-nowrap tabular-nums ${
                        overdue ? "font-medium text-red-600" : "text-neutral-600"
                      }`}
                    >
                      {formatThaiDate(t.due_date)}
                    </td>
                    <td>
                      <p className="font-medium text-neutral-900">{t.title}</p>
                      {t.period_label ? (
                        <p className="text-xs text-neutral-500">{t.period_label}</p>
                      ) : null}
                    </td>
                    <td>
                      {t.clients ? (
                        <Link
                          href={`/clients/${t.client_id}`}
                          className="text-blue-700 hover:underline"
                        >
                          {t.clients.name}
                        </Link>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>
                    <td>
                      <select
                        value={t.status}
                        onChange={(event) => changeStatus(t, event.target.value)}
                        aria-label={`สถานะของ ${t.title}`}
                        className={`w-full rounded border px-2 py-1 text-xs font-medium ${
                          STATUS_CLASS[t.status] ?? STATUS_CLASS.todo
                        }`}
                      >
                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
