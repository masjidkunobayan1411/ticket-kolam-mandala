"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";

export function QrCodeImage({
  value,
  label,
  filename,
}: {
  value: string;
  label: string;
  filename?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: 240,
      margin: 2,
      color: {
        dark: "#0B4D70",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Gagal membuat gambar QR Code.");
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  if (error) {
    return (
      <div className="w-[220px] h-[220px] rounded-2xl border border-[#FECACA] bg-[#FEF2F2] flex items-center justify-center p-4 text-center text-xs text-[#BA1A1A]">
        {error}
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        aria-label="Memuat QR Code"
        className="w-[220px] h-[220px] rounded-2xl border border-[#D6E4EE] bg-[#F4F8FB] animate-pulse"
      />
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-3">
      <div className="p-3 rounded-2xl bg-[#F4F8FB] border border-[#D6E4EE]">
        <img
          src={dataUrl}
          alt={label}
          width={220}
          height={220}
          className="w-[210px] h-[210px] rounded-xl bg-white p-1.5"
        />
      </div>
      {filename && (
        <a
          href={dataUrl}
          download={filename}
          className="no-print min-h-[44px] px-5 rounded-full border border-[#B8CFE0] bg-white hover:bg-[#E8F2F8] text-[#0B4D70] text-xs font-medium inline-flex items-center gap-2 transition-colors"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Unduh QR Tiket</span>
        </a>
      )}
    </div>
  );
}
