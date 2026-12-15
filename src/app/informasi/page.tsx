"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Clock,
  Info,
  MapPin,
  Phone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { MotionCard } from "@/components/motion/MotionCard";
import { ScrollWordReveal } from "@/components/motion/ScrollWordReveal";
import { HowToVisitSection } from "@/components/visitor/HowToVisitSection";
import { usePublicConfig } from "@/components/visitor/PublicConfigProvider";
import { VisitorFooter } from "@/components/visitor/VisitorFooter";
import { VisitorHeader } from "@/components/visitor/VisitorHeader";
import { resolvePoolPhotoUrl } from "@/lib/brand";
import { formatRupiah } from "@/lib/format";
import { resolveTicketPricesFromSettings } from "@/lib/ticket-pricing";

export default function InformasiPage() {
  const { config, loading, error, refreshConfig } = usePublicConfig();

  const venueName = config?.settings?.venue_name || "Kolam Mandala";
  const tagline =
    config?.settings?.venue_tagline ||
    "Nikmati kesegaran alami di Desa Bayan, Lombok Utara dengan pemesanan tiket tanpa akun dan tanpa data pribadi.";
  const operatingHours = config?.settings?.operating_hours || "";
  const contactInfo = config?.settings?.contact_info || "";
  const poolPhotoUrl = resolvePoolPhotoUrl(config?.settings?.pool_photo_url);
  const ticketLabel = config?.ticket_label || "Tiket Masuk Kolam Mandala";
  const prices =
    config?.ticket_prices ??
    resolveTicketPricesFromSettings(config?.settings || {});

  return (
    <>
      <VisitorHeader />

      <main className="flex-1 bg-[#F4F8FB]">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#0B4D70] hover:text-[#083A56] min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <Link
              href="/beli-tiket"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-sm font-medium transition-colors"
            >
              <Ticket className="w-4 h-4" aria-hidden="true" />
              <span>Beli Tiket Masuk</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E8F2F8] border border-[#B8CFE0] text-xs font-medium text-[#0B4D70]">
                <Info className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Informasi Kunjungan Resmi</span>
              </div>
              <ScrollWordReveal
                as="h1"
                immediate
                text={`Informasi ${venueName}`}
                className="font-display font-semibold text-3xl sm:text-4xl text-[#162633]"
              />
              <p className="text-base text-[#4B6273] leading-relaxed max-w-2xl">{tagline}</p>
              <div className="inline-flex items-center gap-2 text-sm text-[#0B4D70] font-medium pt-1">
                <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Desa Bayan, Kabupaten Lombok Utara, Nusa Tenggara Barat</span>
              </div>
            </div>

            {poolPhotoUrl ? (
              <div className="lg:col-span-5">
                <div className="rounded-[20px] overflow-hidden border border-[#D6E4EE] bg-white p-2.5 shadow-serenity">
                  <div className="aspect-[16/10] rounded-[14px] overflow-hidden bg-[#E8F2F8]">
                    <img
                      src={poolPhotoUrl}
                      alt={`Suasana ${venueName}`}
                      width={640}
                      height={400}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {error && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#BA1A1A] rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshConfig()}
                className="min-h-[40px] px-4 rounded-full bg-[#0B4D70] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            </div>
          )}

          {/* Ringkasan Tarif, Jam Operasional & Kontak dari Konfigurasi Pengelola */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <MotionCard delay={0} className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 shadow-serenity space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] inline-flex items-center justify-center">
                <Ticket className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-display font-semibold text-lg text-[#162633]">{ticketLabel}</h2>
              {loading ? (
                <p className="text-sm font-semibold text-[#4B6273]">Memuat...</p>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-[#F4F8FB] border border-[#D6E4EE] p-2.5 space-y-1">
                    <p className="font-semibold text-[#15658C] uppercase tracking-wider">1. Local</p>
                    <div className="flex items-center justify-between text-[#162633]">
                      <span>Dewasa</span>
                      <span className="font-bold text-[#0B4D70] tabular-nums">
                        {formatRupiah(prices.local_adult)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#162633]">
                      <span>Anak-Anak</span>
                      <span className="font-bold text-[#0B4D70] tabular-nums">
                        {formatRupiah(prices.local_child)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F4F8FB] border border-[#D6E4EE] p-2.5 space-y-1">
                    <p className="font-semibold text-[#15658C] uppercase tracking-wider">2. Umum</p>
                    <div className="flex items-center justify-between text-[#162633]">
                      <span>Dewasa</span>
                      <span className="font-bold text-[#0B4D70] tabular-nums">
                        {formatRupiah(prices.general_adult)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#162633]">
                      <span>Anak-Anak</span>
                      <span className="font-bold text-[#0B4D70] tabular-nums">
                        {formatRupiah(prices.general_child)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              <p className="text-xs text-[#4B6273]">
                Tarif resmi per orang (1 hingga 100 pengunjung per transaksi).
              </p>
            </MotionCard>

            <MotionCard delay={0.08} className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 shadow-serenity space-y-2">
              <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] inline-flex items-center justify-center">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-display font-semibold text-lg text-[#162633]">Jam Operasional</h2>
              <p className="text-sm font-semibold text-[#162633]">
                {loading
                  ? "Memuat..."
                  : operatingHours || "Jam operasional belum diatur pengelola."}
              </p>
              <p className="text-xs text-[#4B6273]">
                Jadwal mengikuti pembaruan resmi dari pengelola {venueName}.
              </p>
            </MotionCard>

            <MotionCard delay={0.16} className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 shadow-serenity space-y-2">
              <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] inline-flex items-center justify-center">
                <Phone className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-display font-semibold text-lg text-[#162633]">Kontak Pengelola</h2>
              <p className="text-sm font-semibold text-[#162633]">
                {loading
                  ? "Memuat..."
                  : contactInfo || "Kontak pengelola belum ditambahkan."}
              </p>
              <p className="text-xs text-[#4B6273]">
                Untuk bantuan langsung di lokasi, hubungi kasir loket atau petugas pintu masuk.
              </p>
            </MotionCard>
          </div>
        </section>

        <HowToVisitSection />

        {/* Metode Pembayaran & Ketentuan Tiket */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <MotionCard delay={0} className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 sm:p-7 shadow-serenity space-y-4">
              <ScrollWordReveal
                as="h2"
                text="Metode Pembayaran yang Didukung"
                className="font-display font-semibold text-2xl text-[#162633]"
              />
              <div className="space-y-4">
                <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-[#F4F8FB] border border-[#D6E4EE]">
                  <QrCode className="w-5 h-5 text-[#0B4D70] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <h3 className="font-semibold text-sm text-[#162633]">Pembayaran QRIS</h3>
                    <p className="text-xs text-[#4B6273] leading-relaxed">
                      Nominal tagihan beserta kode QRIS langsung ditampilkan setelah pemesanan dibuat.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-[#F4F8FB] border border-[#D6E4EE]">
                  <Banknote className="w-5 h-5 text-[#0B4D70] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <h3 className="font-semibold text-sm text-[#162633]">Pembayaran Tunai di Loket</h3>
                    <p className="text-xs text-[#4B6273] leading-relaxed">
                      Nominal yang harus dibayarkan dan kode transaksi langsung tertera untuk pembayaran tunai di loket.
                    </p>
                  </div>
                </div>
              </div>
            </MotionCard>

            <MotionCard delay={0.1} className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 sm:p-7 shadow-serenity space-y-4">
              <ScrollWordReveal
                as="h2"
                text="Ketentuan Tiket & Privasi"
                className="font-display font-semibold text-2xl text-[#162633]"
              />
              <ul className="space-y-3 text-sm text-[#4B6273]">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#0B4D70] shrink-0 mt-1" aria-hidden="true" />
                  <span>
                    <strong className="text-[#162633]">Tanpa identitas pribadi:</strong> Pemesanan tiket tidak meminta nama, email, maupun nomor telepon pengunjung.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Ticket className="w-4 h-4 text-[#0B4D70] shrink-0 mt-1" aria-hidden="true" />
                  <span>
                    <strong className="text-[#162633]">Satu QR per pengunjung:</strong> Tiket QR Code langsung terbit setelah tagihan dibuat tanpa menunggu konfirmasi admin dan berlaku untuk 1 kali masuk di pintu masuk.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#0B4D70] shrink-0 mt-1" aria-hidden="true" />
                  <span>
                    <strong className="text-[#162633]">Cek status kapan saja:</strong> Simpan kode transaksi (`KML-...`) untuk memantau status atau mengunduh ulang QR tiket lewat menu{" "}
                    <Link href="/cek-transaksi" className="text-[#0B4D70] underline font-medium">
                      Status Transaksi
                    </Link>
                    .
                  </span>
                </li>
              </ul>

              <div className="pt-2">
                <Link
                  href="/beli-tiket"
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-sm font-medium transition-colors"
                >
                  <span>Lanjut ke Menu Pembelian Tiket</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </MotionCard>
          </div>
        </section>
      </main>

      <VisitorFooter />
    </>
  );
}
