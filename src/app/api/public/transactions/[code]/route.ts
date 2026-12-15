import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import type { TransactionView } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode) {
      return apiError("Kode transaksi wajib diisi.", 400);
    }

    const tx = await callGas<TransactionView | null>("transactions.getByCode", {
      transaction_code: cleanCode,
      include_qr_secrets: false,
    });

    if (!tx) {
      return apiError("Transaksi dengan kode tersebut tidak ditemukan.", 404);
    }

    return apiOk(tx);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal mengambil detail transaksi.", 500);
  }
}
