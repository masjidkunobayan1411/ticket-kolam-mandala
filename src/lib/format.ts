export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateTimeMakassar(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + " WITA"
  );
}

export function paymentStatusLabel(status: string): string {
  switch (status) {
    case "MENUNGGU_PEMBAYARAN":
      return "Menunggu Pembayaran";
    case "LUNAS":
      return "Lunas";
    case "KEDALUWARSA":
      return "Kedaluwarsa";
    case "GAGAL":
      return "Gagal";
    case "DIBATALKAN":
      return "Dibatalkan";
    default:
      return status;
  }
}

export function ticketStatusLabel(status: string): string {
  switch (status) {
    case "MENUNGGU_PEMBAYARAN":
      return "Belum Lunas";
    case "AKTIF":
      return "Aktif (Siap Digunakan)";
    case "SUDAH_DIGUNAKAN":
      return "Tervalidasi";
    case "DIBATALKAN":
      return "Dibatalkan";
    case "KEDALUWARSA":
      return "Kedaluwarsa";
    default:
      return status;
  }
}
