"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, X } from "lucide-react";
import { AdminShell, roleLabel } from "@/components/admin/AdminShell";
import { formatDateTimeMakassar } from "@/lib/format";
import type { AdminRole, AdminStatus, AdminUser } from "@/lib/types";

export default function AdminPenggunaPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("KASIR");
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: AdminUser[]; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat akun petugas.");
      }
      setUsers(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal membuat akun.");
      }
      setFeedback(`Akun petugas "${username}" berhasil dibuat.`);
      setShowCreate(false);
      setUsername("");
      setPassword("");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(u: AdminUser) {
    const nextStatus: AdminStatus = u.status === "AKTIF" ? "NONAKTIF" : "AKTIF";
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admin_id: u.admin_id, status: nextStatus }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal mengubah status.");
      setFeedback(`Status akun "${u.username}" diubah menjadi ${nextStatus}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status.");
    }
  }

  return (
    <AdminShell
      title="Manajemen Akun Petugas & Hak Akses"
      subtitle="Kelola akun super admin, kasir loket, dan petugas pintu masuk"
    >
      {(currentAdmin) => (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Petugas</span>
            </button>
          </div>

          {feedback && (
            <div className="bg-[#E8F2F8] border border-[#B8CFE0] text-[#0B4D70] rounded-2xl p-3.5 text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border border-[#FECACA] text-[#BA1A1A] rounded-2xl p-3.5 text-sm flex items-center gap-2"
            >
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="bg-white border border-[#D6E4EE] rounded-[20px] overflow-hidden shadow-serenity">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F8FB] border-b border-[#D6E4EE] text-xs text-[#4B6273]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Username</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Diperbarui</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6E4EE]">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#4B6273]">
                        Memuat daftar petugas...
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.admin_id} className="hover:bg-[#F4F8FB]/60 transition-colors">
                        <td className="py-3 px-4 font-bold text-[#162633]">{u.username}</td>
                        <td className="py-3 px-4 text-xs font-semibold text-[#0B4D70]">
                          {roleLabel(u.role)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold border ${
                              u.status === "AKTIF"
                                ? "bg-[#E8F2F8] text-[#0B4D70] border-[#B8CFE0]"
                                : "bg-[#FEF2F2] text-[#BA1A1A] border-[#FECACA]"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4B6273]">
                          {formatDateTimeMakassar(u.updated_at)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {u.admin_id !== currentAdmin.admin_id && (
                            <button
                              type="button"
                              onClick={() => void toggleStatus(u)}
                              className="min-h-[38px] px-4 rounded-full border border-[#D6E4EE] text-xs font-semibold text-[#162633] hover:bg-[#E8F2F8] transition-colors"
                            >
                              {u.status === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {showCreate && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-admin-title"
                className="bg-white border border-[#D6E4EE] rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-serenity"
              >
                <div className="flex items-center justify-between">
                  <h2 id="create-admin-title" className="font-display font-semibold text-lg text-[#162633]">
                    Tambah Akun Petugas
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    aria-label="Tutup"
                    className="min-h-[40px] min-w-[40px] rounded-full hover:bg-[#F4F8FB] inline-flex items-center justify-center text-[#4B6273]"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <form onSubmit={handleCreate} className="space-y-3.5">
                  <div>
                    <label htmlFor="nu-user" className="block text-xs font-semibold text-[#162633] mb-1.5">
                      Username
                    </label>
                    <input
                      id="nu-user"
                      type="text"
                      required
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-sm text-[#162633]"
                    />
                  </div>
                  <div>
                    <label htmlFor="nu-pass" className="block text-xs font-semibold text-[#162633] mb-1.5">
                      Password (min. 8 karakter)
                    </label>
                    <input
                      id="nu-pass"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-sm text-[#162633]"
                    />
                  </div>
                  <div>
                    <label htmlFor="nu-role" className="block text-xs font-semibold text-[#162633] mb-1.5">
                      Role Petugas
                    </label>
                    <select
                      id="nu-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as AdminRole)}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-sm text-[#162633]"
                    >
                      <option value="KASIR">Kasir Loket</option>
                      <option value="PETUGAS_PINTU">Petugas Pintu (Validasi Tiket)</option>
                      <option value="SUPER_ADMIN">Super Admin</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreate(false)}
                      className="min-h-[44px] px-5 rounded-full border border-[#D6E4EE] hover:bg-[#F4F8FB] text-xs font-semibold text-[#162633]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-xs font-semibold transition-colors"
                    >
                      {submitting ? "Menyimpan..." : "Simpan Akun"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
