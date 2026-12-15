import type { Metadata, Viewport } from "next";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import { SmoothScrollProvider } from "@/components/motion/SmoothScrollProvider";
import { PublicConfigProvider } from "@/components/visitor/PublicConfigProvider";

export const metadata: Metadata = {
  title: "Kunjungan Kolam Mandala | Natural Serenity Desa Bayan",
  description:
    "Pembelian tiket masuk Kolam Mandala langsung tanpa akun dan tanpa identitas pribadi. Mendukung pembayaran Tunai dan QRIS.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased flex flex-col">
        <SmoothScrollProvider>
          <PublicConfigProvider>{children}</PublicConfigProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
