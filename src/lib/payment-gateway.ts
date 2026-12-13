import type { PaymentStatus, TransactionView } from "./types";

export type GatewayMode = "test_mode" | "midtrans_sandbox" | "midtrans_production";

export function getPaymentGatewayConfig(): {
  mode: GatewayMode;
  provider: string;
  hasMidtransKeys: boolean;
} {
  const rawMode = (process.env.PAYMENT_MODE || "test_mode") as GatewayMode;
  const serverKey = process.env.MIDTRANS_SERVER_KEY || "";
  const clientKey = process.env.MIDTRANS_CLIENT_KEY || "";
  const hasMidtransKeys = Boolean(serverKey && clientKey);

  if (!hasMidtransKeys) {
    return {
      mode: "test_mode",
      provider: process.env.PAYMENT_GATEWAY_PROVIDER || "MIDTRANS",
      hasMidtransKeys: false,
    };
  }

  return {
    mode: rawMode === "midtrans_production" ? "midtrans_production" : "midtrans_sandbox",
    provider: process.env.PAYMENT_GATEWAY_PROVIDER || "MIDTRANS",
    hasMidtransKeys: true,
  };
}

export async function createQrisPaymentSession(tx: TransactionView): Promise<{
  mode: GatewayMode;
  is_test_mode: boolean;
  label: string;
  payment_reference: string;
  snap_token?: string;
  redirect_url?: string;
}> {
  const cfg = getPaymentGatewayConfig();

  if (cfg.mode === "test_mode" || !cfg.hasMidtransKeys) {
    return {
      mode: "test_mode",
      is_test_mode: true,
      label: "QRIS Kolam Mandala (Konfirmasi Kasir / Mode Pengujian)",
      payment_reference: `QRIS-${tx.transaction_code}`,
      redirect_url: `/pembayaran/${tx.transaction_code}`,
    };
  }

  const baseUrl =
    cfg.mode === "midtrans_production"
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const authHeader = Buffer.from(`${process.env.MIDTRANS_SERVER_KEY}:`).toString("base64");

  const payload = {
    transaction_details: {
      order_id: tx.transaction_code,
      gross_amount: tx.total_amount,
    },
    enabled_payments: ["other_qris", "gopay", "shopeepay"],
    item_details: [
      {
        id: "TIKET-KOLAM-MANDALA",
        price: tx.unit_price_snapshot,
        quantity: tx.visitor_count,
        name: tx.ticket_label_snapshot.substring(0, 50),
      },
    ],
  };

  const res = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const data = (await res.json()) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };

  if (!res.ok || !data.token) {
    throw new Error(
      `Gagal membuat sesi QRIS Midtrans: ${(data.error_messages || []).join(", ") || res.statusText}`
    );
  }

  return {
    mode: cfg.mode,
    is_test_mode: false,
    label: cfg.mode === "midtrans_production" ? "Midtrans QRIS Production" : "Midtrans QRIS Sandbox",
    payment_reference: tx.transaction_code,
    snap_token: data.token,
    redirect_url: data.redirect_url,
  };
}

export function mapMidtransStatusToInternal(
  transactionStatus: string,
  fraudStatus?: string
): PaymentStatus {
  if (transactionStatus === "capture") {
    return fraudStatus === "challenge" ? "MENUNGGU_PEMBAYARAN" : "LUNAS";
  }
  if (transactionStatus === "settlement") {
    return "LUNAS";
  }
  if (transactionStatus === "pending") {
    return "MENUNGGU_PEMBAYARAN";
  }
  if (transactionStatus === "expire") {
    return "KEDALUWARSA";
  }
  if (transactionStatus === "cancel") {
    return "DIBATALKAN";
  }
  return "GAGAL";
}
