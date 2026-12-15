"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  MapPin,
  QrCode,
  ShieldCheck,
  Ticket,
  Trees,
  Waves,
} from "lucide-react";
import { MotionCard } from "@/components/motion/MotionCard";
import { ScrollWordReveal } from "@/components/motion/ScrollWordReveal";
import { HowToVisitSection } from "@/components/visitor/HowToVisitSection";
import { usePublicConfig } from "@/components/visitor/PublicConfigProvider";
import { TicketPurchaseForm } from "@/components/visitor/TicketPurchaseForm";
import { VisitorFooter } from "@/components/visitor/VisitorFooter";
import { VisitorHeader } from "@/components/visitor/VisitorHeader";
import { resolveHeroVideoUrl, resolvePoolPhotoUrl } from "@/lib/brand";

export default function HomePage() {
  const router = useRouter();
  const { config, loading } = usePublicConfig();

  const [quickCode, setQuickCode] = useState("");
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  const venueName = config?.settings?.venue_name || "Kolam Mandala";
  const tagline =
    config?.settings?.venue_tagline ||
    "Nikmati kesegaran alami di Desa Bayan, Lombok Utara dengan pemesanan tiket tanpa akun dan tanpa data pribadi.";
  const operatingHours = config?.settings?.operating_hours || "";
  const poolPhotoUrl = resolvePoolPhotoUrl(config?.settings?.pool_photo_url);
  const heroVideoUrl = resolveHeroVideoUrl(config?.settings?.hero_video_url);

  useEffect(() => {
    const videoEl = heroVideoRef.current;
    if (!videoEl || typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPlayback = (reduceMotion: boolean) => {
      if (reduceMotion) {
        videoEl.pause();
      } else {
        const playPromise = videoEl.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
      }
    };

    syncPlayback(mediaQuery.matches);
    const handleChange = (event: MediaQueryListEvent) => syncPlayback(event.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  function handleQuickLookup(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = quickCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/status/${encodeURIComponent(cleaned)}`);
  }

  return (
    <>
      <VisitorHeader />

      <main id="beranda" className="flex-1">
        {/* Hero Section (Editorial Two-Column Composition with Full-Bleed Video Backdrop) */}
        <section className="relative bg-[#062C43] text-white overflow-hidden">
          <div className="absolute inset-0" aria-hidden="true">
            <video
              ref={heroVideoRef}
              src={heroVideoUrl}
              poster={poolPhotoUrl || undefined}
              width={1280}
              height={720}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#062C43]/68" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-20 sm:pt-16 sm:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
              {/* Left Main Editorial Column */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="inline-flex items-center gap-2 self-start px-4 py-1.5 rounded-full bg-[#083A56]/90 border border-white/30">
                  <MapPin className="w-4 h-4 text-[#C4A46B] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium tracking-wider uppercase text-white">
                    Natural Spring • Desa Bayan
                  </span>
                </div>

                <ScrollWordReveal
                  as="h1"
                  immediate
                  text={`Temukan Kesegaran Alam di ${venueName}.`}
                  className="font-display font-semibold text-3xl sm:text-5xl leading-[1.15] tracking-tight text-white"
                />

                <p className="text-base sm:text-lg text-white max-w-2xl leading-relaxed">
                  {tagline}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/beli-tiket"
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-full bg-white text-[#0B4D70] hover:bg-[#F4F8FB] text-sm font-semibold transition-colors"
                  >
                    <Ticket className="w-4 h-4" aria-hidden="true" />
                    <span>Beli Tiket Masuk</span>
                  </Link>

                  <Link
                    href="/cek-transaksi"
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-full bg-[#083A56]/90 text-white border border-white/40 hover:bg-[#0B4D70] text-sm font-semibold transition-colors"
                  >
                    <span>Cek Status Transaksi</span>
                  </Link>
                </div>
              </div>

              {/* Right Supporting Editorial Highlight Card */}
              <div className="lg:col-span-5 flex lg:justify-end">
                <MotionCard
                  delay={0.12}
                  className="w-full max-w-sm bg-white text-[#162633] rounded-[20px] p-4 border border-[#D6E4EE] shadow-serenity flex flex-col gap-3.5"
                >
                  {poolPhotoUrl ? (
                    <div className="aspect-[4/3] w-full rounded-[14px] overflow-hidden bg-[#E8F2F8]">
                      <img
                        src={poolPhotoUrl}
                        alt={`Foto ${venueName}`}
                        width={640}
                        height={480}
                        fetchPriority="high"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[4/3] w-full rounded-[14px] bg-[#F4F8FB] border border-[#D6E4EE] p-4 flex items-center justify-center overflow-hidden">
                      <img
                        src="/brand/kolam-mandala-logo.png"
                        alt={`Logo ${venueName}`}
                        width={320}
                        height={320}
                        className="w-48 h-48 object-contain bg-transparent"
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-1 px-1">
                    <span className="text-xs font-medium text-[#15658C] uppercase tracking-wider">
                      Destinasi Alam
                    </span>
                    <h2 className="font-display font-semibold text-xl text-[#162633]">
                      Kunjungan {venueName}
                    </h2>
                    <p className="text-sm text-[#4B6273] flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#0B4D70] shrink-0" aria-hidden="true" />
                      <span>
                        {loading
                          ? "Memuat jam operasional..."
                          : operatingHours || "Jam operasional belum diatur pengelola"}
                      </span>
                    </p>
                  </div>
                </MotionCard>
              </div>
            </div>
          </div>
        </section>

        {/* Overlapping Quick Ticket Booking Panel (Direct Visitor Flow: Count + Tunai/QRIS) */}
        <section id="quick-booking" className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 -mt-10">
          <TicketPurchaseForm variant="bar" />
        </section>

        {/* Section Why Choose Mandala (Pool Mist Sky Tint Background) */}
        <section className="bg-[#E8F2F8] py-16 sm:py-20 mt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 flex flex-col gap-3">
                <span className="text-xs font-medium uppercase tracking-wider text-[#15658C]">
                  Mandala Spring Pool
                </span>
                <ScrollWordReveal
                  as="h2"
                  text={`Mengapa Berkunjung ke ${venueName}?`}
                  className="font-display font-semibold text-3xl sm:text-4xl text-[#162633] leading-tight"
                />
                <p className="text-base text-[#4B6273] leading-relaxed">
                  Destinasi rekreasi air alami di Desa Bayan yang menghadirkan ketenangan alam dan kemudahan pembelian tiket masuk secara langsung.
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <MotionCard delay={0} className="bg-white rounded-[16px] p-6 border border-[#D6E4EE] flex flex-col gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] flex items-center justify-center">
                    <Trees className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-base text-[#162633]">Suasana alami</h3>
                  <p className="text-sm text-[#4B6273]">
                    Lingkungan hijau Desa Bayan yang tenang dan menyegarkan untuk beristirahat.
                  </p>
                </MotionCard>

                <MotionCard delay={0.07} className="bg-white rounded-[16px] p-6 border border-[#D6E4EE] flex flex-col gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] flex items-center justify-center">
                    <Waves className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-base text-[#162633]">Pengalaman rekreasi</h3>
                  <p className="text-sm text-[#4B6273]">
                    Menikmati kesegaran air dan waktu berkualitas bersama keluarga maupun kerabat.
                  </p>
                </MotionCard>

                <MotionCard delay={0.14} className="bg-white rounded-[16px] p-6 border border-[#D6E4EE] flex flex-col gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-base text-[#162633]">Tanpa identitas pribadi</h3>
                  <p className="text-sm text-[#4B6273]">
                    Cukup isi total jumlah pengunjung tanpa perlu membuat akun atau mengisi data pribadi.
                  </p>
                </MotionCard>

                <MotionCard delay={0.21} className="bg-white rounded-[16px] p-6 border border-[#D6E4EE] flex flex-col gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F2F8] text-[#0B4D70] flex items-center justify-center">
                    <QrCode className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-base text-[#162633]">Tunai &amp; QRIS langsung</h3>
                  <p className="text-sm text-[#4B6273]">
                    Kode QRIS langsung terlampir saat memesan atau bayar tunai cepat di loket masuk.
                  </p>
                </MotionCard>
              </div>
            </div>
          </div>
        </section>

        {/* Section Alur Kunjungan (4-Step Horizontal Stepper) */}
        <HowToVisitSection id="cara-berkunjung" />

        {/* Quick Lookup + Editorial CTA Banner */}
        <section id="status-transaksi" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-12">
          <MotionCard className="bg-white rounded-[20px] border border-[#D6E4EE] shadow-serenity p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <span className="text-xs font-medium uppercase tracking-wider text-[#15658C]">
                Pelacakan Pesanan
              </span>
              <ScrollWordReveal
                as="h2"
                text="Sudah Melakukan Transaksi?"
                className="font-display font-semibold text-2xl text-[#162633]"
              />
              <p className="text-sm text-[#4B6273]">
                Masukkan kode transaksi Anda untuk melihat status pembayaran, membuka lampiran QRIS, atau mengunduh tiket masuk.
              </p>
            </div>
            <form onSubmit={handleQuickLookup} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
              <input
                type="text"
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                placeholder="Kode: KML-20261204-XXXXXX"
                aria-label="Masukkan kode transaksi"
                className="min-h-[46px] px-4 rounded-full border border-[#B8CFE0] bg-[#F4F8FB] font-mono-code text-sm uppercase sm:w-64 text-[#162633]"
              />
              <button
                type="submit"
                className="min-h-[46px] px-6 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-sm font-medium shrink-0 transition-colors"
              >
                Cek Status
              </button>
            </form>
          </MotionCard>

          <div className="relative rounded-[24px] overflow-hidden bg-[#0B4D70] text-white px-6 py-12 sm:px-12 sm:py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex flex-col gap-2 max-w-xl">
              <ScrollWordReveal
                as="h2"
                text={`Siap Menikmati Kesegaran ${venueName}?`}
                className="font-display font-semibold text-3xl sm:text-4xl text-white"
              />
              <p className="text-base text-white/90">
                Pesan tiket masuk lebih cepat langsung dari ponsel Anda sebelum tiba di loket.
              </p>
            </div>
            <Link
              href="/beli-tiket"
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-2.5 rounded-full bg-white text-[#0B4D70] hover:bg-[#F4F8FB] text-sm font-semibold transition-colors shrink-0"
            >
              <span>Pesan Sekarang</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <VisitorFooter />
    </>
  );
}
