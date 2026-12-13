"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, Ticket, X } from "lucide-react";
import { usePublicConfig } from "./PublicConfigProvider";
import { resolveBrandLogoUrl } from "@/lib/brand";

const NAV_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/beli-tiket", label: "Beli Tiket" },
  { href: "/informasi", label: "Informasi" },
  { href: "/cek-transaksi", label: "Status Transaksi" },
];

export function VisitorHeader() {
  const pathname = usePathname();
  const { config } = usePublicConfig();
  const [menuOpen, setMenuOpen] = useState(false);

  const venueName = config?.settings?.venue_name || "Kolam Mandala";
  const logoUrl = resolveBrandLogoUrl(config?.settings?.logo_url);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="no-print sticky top-0 z-40 bg-white border-b border-[#D6E4EE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-3 min-h-[44px] pr-2 text-[#0B4D70] rounded-lg"
        >
          <img
            src={logoUrl}
            alt={`Logo ${venueName}`}
            width={48}
            height={48}
            className="w-12 h-12 object-contain bg-transparent shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-display font-semibold text-base text-[#0B4D70] tracking-tight uppercase truncate">
              {venueName}
            </span>
            <span className="text-xs font-medium text-[#4B6273] truncate">Desa Bayan</span>
          </div>
        </Link>

        <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium py-2 transition-colors ${
                  active
                    ? "text-[#0B4D70] border-b-2 border-[#0B4D70]"
                    : "text-[#4B6273] hover:text-[#0B4D70]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/cek-transaksi"
            aria-label="Cek Status Transaksi"
            className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-[#D6E4EE] text-[#0B4D70] hover:bg-[#E8F2F8]"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </Link>

          <Link
            href="/beli-tiket"
            className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-sm font-medium transition-colors"
          >
            <Ticket className="w-4 h-4" aria-hidden="true" />
            <span>Pesan Sekarang</span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-visitor-nav"
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-[#D6E4EE] text-[#162633] hover:bg-[#F4F8FB]"
          >
            {menuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-visitor-nav"
          aria-label="Menu Mobile"
          className="md:hidden border-t border-[#D6E4EE] bg-white px-4 py-3 space-y-1"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className={`block px-4 py-3 rounded-xl text-sm font-medium min-h-[44px] ${
                pathname === item.href
                  ? "bg-[#E8F2F8] text-[#0B4D70]"
                  : "text-[#162633] hover:bg-[#E8F2F8] hover:text-[#0B4D70]"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/beli-tiket"
            onClick={() => setMenuOpen(false)}
            className="block px-4 py-3 rounded-full text-sm font-medium min-h-[44px] bg-[#0B4D70] text-white text-center mt-2"
          >
            Pesan Tiket Sekarang
          </Link>
        </nav>
      )}
    </header>
  );
}
