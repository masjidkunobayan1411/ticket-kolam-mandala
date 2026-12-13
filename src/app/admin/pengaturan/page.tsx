"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Save, Upload } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { DEFAULT_HERO_VIDEO_URL, DEFAULT_POOL_PHOTO_URL } from "@/lib/brand";
import { clearClientPublicConfigCache } from "@/lib/client-cache";
import { hasPermission } from "@/lib/permissions";
import { DEFAULT_TICKET_PRICES } from "@/lib/ticket-pricing";
import type { SettingItem } from "@/lib/types";

const SETTING_META: Array<{
  key: string;
  label: string;
  help: string;
  type?: "text" | "number" | "textarea";
}> = [
  { key: "venue_name", label: "Nama Tempat", help: "Ditampilkan di header, footer, dan bukti transaksi." },
  { key: "venue_tagline", label: "Deskripsi Singkat Layanan", help: "Ditampilkan di halaman utama pengunjung." },
  { key: "ticket_label", label: "Nama Tiket Masuk", help: "Label judul tiket yang muncul pada formulir pemesanan." },
  {
    key: "ticket_price_local_adult",
    label: "Harga Tiket 1. Local - Dewasa (Rp)",
    help: "Tarif per orang untuk warga lokal kategori Dewasa (default Rp 2.000).",
    type: "number",
  },
  {
    key: "ticket_price_local_child",
    label: "Harga Tiket 1. Local - Anak-Anak (Rp)",
    help: "Tarif per orang untuk warga lokal kategori Anak-Anak (default Rp 2.000).",
    type: "number",
  },
  {
    key: "ticket_price_general_adult",
    label: "Harga Tiket 2. Umum - Dewasa (Rp)",
    help: "Tarif per orang untuk pengunjung umum kategori Dewasa (default Rp 5.000).",
    type: "number",
  },
  {
    key: "ticket_price_general_child",
    label: "Harga Tiket 2. Umum - Anak-Anak (Rp)",
    help: "Tarif per orang untuk pengunjung umum kategori Anak-Anak (default Rp 2.000).",
    type: "number",
  },
  { key: "operating_hours", label: "Jam Operasional", help: "Contoh: Setiap Hari, 07.00 - 18.00 WITA." },
  { key: "qris_merchant_name", label: "Nama Merchant QRIS", help: "Nama merchant yang tertera pada kode QRIS Kolam Mandala." },
  {
    key: "qris_image_url",
    label: "Gambar QRIS (URL atau Upload File)",
    help: "Tempel URL gambar QRIS atau unggah file gambar QRIS di bawah (maks. ~30 KB setelah dikompres otomatis).",
  },
  { key: "logo_url", label: "URL Logo Kolam Mandala", help: "Tautan gambar logo resmi (opsional)." },
  { key: "pool_photo_url", label: "URL Foto Kolam Renang", help: "Tautan foto kolam renang untuk halaman utama (opsional)." },
  {
    key: "hero_video_url",
    label: "URL Hero Video (Latar Belakang Beranda)",
    help: "Tautan video MP4 latar belakang di bagian atas halaman utama (default: /videos/hero-vidio.mp4).",
  },
  { key: "contact_info", label: "Informasi Kontak Pengelola", help: "Ditampilkan di footer jika diisi (opsional)." },
  {
    key: "payment_expiry_minutes_cash",
    label: "Batas Waktu Bayar Tunai (menit)",
    help: "Durasi berlaku kode transaksi sebelum otomatis kedaluwarsa.",
    type: "number",
  },
  {
    key: "payment_expiry_minutes_qris",
    label: "Batas Waktu Bayar QRIS (menit)",
    help: "Durasi berlaku pembayaran QRIS sebelum otomatis kedaluwarsa.",
    type: "number",
  },
];

async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung browser.");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas.toDataURL("image/webp", 0.78);
}

export default function AdminPengaturanPage() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: SettingItem[]; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat pengaturan.");
      }
      const map: Record<string, string> = {
        ticket_price_local_adult: String(DEFAULT_TICKET_PRICES.local_adult),
        ticket_price_local_child: String(DEFAULT_TICKET_PRICES.local_child),
        ticket_price_general_adult: String(DEFAULT_TICKET_PRICES.general_adult),
        ticket_price_general_child: String(DEFAULT_TICKET_PRICES.general_child),
        pool_photo_url: DEFAULT_POOL_PHOTO_URL,
        hero_video_url: DEFAULT_HERO_VIDEO_URL,
      };
      for (const s of json.data) {
        if (s.setting_value != null && String(s.setting_value).trim() !== "") {
          map[s.setting_name] = String(s.setting_value);
        } else if (!(s.setting_name in map)) {
          map[s.setting_name] = "";
        }
      }
      setValues(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleQrisFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (dataUrl.length > 44000) {
        throw new Error("Ukuran gambar QRIS masih terlalu besar untuk sel Spreadsheet. Gunakan URL gambar atau gambar resolusi lebih kecil.");
      }
      setValues((prev) => ({ ...prev, qris_image_url: dataUrl }));
      setFeedback("Gambar QRIS siap disimpan. Klik 'Simpan Semua Pengaturan' di bawah.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses gambar QRIS.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const settingsPayload = SETTING_META.map((m) => ({
        setting_name: m.key,
        setting_value: values[m.key] == null ? "" : String(values[m.key]),
      }));
      settingsPayload.push({
        setting_name: "ticket_price",
        setting_value:
          values.ticket_price_general_adult == null
            ? String(DEFAULT_TICKET_PRICES.general_adult)
            : String(values.ticket_price_general_adult),
      });
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: settingsPayload }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal menyimpan pengaturan.");
      }
      clearClientPublicConfigCache();
      setFeedback("Pengaturan harga tiket, QRIS, dan operasional berhasil disimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell
      title="Pengaturan Tiket & QRIS"
      subtitle="Atur harga tiket per pengunjung, gambar QRIS yang dilampirkan saat checkout, dan jam operasional"
    >
      {(admin) => {
        const canWrite = hasPermission(admin.role, "settings:write");
        return (
          <div className="max-w-3xl space-y-5">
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

            {loading ? (
              <div className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 h-64 animate-pulse" />
            ) : (
              <form
                onSubmit={handleSave}
                className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 sm:p-7 space-y-5 shadow-serenity"
              >
                {SETTING_META.map((item) => (
                  <div key={item.key} className="space-y-1.5">
                    <label htmlFor={`set-${item.key}`} className="block text-sm font-bold text-[#162633]">
                      {item.label}
                    </label>
                    <p className="text-xs text-[#4B6273]">{item.help}</p>
                    <input
                      id={`set-${item.key}`}
                      type={item.type === "number" ? "number" : "text"}
                      min={item.type === "number" ? 0 : undefined}
                      disabled={!canWrite}
                      value={values[item.key] ?? ""}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [item.key]: e.target.value }))
                      }
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-sm text-[#162633] disabled:opacity-70"
                    />

                    {item.key === "qris_image_url" && (
                      <div className="pt-2 space-y-3">
                        {canWrite && (
                          <label className="min-h-[44px] px-5 rounded-full border border-[#D6E4EE] bg-[#F4F8FB] hover:bg-[#E8F2F8] text-[#0B4D70] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors">
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            <span>Unggah Gambar QRIS dari Perangkat</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => void handleQrisFileUpload(e)}
                              className="sr-only"
                            />
                          </label>
                        )}
                        {values.qris_image_url ? (
                          <div className="p-4 border border-[#D6E4EE] rounded-2xl inline-block bg-[#F4F8FB]">
                            <p className="text-[11px] font-semibold text-[#4B6273] mb-2">
                              Pratinjau QRIS yang Dilampirkan ke Pengunjung:
                            </p>
                            <img
                              src={values.qris_image_url}
                              alt="Pratinjau QRIS Kolam Mandala"
                              width={180}
                              height={180}
                              className="w-44 h-auto rounded-xl border border-[#D6E4EE] bg-white"
                            />
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ))}

                {canWrite && (
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-h-[46px] px-6 rounded-full bg-[#0B4D70] hover:bg-[#083A56] disabled:bg-[#B8CFE0] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>{saving ? "Menyimpan..." : "Simpan Semua Pengaturan"}</span>
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
