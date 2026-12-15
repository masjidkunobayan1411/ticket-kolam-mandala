import type {
  AgeGroup,
  TicketBreakdownItem,
  TicketCountsInput,
  TicketPrices,
  TicketTierKey,
  TransactionView,
  TransactionVisitorCategory,
  VisitorCategory,
} from "./types";

export const DEFAULT_TICKET_PRICES: TicketPrices = {
  local_adult: 2000,
  local_child: 2000,
  general_adult: 5000,
  general_child: 2000,
};

export interface TicketTierDefinition {
  key: TicketTierKey;
  countField: keyof TicketCountsInput;
  settingKey:
    | "ticket_price_local_adult"
    | "ticket_price_local_child"
    | "ticket_price_general_adult"
    | "ticket_price_general_child";
  category: VisitorCategory;
  categoryLabel: string;
  ageGroup: AgeGroup;
  ageLabel: string;
  label: string;
  defaultPrice: number;
}

export const TICKET_TIER_DEFINITIONS: TicketTierDefinition[] = [
  {
    key: "local_adult",
    countField: "local_adult_count",
    settingKey: "ticket_price_local_adult",
    category: "LOCAL",
    categoryLabel: "Local",
    ageGroup: "DEWASA",
    ageLabel: "Dewasa",
    label: "Local - Dewasa",
    defaultPrice: DEFAULT_TICKET_PRICES.local_adult,
  },
  {
    key: "local_child",
    countField: "local_child_count",
    settingKey: "ticket_price_local_child",
    category: "LOCAL",
    categoryLabel: "Local",
    ageGroup: "ANAK",
    ageLabel: "Anak-Anak",
    label: "Local - Anak-Anak",
    defaultPrice: DEFAULT_TICKET_PRICES.local_child,
  },
  {
    key: "general_adult",
    countField: "general_adult_count",
    settingKey: "ticket_price_general_adult",
    category: "UMUM",
    categoryLabel: "Umum",
    ageGroup: "DEWASA",
    ageLabel: "Dewasa",
    label: "Umum - Dewasa",
    defaultPrice: DEFAULT_TICKET_PRICES.general_adult,
  },
  {
    key: "general_child",
    countField: "general_child_count",
    settingKey: "ticket_price_general_child",
    category: "UMUM",
    categoryLabel: "Umum",
    ageGroup: "ANAK",
    ageLabel: "Anak-Anak",
    label: "Umum - Anak-Anak",
    defaultPrice: DEFAULT_TICKET_PRICES.general_child,
  },
];

function parsePriceSetting(raw: string | undefined, fallback: number): number {
  if (raw === undefined || String(raw).trim() === "") {
    return fallback;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.floor(num);
}

export function resolveTicketPricesFromSettings(
  settingsMap: Record<string, string | undefined>
): TicketPrices {
  return {
    local_adult: parsePriceSetting(
      settingsMap.ticket_price_local_adult,
      DEFAULT_TICKET_PRICES.local_adult
    ),
    local_child: parsePriceSetting(
      settingsMap.ticket_price_local_child,
      DEFAULT_TICKET_PRICES.local_child
    ),
    general_adult: parsePriceSetting(
      settingsMap.ticket_price_general_adult,
      DEFAULT_TICKET_PRICES.general_adult
    ),
    general_child: parsePriceSetting(
      settingsMap.ticket_price_general_child,
      DEFAULT_TICKET_PRICES.general_child
    ),
  };
}

export interface ComputedTicketOrder {
  counts: TicketCountsInput;
  visitor_category: TransactionVisitorCategory;
  visitor_count: number;
  total_amount: number;
  unit_price_snapshot: number;
  ticket_label_snapshot: string;
  items: TicketBreakdownItem[];
  ticket_breakdown_json: string;
}

export function computeTicketOrder(
  input: Partial<TicketCountsInput> & { visitor_count?: number },
  prices: TicketPrices
): ComputedTicketOrder {
  let localAdult = Math.max(0, Math.floor(Number(input.local_adult_count || 0)));
  const localChild = Math.max(0, Math.floor(Number(input.local_child_count || 0)));
  let generalAdult = Math.max(0, Math.floor(Number(input.general_adult_count || 0)));
  const generalChild = Math.max(0, Math.floor(Number(input.general_child_count || 0)));

  const explicitTierSum = localAdult + localChild + generalAdult + generalChild;
  if (explicitTierSum === 0 && Number(input.visitor_count || 0) > 0) {
    generalAdult = Math.floor(Number(input.visitor_count || 0));
  }

  const counts: TicketCountsInput = {
    local_adult_count: localAdult,
    local_child_count: localChild,
    general_adult_count: generalAdult,
    general_child_count: generalChild,
  };

  const totalVisitors =
    counts.local_adult_count +
    counts.local_child_count +
    counts.general_adult_count +
    counts.general_child_count;

  if (totalVisitors < 1 || totalVisitors > 100) {
    throw new Error("Jumlah pengunjung harus antara 1 sampai 100 orang.");
  }

  const items: TicketBreakdownItem[] = [];
  for (const tier of TICKET_TIER_DEFINITIONS) {
    const qty = counts[tier.countField];
    if (qty <= 0) continue;
    const unitPrice = prices[tier.key];
    if (unitPrice <= 0) {
      throw new Error(
        `Harga tiket ${tier.label} belum ditetapkan oleh pengelola Kolam Mandala.`
      );
    }
    items.push({
      tier_key: tier.key,
      category: tier.category,
      age_group: tier.ageGroup,
      label: tier.label,
      quantity: qty,
      unit_price: unitPrice,
      subtotal: qty * unitPrice,
    });
  }

  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
  const hasLocal = counts.local_adult_count + counts.local_child_count > 0;
  const hasGeneral = counts.general_adult_count + counts.general_child_count > 0;
  const visitorCategory: TransactionVisitorCategory =
    hasLocal && hasGeneral ? "CAMPURAN" : hasLocal ? "LOCAL" : "UMUM";

  const uniquePrices = new Set(items.map((i) => i.unit_price));
  const unitPriceSnapshot =
    uniquePrices.size === 1
      ? items[0].unit_price
      : Math.round(totalAmount / totalVisitors);

  const ticketLabelSnapshot = items
    .map((item) => `${item.label} (${item.quantity})`)
    .join(", ");

  return {
    counts,
    visitor_category: visitorCategory,
    visitor_count: totalVisitors,
    total_amount: totalAmount,
    unit_price_snapshot: unitPriceSnapshot,
    ticket_label_snapshot: ticketLabelSnapshot,
    items,
    ticket_breakdown_json: JSON.stringify(items),
  };
}

export function parseTicketBreakdownJson(raw?: string | null): TicketBreakdownItem[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object"
      )
      .map((item) => {
        const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
        const unitPrice = Math.max(0, Math.floor(Number(item.unit_price || 0)));
        return {
          tier_key: (item.tier_key as TicketTierKey) || "general_adult",
          category: (item.category === "LOCAL" ? "LOCAL" : "UMUM") as VisitorCategory,
          age_group: (item.age_group === "ANAK" ? "ANAK" : "DEWASA") as AgeGroup,
          label: String(item.label || "Tiket Masuk Kolam Mandala"),
          quantity: qty,
          unit_price: unitPrice,
          subtotal:
            item.subtotal !== undefined
              ? Math.max(0, Math.floor(Number(item.subtotal)))
              : qty * unitPrice,
        };
      })
      .filter((item) => item.quantity > 0);
  } catch {
    return [];
  }
}

export function resolveTransactionItems(tx: TransactionView): TicketBreakdownItem[] {
  if (Array.isArray(tx.ticket_items) && tx.ticket_items.length > 0) {
    return tx.ticket_items;
  }
  const fromJson = parseTicketBreakdownJson(tx.ticket_breakdown_json);
  if (fromJson.length > 0) {
    return fromJson;
  }
  const hasCounts =
    Number(tx.local_adult_count || 0) +
      Number(tx.local_child_count || 0) +
      Number(tx.general_adult_count || 0) +
      Number(tx.general_child_count || 0) >
    0;
  if (hasCounts) {
    const counts: Record<TicketTierKey, number> = {
      local_adult: Math.max(0, Math.floor(Number(tx.local_adult_count || 0))),
      local_child: Math.max(0, Math.floor(Number(tx.local_child_count || 0))),
      general_adult: Math.max(0, Math.floor(Number(tx.general_adult_count || 0))),
      general_child: Math.max(0, Math.floor(Number(tx.general_child_count || 0))),
    };
    return TICKET_TIER_DEFINITIONS.filter((tier) => counts[tier.key] > 0).map((tier) => {
      const qty = counts[tier.key];
      const unitPrice = DEFAULT_TICKET_PRICES[tier.key];
      return {
        tier_key: tier.key,
        category: tier.category,
        age_group: tier.ageGroup,
        label: tier.label,
        quantity: qty,
        unit_price: unitPrice,
        subtotal: qty * unitPrice,
      };
    });
  }

  return [
    {
      tier_key: "general_adult",
      category: "UMUM",
      age_group: "DEWASA",
      label: tx.ticket_label_snapshot || "Tiket Masuk Kolam Mandala",
      quantity: tx.visitor_count,
      unit_price: tx.unit_price_snapshot,
      subtotal: tx.total_amount,
    },
  ];
}

export function visitorCategoryLabel(cat?: string | null): string {
  if (cat === "LOCAL") return "Local";
  if (cat === "UMUM") return "Umum";
  if (cat === "CAMPURAN") return "Local & Umum";
  return "Umum";
}
