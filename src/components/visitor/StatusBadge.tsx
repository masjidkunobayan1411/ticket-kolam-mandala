import React from "react";

const TONE_MAP: Record<string, string> = {
  LUNAS: "bg-[#E8F2F8] text-[#0B4D70] border-[#B8CFE0]",
  VALID: "bg-[#E8F2F8] text-[#0B4D70] border-[#B8CFE0]",
  AKTIF: "bg-[#E8F2F8] text-[#0B4D70] border-[#B8CFE0]",
  SELESAI: "bg-[#E8F2F8] text-[#0B4D70] border-[#B8CFE0]",
  MENUNGGU_PEMBAYARAN: "bg-[#F4F8FB] text-[#8F733F] border-[#C4A46B]",
  SUDAH_DIGUNAKAN: "bg-[#E8F2F8] text-[#0B4D70] border-[#B8CFE0]",
  KEDALUWARSA: "bg-[#FEF2F2] text-[#BA1A1A] border-[#FECACA]",
  GAGAL: "bg-[#FEF2F2] text-[#BA1A1A] border-[#FECACA]",
  DIBATALKAN: "bg-[#FEF2F2] text-[#BA1A1A] border-[#FECACA]",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const cls = TONE_MAP[status] || "bg-[#F4F8FB] text-[#4B6273] border-[#B8CFE0]";
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${cls}`}
    >
      {label}
    </span>
  );
}
