import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { getPaymentGatewayConfig } from "@/lib/payment-gateway";
import { resolveTicketPricesFromSettings } from "@/lib/ticket-pricing";
import type { SettingItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const PUBLIC_SETTING_KEYS = new Set([
  "venue_name",
  "venue_tagline",
  "ticket_label",
  "ticket_price",
  "ticket_price_local_adult",
  "ticket_price_local_child",
  "ticket_price_general_adult",
  "ticket_price_general_child",
  "operating_hours",
  "logo_url",
  "pool_photo_url",
  "hero_video_url",
  "qris_image_url",
  "qris_merchant_name",
  "contact_info",
  "payment_expiry_minutes_cash",
  "payment_expiry_minutes_qris",
]);

export async function GET() {
  try {
    const settings = await callGas<SettingItem[]>("settings.get", {});

    const settingsMap: Record<string, string> = {};
    for (const s of settings) {
      if (PUBLIC_SETTING_KEYS.has(s.setting_name)) {
        settingsMap[s.setting_name] = s.setting_value == null ? "" : String(s.setting_value);
      }
    }

    const ticketPrices = resolveTicketPricesFromSettings(settingsMap);
    const gateway = getPaymentGatewayConfig();

    return apiOk({
      settings: settingsMap,
      ticket_prices: ticketPrices,
      ticket_price: ticketPrices.general_adult,
      ticket_label: settingsMap.ticket_label || "Tiket Masuk Kolam Mandala",
      payment_gateway: {
        mode: gateway.mode,
        is_test_mode: gateway.mode === "test_mode",
        provider: gateway.provider,
      },
    });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat konfigurasi tiket.", 500);
  }
}
