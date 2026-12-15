"use client";

import React from "react";
import { QrCode, ScanLine, Users, Wallet } from "lucide-react";
import { MotionCard } from "@/components/motion/MotionCard";
import { ScrollWordReveal } from "@/components/motion/ScrollWordReveal";

const STEPS = [
  {
    step: 1,
    icon: Users,
    title: "Pilih kategori & jumlah",
    description:
      "Tentukan jumlah tiket Dewasa dan Anak-Anak pada kategori Local atau Umum tanpa data pribadi.",
  },
  {
    step: 2,
    icon: Wallet,
    title: "Pilih Tunai atau QRIS",
    description:
      "Pilih QRIS untuk langsung memindai kode pembayaran atau Tunai di loket.",
  },
  {
    step: 3,
    icon: QrCode,
    title: "Terima tagihan & tiket",
    description:
      "Tagihan beserta nominal yang harus dibayarkan, QRIS (bila dipilih), dan QR tiket langsung terbit.",
  },
  {
    step: 4,
    icon: ScanLine,
    title: "Pindai di pintu masuk",
    description:
      "Tunjukkan QR tiket digital Anda kepada petugas pintu masuk Kolam Mandala.",
  },
];

interface HowToVisitSectionProps {
  id?: string;
}

export function HowToVisitSection({ id }: HowToVisitSectionProps) {
  return (
    <section id={id} className="bg-white border-y border-[#D6E4EE] py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col gap-2 max-w-2xl mb-10">
          <span className="text-xs font-medium uppercase tracking-wider text-[#15658C]">
            Alur Pembelian Tiket
          </span>
          <ScrollWordReveal
            as="h2"
            text="Mulai Kunjunganmu dengan Mudah."
            className="font-display font-semibold text-3xl sm:text-4xl text-[#162633]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <MotionCard
                key={item.step}
                delay={idx * 0.08}
                className="flex flex-col gap-3.5 p-6 rounded-[16px] bg-[#F4F8FB] border border-[#D6E4EE]"
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-full bg-[#0B4D70] text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#C4A46B] text-[#162633] font-display font-semibold text-base flex items-center justify-center tabular-nums">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-semibold text-base text-[#162633]">{item.title}</h3>
                <p className="text-sm text-[#4B6273]">{item.description}</p>
              </MotionCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
