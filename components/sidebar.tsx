"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { navLinks } from "@/lib/nav";

type SidebarProps = {
  user?: { email: string; name: string } | null;
};

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  // Every destination is visible on desktop; phones keep 4 tabs plus a menu.
  const mobileLinks = navLinks.slice(0, 4);
  const mobileOverflow = navLinks.slice(4);
  const isMobileOverflowActive = mobileOverflow.some((l) => isActive(l.href));

  useEffect(() => {
    setMoreOpen(false);
    setConfirmingSignOut(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
  }

  const initials = (user?.name || user?.email || "T")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-screen w-52 shrink-0 flex-col border-r border-neutral-200 bg-white print:hidden md:flex">
        <div className="flex h-14 items-center border-b border-neutral-100 px-4">
          <Link href="/" className="text-sm font-bold tracking-tight hover:text-blue-700">
            Taxwork <span className="font-normal text-neutral-400">Internal</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <ul className="space-y-0.5">
            {navLinks.map((l) => {
              const active = isActive(l.href);

              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0 ${
                      active
                        ? "bg-neutral-100 font-semibold text-neutral-900"
                        : "font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                    }`}
                  >
                    {l.icon}
                    <span className="truncate">{l.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-neutral-100 p-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-semibold text-neutral-600">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium leading-tight text-neutral-900">
                {user?.name || "Taxwork"}
              </p>
              <p className="truncate text-[11px] text-neutral-500">{user?.email ?? ""}</p>
            </div>
          </div>

          {confirmingSignOut ? (
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmingSignOut(false)}
                className="btn flex-1 px-2 py-1 text-[11.5px]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={signOut}
                className="flex-1 rounded bg-red-600 px-2 py-1 text-[11.5px] font-medium text-white hover:bg-red-700"
              >
                ออกจากระบบ
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingSignOut(true)}
              className="mt-2 w-full rounded px-2 py-1 text-left text-[11.5px] text-neutral-500 hover:bg-neutral-50 hover:text-neutral-800"
            >
              ออกจากระบบ
            </button>
          )}
        </div>
      </aside>

      {/* Mobile bottom nav: 4 tabs + the rest behind "เพิ่มเติม" */}
      {moreOpen && (
        <button
          aria-hidden
          tabIndex={-1}
          onClick={() => setMoreOpen(false)}
          className="fixed inset-0 z-40 cursor-default bg-transparent md:hidden"
        />
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {mobileLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${
              isActive(l.href) ? "text-blue-600" : "text-neutral-500"
            }`}
          >
            {l.icon}
            {l.mobileLabel}
          </Link>
        ))}
        <div className="relative flex flex-1">
          <button
            onClick={() => setMoreOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-label="เมนูเพิ่มเติม"
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${
              isMobileOverflowActive || moreOpen ? "text-blue-600" : "text-neutral-500"
            }`}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <circle cx="5" cy="12" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="19" cy="12" r="1.6" />
            </svg>
            เพิ่มเติม
          </button>
          {moreOpen && (
            <div
              role="menu"
              className="absolute bottom-full right-1 mb-2 w-52 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-lg"
            >
              {mobileOverflow.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-neutral-100 ${
                    isActive(l.href) ? "font-medium text-blue-600" : "text-neutral-700"
                  }`}
                >
                  {l.icon}
                  {l.label}
                </Link>
              ))}
              <div className="border-t border-neutral-100" />
              {confirmingSignOut ? (
                <div className="flex gap-1 p-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingSignOut(false)}
                    className="btn flex-1 px-2 py-1.5 text-[12px]"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex-1 rounded bg-red-600 px-2 py-1.5 text-[12px] font-medium text-white hover:bg-red-700"
                  >
                    ยืนยัน
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmingSignOut(true)}
                  role="menuitem"
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-neutral-500 hover:bg-neutral-100"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                  </svg>
                  ออกจากระบบ
                </button>
              )}
            </div>
          )}
        </div>
      </nav>
    </>
  );
}
