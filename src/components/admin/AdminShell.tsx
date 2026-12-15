"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Banknote,
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Receipt,
  Settings,
  Shield,
  User,
  Users,
  X,
} from "lucide-react";
import {
  clearClientAdminCache,
  getClientAdminCache,
  saveClientAdminCache,
} from "@/lib/client-cache";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import type { AdminRole } from "@/lib/types";

export interface AdminIdentity {
  admin_id: string;
  username: string;
  role: AdminRole;
}

interface NavEntry {
  href: string;
  label: string;
  permission: PermissionKey;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavEntry[] = [
  { href: "/admin", label: "Dashboard", permission: "dashboard:read", icon: LayoutDashboard },
  { href: "/admin/validasi", label: "Validasi Tiket", permission: "tickets:check", icon: QrCode },
  { href: "/admin/transaksi", label: "Transaksi", permission: "transactions:read", icon: Receipt },
  { href: "/admin/pembayaran", label: "Pembayaran", permission: "payments:read", icon: Banknote },
  { href: "/admin/laporan", label: "Laporan", permission: "reports:read", icon: BarChart3 },
  { href: "/admin/pengaturan", label: "Pengaturan & QRIS", permission: "settings:read", icon: Settings },
  { href: "/admin/pengguna", label: "Manajemen Admin", permission: "users:manage", icon: Users },
  { href: "/admin/log", label: "Log Aktivitas", permission: "logs:read", icon: Shield },
];

export function roleLabel(role: AdminRole): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super Admin";
    case "KASIR":
      return "Kasir Loket";
    case "PETUGAS_PINTU":
      return "Petugas Pintu";
  }
}

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: (admin: AdminIdentity) => React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const checkAuth = useCallback(async () => {
    const cached = getClientAdminCache();
    if (cached) {
      setAdmin(cached);
      setLoading(false);
    }

    try {
      const res = await fetch("/api/admin/auth/me", { cache: "no-store" });
      if (!res.ok) {
        clearClientAdminCache();
        router.replace("/admin/login");
        return;
      }
      const json = (await res.json()) as { ok: boolean; data?: AdminIdentity };
      if (!json.ok || !json.data) {
        clearClientAdminCache();
        router.replace("/admin/login");
        return;
      }
      setAdmin(json.data);
      saveClientAdminCache(json.data);
    } catch {
      if (!cached) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  async function handleLogout() {
    clearClientAdminCache();
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  }

  if (loading || !admin) {
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex items-center justify-center p-6">
        <div className="bg-white border border-[#D6E4EE] rounded-[16px] px-6 py-5 text-sm font-medium text-[#0B4D70]">
          Memverifikasi sesi petugas...
        </div>
      </div>
    );
  }

  const visibleNav = ADMIN_NAV.filter((n) => hasPermission(admin.role, n.permission));

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between bg-[#0B4D70] text-white">
      <div className="p-5 flex flex-col gap-7 overflow-y-auto">
        <div className="flex items-center gap-3">
          <img
            src="/brand/kolam-mandala-logo.png"
            alt="Logo Kolam Mandala"
            width={44}
            height={44}
            className="w-11 h-11 object-contain bg-transparent drop-shadow-[0_0_8px_rgba(255,255,255,0.4)] shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display font-semibold text-base text-white tracking-tight uppercase truncate">
              Kolam Mandala
            </p>
            <p className="text-xs text-[#A9D2E8] truncate">Panel Pengelola</p>
          </div>
        </div>

        <nav aria-label="Menu Admin" className="flex flex-col gap-1">
          {visibleNav.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2.5 transition-colors ${
                  active
                    ? "bg-[#083A56] text-white"
                    : "text-white/85 hover:bg-[#083A56] hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-5 border-t border-white/15 space-y-3">
        <Link
          href="/"
          className="flex items-center gap-2 text-xs font-medium text-white/85 hover:text-white py-1"
        >
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
          <span>Lihat Situs Pengunjung</span>
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full min-h-[42px] px-3.5 rounded-full border border-white/25 text-xs font-medium text-white hover:bg-[#083A56] inline-flex items-center justify-center gap-2 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F8FB] flex">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#083A56] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full border-r border-[#083A56]">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Tutup menu admin"
              className="absolute top-3 right-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-white hover:bg-[#083A56]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#D6E4EE] px-4 sm:px-8 h-20 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-[#D6E4EE] text-[#162633]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-semibold text-lg sm:text-xl text-[#162633] truncate">
                {title}
              </h1>
              {subtitle ? (
                <p className="text-xs text-[#4B6273] truncate hidden sm:block">{subtitle}</p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#F4F8FB] border border-[#D6E4EE] shrink-0">
            <span className="w-8 h-8 rounded-full bg-[#0B4D70] text-white inline-flex items-center justify-center">
              <User className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="hidden sm:flex flex-col">
              <span className="text-xs font-semibold text-[#162633]">{admin.username}</span>
              <span className="text-[11px] text-[#4B6273]">{roleLabel(admin.role)}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children(admin)}</main>
      </div>
    </div>
  );
}
