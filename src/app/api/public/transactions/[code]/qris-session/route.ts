import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { createQrisPaymentSession } from "@/lib/payment-gateway";
import type { TransactionView } from "@/lib/types";

export async function POST(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cleanCode = String(code || "").trim().toUpperCase();
    const tx = await callGas<TransactionView | null>("transactions.getByCode", {
      transaction_code: cleanCode,
      include_qr_secrets: false,
    });

    if (!tx) {
      return apiError("Transaksi tidak ditemukan.", 404);
    }
    if (tx.payment_method !== "QRIS") {
      return apiError("Transaksi ini tidak menggunakan metode QRIS.", 400);
    }
    if (tx.payment_status !== "MENUNGGU_PEMBAYARAN") {
      return apiError(`Status pembayaran saat ini: ${tx.payment_status}`, 400);
    }

    const session = await createQrisPaymentSession(tx);
    await callGas("payments.attachReference", {
      transaction_id: tx.transaction_id,
      payment_reference: session.payment_reference,
    });

    return apiOk({
      mode: session.mode,
      is_test_mode: session.is_test_mode,
      label: session.label,
      snap_token: session.snap_token,
      redirect_url: session.redirect_url,
    });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal menyiapkan sesi QRIS.", 400);
  }
}
