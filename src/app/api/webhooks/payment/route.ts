import { apiError, apiOk } from "@/lib/api-response";
import { computeMidtransSignature, verifyTestWebhookSignature } from "@/lib/crypto";
import { callGas } from "@/lib/gas-client";
import { getPaymentGatewayConfig, mapMidtransStatusToInternal } from "@/lib/payment-gateway";
import type { PaymentStatus } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const cfg = getPaymentGatewayConfig();

    // Jalur 1: Mode Pengujian Terlabel Jelas (saat kredensial Midtrans belum diset)
    if (body.mode === "test_mode") {
      if (cfg.mode !== "test_mode") {
        return apiError("Mode pengujian webhook dinonaktifkan saat gateway aktif.", 403);
      }
      const transactionCode = String(body.transaction_code || "").trim().toUpperCase();
      const paymentStatus = String(body.payment_status || "").trim() as PaymentStatus;
      const paymentAmount = Number(body.payment_amount || 0);
      const signature = String(body.signature || "");

      if (!verifyTestWebhookSignature(transactionCode, paymentStatus, paymentAmount, signature)) {
        return apiError("Signature webhook mode pengujian tidak valid.", 401);
      }

      const result = await callGas("payments.webhook", {
        transaction_code: transactionCode,
        payment_status: paymentStatus,
        payment_reference: `TEST-WH-${transactionCode}`,
        payment_amount: paymentAmount,
      });

      return apiOk(result);
    }

    // Jalur 2: Midtrans Official Webhook Notification
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      return apiError("MIDTRANS_SERVER_KEY belum dikonfigurasi.", 500);
    }

    const orderId = String(body.order_id || "");
    const statusCode = String(body.status_code || "");
    const grossAmount = String(body.gross_amount || "");
    const signatureKey = String(body.signature_key || "");
    const transactionStatus = String(body.transaction_status || "");
    const fraudStatus = String(body.fraud_status || "");
    const transactionId = String(body.transaction_id || orderId);

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return apiError("Payload notifikasi Midtrans tidak lengkap.", 400);
    }

    const expectedSig = computeMidtransSignature(orderId, statusCode, grossAmount, serverKey);
    if (expectedSig !== signatureKey) {
      return apiError("Signature Midtrans tidak valid.", 401);
    }

    const mappedStatus = mapMidtransStatusToInternal(transactionStatus, fraudStatus);
    const result = await callGas("payments.webhook", {
      transaction_code: orderId.toUpperCase(),
      payment_status: mappedStatus,
      payment_reference: transactionId,
      payment_amount: Number(grossAmount),
    });

    return apiOk(result);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memproses webhook pembayaran.", 400);
  }
}
