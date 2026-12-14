"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { listLoginAccounts, type LoginAccount } from "@/lib/actions/account";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [accounts, setAccounts] = useState<LoginAccount[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listLoginAccounts()
      .then(setAccounts)
      .catch(() => setAccounts([]));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!password || !accounts?.length) return;

    setLoading(true);
    setError(null);

    // Password-only: try the password against each account until one
    // matches. Each person's own password selects their account.
    for (const account of accounts) {
      const { error: signInError } = await authClient.signIn.email({
        email: account.email,
        password,
      });
      if (!signInError) {
        router.push("/");
        router.refresh();
        return;
      }
    }

    setError("รหัสผ่านไม่ถูกต้อง");
    setLoading(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">
            T
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-neutral-900">
            Taxwork Internal
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">ระบบงานภายใน</p>
        </div>

        <form
          onSubmit={handleLogin}
          className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm"
        >
          <label className="label" htmlFor="password">
            รหัสผ่าน
          </label>
          <input
            id="password"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="current-password"
            className="input text-center text-lg tracking-[0.35em] tabular-nums"
            value={password}
            onChange={(e) => setPassword(e.target.value.replace(/[^0-9]/g, ""))}
            disabled={loading}
            required
            autoFocus
            placeholder="••••"
          />

          {error ? (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          ) : null}

          {accounts && accounts.length === 0 ? (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              โหลดรายชื่อบัญชีไม่ได้ กรุณารีเฟรชหน้านี้
            </p>
          ) : null}

          <button
            className="btn-primary mt-4 w-full py-2.5"
            disabled={loading || !accounts?.length}
          >
            {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-neutral-400">
          ใช้สำหรับทีมงาน Taxwork เท่านั้น
        </p>
      </div>
    </main>
  );
}
