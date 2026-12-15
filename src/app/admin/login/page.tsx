"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from "lucide-react";

interface SetupStatus {
  ready: boolean;
  missingSheets: string[];
  hasAdmin: boolean;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [setupStatus, setSetupStatus] = useState<SetupStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function loadSetupStatus() {
    setStatusLoading(true);
    try {
      const res = await fetch("/api/admin/auth/bootstrap", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: SetupStatus };
      if (res.ok && json.ok && json.data) {
        setSetupStatus(json.data);
      }
    } catch {
      // Abaikan dan tampilkan form login normal
    } finally {
      setStatusLoading(false);
    }
  }

  useEffect(() => {
    void loadSetupStatus();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Login gagal.");
      }
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke sistem.");
      setSubmitting(false);
    }
  }

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/admin/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal membuat akun SUPER_ADMIN awal.");
      }
      setSuccessMsg("Akun SUPER_ADMIN awal berhasil dibuat. Silakan login.");
      setPassword("");
      await loadSetupStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat akun awal.");
    } finally {
      setSubmitting(false);
    }
  }

  const isBootstrapMode = !statusLoading && setupStatus?.ready && !setupStatus.hasAdmin;

  return (
    <main className="min-h-screen bg-[#F4F8FB] flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0B4D70] hover:text-[#083A56]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Halaman Pengunjung</span>
        </Link>

        <div className="bg-white border border-[#D6E4EE] rounded-[20px] shadow-serenity p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3.5">
            <img
              src="/brand/kolam-mandala-logo.png"
              alt="Logo Kolam Mandala"
              width={56}
              height={56}
              className="w-14 h-14 object-contain bg-transparent shrink-0"
            />
            <div>
              <h1 className="font-display font-semibold text-xl text-[#162633]">
                {isBootstrapMode ? "Inisialisasi Super Admin" : "Login Pengelola & Petugas"}
              </h1>
              <p className="text-xs text-[#4B6273]">Panel Operasional Kolam Mandala</p>
            </div>
          </div>

          {!statusLoading && setupStatus && !setupStatus.ready && (
            <div className="bg-[#F4F8FB] border border-[#C4A46B] text-[#8F733F] rounded-xl p-3.5 text-xs space-y-1">
              <p className="font-semibold">Database Spreadsheet Belum Siap</p>
              <p>
                Jalankan fungsi <span className="font-mono-code">initializeDatabase()</span> di Google Apps Script terlebih dahulu. Sheet belum ada:{" "}
                {setupStatus.missingSheets.join(", ")}.
              </p>
            </div>
          )}

          {isBootstrapMode && (
            <div className="bg-[#E8F2F8] border border-[#B8CFE0] text-[#0B4D70] rounded-xl p-3.5 text-xs flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Belum ada akun admin di database. Buat akun <strong>SUPER_ADMIN</strong> pertama dengan password minimal 8 karakter.
              </span>
            </div>
          )}

          {successMsg && (
            <div className="bg-[#E8F2F8] border border-[#B8CFE0] text-[#0B4D70] rounded-xl p-3 text-xs font-medium">
              {successMsg}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border border-[#FECACA] text-[#BA1A1A] rounded-xl p-3 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={isBootstrapMode ? handleBootstrap : handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-username" className="block text-sm font-medium text-[#162633]">
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: admin.mandala"
                className="w-full min-h-[46px] px-4 rounded-xl border border-[#B8CFE0] text-sm bg-[#F4F8FB]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-sm font-medium text-[#162633]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete={isBootstrapMode ? "new-password" : "current-password"}
                required
                minLength={isBootstrapMode ? 8 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isBootstrapMode ? "Minimal 8 karakter" : "Masukkan password"}
                className="w-full min-h-[46px] px-4 rounded-xl border border-[#B8CFE0] text-sm bg-[#F4F8FB]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || statusLoading}
              className="w-full min-h-[48px] rounded-full bg-[#0B4D70] hover:bg-[#083A56] disabled:bg-[#B8CFE0] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>
                {submitting
                  ? "Memproses..."
                  : isBootstrapMode
                    ? "Buat Akun Super Admin"
                    : "Masuk ke Dashboard"}
              </span>
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
