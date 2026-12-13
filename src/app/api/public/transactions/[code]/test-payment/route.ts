import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { getPaymentGatewayConfig } from "@/lib/payment-gateway";
import type { TransactionView } from "@/lib/types";
import { z } from "zod";

const testPaySchema = z.object({
  outcome: z.enum(["LUNAS", "GAGAL", "KEDALUWARSA"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const cfg = getPaymentGatewayConfig();
  if (cfg.mode !== "test_mode") {
    return apiError("Endpoint pengujian tidak aktif ketika kredensial payment gateway terpasang.", 403);
  }

  try {
    const { code } = await context.params;
    const cleanCode = String(code || "").trim().toUpperCase();
    const json = await req.json();
    const parsed = testPaySchema.safeParse(json);
    if (!parsed.success) {
      return apiError("Outcome pengujian harus LUNAS, GAGAL, atau KEDALUWARSA.", 400);
    }

    const tx = await callGas<TransactionView | null>("transactions.getByCode", {
      transaction_code: cleanCode,
      include_qr_secrets: false,
    });
    if (!tx) {
      return apiError("Transaksi tidak ditemukan.", 404);
    }
    if (tx.payment_method !== "QRIS") {
      return apiError("Hanya transaksi QRIS yang dapat diuji lewat jalur ini.", 400);
    }

    const res = await callGas("payments.webhook", {
      transaction_code: tx.transaction_code,
      payment_status: parsed.data.outcome,
      payment_reference: `TEST-QRIS-${tx.transaction_code}`,
      payment_amount: tx.total_amount,
    });

    return apiOk({
      test_mode: true,
      result: res,
    });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memproses pengujian QRIS.", 400);
  }
}
