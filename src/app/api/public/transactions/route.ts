import { apiError, apiOk } from "@/lib/api-response";
import { buildGasCacheKey, setGasCacheEntry } from "@/lib/gas-cache";
import { callGas } from "@/lib/gas-client";
import { createQrisPaymentSession } from "@/lib/payment-gateway";
import type { TransactionView } from "@/lib/types";
import { createTransactionSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = createTransactionSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Input transaksi tidak valid.", 400);
    }

    const tierSum =
      parsed.data.local_adult_count +
      parsed.data.local_child_count +
      parsed.data.general_adult_count +
      parsed.data.general_child_count;
    const totalVisitors = tierSum > 0 ? tierSum : (parsed.data.visitor_count ?? 0);

    let tx = await callGas<TransactionView>("transactions.create", {
      ...parsed.data,
      visitor_count: totalVisitors,
    });

    // Pastikan transaksi langsung lunas dan tiket otomatis tervalidasi tanpa menunggu admin/petugas,
    // termasuk jika deployment GAS belum disinkronkan dengan TransactionService.gs terbaru.
    if (tx.payment_status === "MENUNGGU_PEMBAYARAN") {
      let paymentRef = tx.payment_method === "QRIS" ? tx.transaction_code : undefined;
      if (tx.payment_method === "QRIS") {
        const session = await createQrisPaymentSession(tx);
        paymentRef = session.payment_reference;
        tx.qris_payment_session = {
          mode: session.mode,
          is_test_mode: session.is_test_mode,
          label: session.label,
          snap_token: session.snap_token,
          redirect_url: session.redirect_url,
        };
      }
      tx = await callGas<TransactionView>("payments.confirm", {
        transaction_code: tx.transaction_code,
        amount_received: tx.total_amount,
        payment_reference: paymentRef,
        actor_id: "AUTO_CHECKOUT",
      });
    }

    const unvalidatedTickets = (tx.tickets || []).filter(
      (t) => t.ticket_status !== "SUDAH_DIGUNAKAN"
    );
    if (unvalidatedTickets.length > 0) {
      const redeemResults = await Promise.all(
        unvalidatedTickets.map((ticket) =>
          callGas<{ ticket?: { ticket_code: string; used_at?: string | null } }>("tickets.redeem", {
            code_or_token: ticket.ticket_code,
            actor_id: "AUTO_VALIDASI",
          })
        )
      );
      const redeemedByCode = new Map<string, string | null>();
      redeemResults.forEach((r, idx) => {
        const tCode = unvalidatedTickets[idx].ticket_code;
        redeemedByCode.set(tCode, r?.ticket?.used_at || tx.created_at);
      });
      tx = {
        ...tx,
        transaction_status: "SELESAI",
        tickets: tx.tickets.map((t) =>
          redeemedByCode.has(t.ticket_code)
            ? {
                ...t,
                ticket_status: "SUDAH_DIGUNAKAN",
                used_at: redeemedByCode.get(t.ticket_code) ?? tx.created_at,
              }
            : t
        ),
      };
    }

    // Hangatkan cache server agar navigasi berikutnya ke tagihan/tiket tidak menunggu GAS lagi.
    const txCodeKey = buildGasCacheKey("transactions.getByCode", {
      transaction_code: tx.transaction_code,
      include_qr_secrets: false,
    });
    const txSecretKey = buildGasCacheKey("transactions.getByCode", {
      transaction_code: tx.transaction_code,
      include_qr_secrets: true,
    });
    setGasCacheEntry(txCodeKey, tx, 30_000);
    setGasCacheEntry(txSecretKey, tx, 30_000);

    return apiOk(tx, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal membuat transaksi tiket.";
    const status = msg.startsWith("BUSY:") ? 503 : 400;
    return apiError(msg, status);
  }
}
