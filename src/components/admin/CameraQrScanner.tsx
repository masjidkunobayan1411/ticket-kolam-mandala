"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";

export function CameraQrScanner({
  onDetected,
}: {
  onDetected: (decodedText: string) => void;
}) {
  const rawId = useId();
  const regionId = `qr-reader-${rawId.replace(/:/g, "")}`;
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  async function stopScanner() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Abaikan saat scanner sudah berhenti
      }
      scannerRef.current = null;
    }
    setActive(false);
  }

  async function startScanner() {
    if (active || starting) return;
    setStarting(true);
    setCameraError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode(regionId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          onDetectedRef.current(decodedText);
        },
        () => {
          // Abaikan frame tanpa QR
        }
      );
      setActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Kamera tidak dapat diakses: ${err.message}`
          : "Kamera perangkat tidak tersedia atau izin ditolak."
      );
      await stopScanner();
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {!active ? (
          <button
            type="button"
            disabled={starting}
            onClick={() => void startScanner()}
            className="min-h-[44px] px-4 rounded-lg bg-[#0B4F71] hover:bg-[#083D58] disabled:bg-[#CBD5E1] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>{starting ? "Mengaktifkan Kamera..." : "Aktifkan Kamera Scan QR"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="min-h-[44px] px-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-sm font-semibold inline-flex items-center gap-2"
          >
            <CameraOff className="w-4 h-4" aria-hidden="true" />
            <span>Matikan Kamera</span>
          </button>
        )}
      </div>

      {cameraError && (
        <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
          {cameraError}
        </p>
      )}

      <div
        id={regionId}
        className={`rounded-xl overflow-hidden border border-[#DCE7EE] bg-[#0F172A] ${
          active ? "min-h-[260px]" : "hidden"
        }`}
      />
    </div>
  );
}
