export interface RawGasTransaction {
  transaction_id: string;
  transaction_code: string;
  transaction_date: string;
  visitor_category?: string;
  local_adult_count?: number | string;
  local_child_count?: number | string;
  general_adult_count?: number | string;
  general_child_count?: number | string;
  ticket_breakdown_json?: string;
  ticket_label_snapshot?: string;
  visitor_count: number | string;
  unit_price_snapshot: number | string;
  total_amount: number | string;
  payment_method: string;
  payment_status: string;
  transaction_status: string;
  created_at: string;
}

export interface RawGasPayment {
  payment_id: string;
  transaction_id: string;
  transaction_code?: string;
  transaction_date?: string;
  payment_method: string;
  payment_reference?: string;
  payment_amount: number | string;
  amount_received: number | string;
  change_amount: number | string;
  payment_status: string;
  paid_at?: string | null;
}

export interface RawGasTicket {
  ticket_id: string;
  transaction_id: string;
  transaction_code?: string;
  payment_status?: string;
  ticket_code: string;
  ticket_category?: string;
  age_group?: string;
  ticket_type_label?: string;
  ticket_status: string;
  used_at?: string | null;
  validated_by?: string | null;
}

export interface VisitorCategoryGroupSummary {
  adult_count: number;
  child_count: number;
  total_count: number;
  adult_revenue: number;
  child_revenue: number;
  total_revenue: number;
}

export interface VisitorCategoryBreakdown {
  local: VisitorCategoryGroupSummary;
  general: VisitorCategoryGroupSummary;
  total_visitors: number;
  total_revenue: number;
}

export interface ReportDashboardPayload {
  range: { date_from: string; date_to: string };
  comparison: {
    previous_range: { date_from: string; date_to: string };
    current_revenue: number;
    previous_revenue: number;
    current_paid_transactions: number;
    previous_paid_transactions: number;
    current_tickets_sold: number;
    previous_tickets_sold: number;
  };
  summary_cards: {
    today_transactions: number;
    today_revenue: number;
    today_visitors: number;
    period_tickets_sold: number;
    active_tickets_total: number;
    used_tickets_total: number;
    waiting_payment_count: number;
  };
  period_totals: {
    total_revenue: number;
    paid_transactions_count: number;
    all_transactions_count: number;
    cash_revenue: number;
    qris_revenue: number;
    tickets_sold: number;
  };
  visitor_breakdown: VisitorCategoryBreakdown;
  charts: {
    daily_series: Array<{
      date: string;
      revenue: number;
      transactions: number;
      tickets_sold: number;
    }>;
  };
  report_rows: {
    revenue_rows: Array<Record<string, unknown>>;
    ticket_sales: Array<Record<string, unknown>>;
    cash_payments: Array<Record<string, unknown>>;
    qris_payments: Array<Record<string, unknown>>;
    ticket_validations: Array<Record<string, unknown>>;
    transactions: Array<Record<string, unknown>>;
  };
}

export interface ExtractedTierBreakdown {
  local_adult_count: number;
  local_child_count: number;
  general_adult_count: number;
  general_child_count: number;
  local_adult_revenue: number;
  local_child_revenue: number;
  general_adult_revenue: number;
  general_child_revenue: number;
}

export function extractTxTierBreakdown(tx: {
  local_adult_count?: number | string;
  local_child_count?: number | string;
  general_adult_count?: number | string;
  general_child_count?: number | string;
  ticket_breakdown_json?: string;
  visitor_count?: number | string;
  total_amount?: number | string;
}): ExtractedTierBreakdown {
  const visitorCount = Math.max(0, Math.floor(Number(tx.visitor_count || 0)));
  const totalAmount = Math.max(0, Math.floor(Number(tx.total_amount || 0)));

  if (tx.ticket_breakdown_json && typeof tx.ticket_breakdown_json === "string") {
    try {
      const parsed = JSON.parse(tx.ticket_breakdown_json) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const res: ExtractedTierBreakdown = {
          local_adult_count: 0,
          local_child_count: 0,
          general_adult_count: 0,
          general_child_count: 0,
          local_adult_revenue: 0,
          local_child_revenue: 0,
          general_adult_revenue: 0,
          general_child_revenue: 0,
        };
        for (const raw of parsed) {
          if (!raw || typeof raw !== "object") continue;
          const item = raw as Record<string, unknown>;
          const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
          const unitPrice = Math.max(0, Math.floor(Number(item.unit_price || 0)));
          const sub =
            item.subtotal !== undefined
              ? Math.max(0, Math.floor(Number(item.subtotal)))
              : qty * unitPrice;
          const cat = String(item.category || "").toUpperCase();
          const age = String(item.age_group || "").toUpperCase();
          if (cat === "LOCAL" && age === "ANAK") {
            res.local_child_count += qty;
            res.local_child_revenue += sub;
          } else if (cat === "LOCAL") {
            res.local_adult_count += qty;
            res.local_adult_revenue += sub;
          } else if (age === "ANAK") {
            res.general_child_count += qty;
            res.general_child_revenue += sub;
          } else {
            res.general_adult_count += qty;
            res.general_adult_revenue += sub;
          }
        }
        const sumCounts =
          res.local_adult_count +
          res.local_child_count +
          res.general_adult_count +
          res.general_child_count;
        if (sumCounts > 0) {
          return res;
        }
      }
    } catch {
      // Lanjut ke pembacaan kolom angka
    }
  }

  const la = Math.max(0, Math.floor(Number(tx.local_adult_count || 0)));
  const lc = Math.max(0, Math.floor(Number(tx.local_child_count || 0)));
  const ga = Math.max(0, Math.floor(Number(tx.general_adult_count || 0)));
  const gc = Math.max(0, Math.floor(Number(tx.general_child_count || 0)));
  const explicitSum = la + lc + ga + gc;

  if (explicitSum > 0) {
    const nominalLa = la * 2000;
    const nominalLc = lc * 2000;
    const nominalGa = ga * 5000;
    const nominalGc = gc * 2000;
    const nominalTotal = nominalLa + nominalLc + nominalGa + nominalGc;
    if (nominalTotal === totalAmount || nominalTotal === 0) {
      return {
        local_adult_count: la,
        local_child_count: lc,
        general_adult_count: ga,
        general_child_count: gc,
        local_adult_revenue: nominalLa,
        local_child_revenue: nominalLc,
        general_adult_revenue: nominalGa,
        general_child_revenue: nominalGc,
      };
    }
    const ratio = totalAmount / nominalTotal;
    const revLa = Math.round(nominalLa * ratio);
    const revLc = Math.round(nominalLc * ratio);
    const revGa = Math.round(nominalGa * ratio);
    const revGc = Math.max(0, totalAmount - revLa - revLc - revGa);
    return {
      local_adult_count: la,
      local_child_count: lc,
      general_adult_count: ga,
      general_child_count: gc,
      local_adult_revenue: revLa,
      local_child_revenue: revLc,
      general_adult_revenue: revGa,
      general_child_revenue: revGc,
    };
  }

  return {
    local_adult_count: 0,
    local_child_count: 0,
    general_adult_count: visitorCount,
    general_child_count: 0,
    local_adult_revenue: 0,
    local_child_revenue: 0,
    general_adult_revenue: totalAmount,
    general_child_revenue: 0,
  };
}

export function extractSingleTicketTierCounts(ticket: {
  ticket_category?: string;
  age_group?: string;
  ticket_type_label?: string;
}) {
  const cat = String(ticket.ticket_category || "").toUpperCase();
  const age = String(ticket.age_group || "").toUpperCase();
  const label = String(ticket.ticket_type_label || "").toUpperCase();

  const isLocal = cat === "LOCAL" || (!cat && label.includes("LOCAL"));
  const isChild = age === "ANAK" || (!age && label.includes("ANAK"));

  return {
    local_adult_count: isLocal && !isChild ? 1 : 0,
    local_child_count: isLocal && isChild ? 1 : 0,
    general_adult_count: !isLocal && !isChild ? 1 : 0,
    general_child_count: !isLocal && isChild ? 1 : 0,
  };
}

export function formatMakassarDateOnly(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Normalizes transaction_date returned from Google Sheets (which can arrive as
 * "YYYY-MM-DD", an ISO UTC string like "2026-12-08T16:00:00.000Z", or a Date string)
 * into "YYYY-MM-DD" in Asia/Makassar.
 */
export function normalizeMakassarDateOnly(raw: unknown, fallbackCreatedAt?: unknown): string {
  const candidates = [raw, fallbackCreatedAt];
  for (const cand of candidates) {
    if (cand === null || cand === undefined || cand === "") continue;
    const str = String(cand).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      return formatMakassarDateOnly(parsed);
    }
  }
  return "";
}

export function resolveDateRangeMakassar(
  preset = "today",
  dateFrom = "",
  dateTo = "",
  now = new Date()
): { date_from: string; date_to: string } {
  const todayStr = formatMakassarDateOnly(now);
  const p = preset.toLowerCase();
  const df = dateFrom.trim();
  const dt = dateTo.trim();

  if (df && dt) {
    return { date_from: df, date_to: dt };
  }
  if (p === "week") {
    return {
      date_from: formatMakassarDateOnly(new Date(now.getTime() - 6 * 86400000)),
      date_to: todayStr,
    };
  }
  if (p === "month") {
    return { date_from: `${todayStr.slice(0, 7)}-01`, date_to: todayStr };
  }
  if (p === "year") {
    return { date_from: `${todayStr.slice(0, 4)}-01-01`, date_to: todayStr };
  }
  return { date_from: todayStr, date_to: todayStr };
}

export function resolvePreviousRangeMakassar(range: { date_from: string; date_to: string }) {
  const start = new Date(`${range.date_from}T00:00:00+08:00`);
  const end = new Date(`${range.date_to}T00:00:00+08:00`);
  const spanDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
  return {
    date_from: formatMakassarDateOnly(prevStart),
    date_to: formatMakassarDateOnly(prevEnd),
  };
}

export function buildReportPayloadFromLists(
  rawTxs: RawGasTransaction[],
  rawPayments: RawGasPayment[],
  rawTickets: RawGasTicket[],
  params: { preset?: string; date_from?: string; date_to?: string } = {},
  now = new Date()
): ReportDashboardPayload {
  const range = resolveDateRangeMakassar(params.preset, params.date_from, params.date_to, now);
  const prevRange = resolvePreviousRangeMakassar(range);
  const todayStr = formatMakassarDateOnly(now);

  const normalizedTxs = rawTxs.map((tx) => {
    const tiers = extractTxTierBreakdown(tx);
    return {
      ...tx,
      transaction_date: normalizeMakassarDateOnly(tx.transaction_date, tx.created_at),
      visitor_count: Number(tx.visitor_count || 0),
      unit_price_snapshot: Number(tx.unit_price_snapshot || 0),
      total_amount: Number(tx.total_amount || 0),
      ...tiers,
    };
  });

  const txMap = new Map(normalizedTxs.map((t) => [t.transaction_id, t]));

  const todayPaidTxs = normalizedTxs.filter(
    (t) => t.transaction_date === todayStr && t.payment_status === "LUNAS"
  );
  const waitingPaymentCount = normalizedTxs.filter(
    (t) => t.payment_status === "MENUNGGU_PEMBAYARAN"
  ).length;

  const periodTxs = normalizedTxs.filter(
    (t) => t.transaction_date >= range.date_from && t.transaction_date <= range.date_to
  );
  const periodPaidTxs = periodTxs.filter((t) => t.payment_status === "LUNAS");
  const prevPaidTxs = normalizedTxs.filter(
    (t) =>
      t.transaction_date >= prevRange.date_from &&
      t.transaction_date <= prevRange.date_to &&
      t.payment_status === "LUNAS"
  );

  const seriesMap: Record<
    string,
    { date: string; revenue: number; transactions: number; tickets_sold: number }
  > = {};

  let localAdultCount = 0;
  let localChildCount = 0;
  let generalAdultCount = 0;
  let generalChildCount = 0;
  let localAdultRevenue = 0;
  let localChildRevenue = 0;
  let generalAdultRevenue = 0;
  let generalChildRevenue = 0;

  for (const tx of periodPaidTxs) {
    localAdultCount += tx.local_adult_count;
    localChildCount += tx.local_child_count;
    generalAdultCount += tx.general_adult_count;
    generalChildCount += tx.general_child_count;
    localAdultRevenue += tx.local_adult_revenue;
    localChildRevenue += tx.local_child_revenue;
    generalAdultRevenue += tx.general_adult_revenue;
    generalChildRevenue += tx.general_child_revenue;

    if (!seriesMap[tx.transaction_date]) {
      seriesMap[tx.transaction_date] = {
        date: tx.transaction_date,
        revenue: 0,
        transactions: 0,
        tickets_sold: 0,
      };
    }
    seriesMap[tx.transaction_date].revenue += tx.total_amount;
    seriesMap[tx.transaction_date].transactions += 1;
    seriesMap[tx.transaction_date].tickets_sold += tx.visitor_count;
  }

  const periodRevenue = periodPaidTxs.reduce((sum, x) => sum + x.total_amount, 0);
  const periodTicketsSold = periodPaidTxs.reduce((sum, x) => sum + x.visitor_count, 0);

  const visitorBreakdown: VisitorCategoryBreakdown = {
    local: {
      adult_count: localAdultCount,
      child_count: localChildCount,
      total_count: localAdultCount + localChildCount,
      adult_revenue: localAdultRevenue,
      child_revenue: localChildRevenue,
      total_revenue: localAdultRevenue + localChildRevenue,
    },
    general: {
      adult_count: generalAdultCount,
      child_count: generalChildCount,
      total_count: generalAdultCount + generalChildCount,
      adult_revenue: generalAdultRevenue,
      child_revenue: generalChildRevenue,
      total_revenue: generalAdultRevenue + generalChildRevenue,
    },
    total_visitors: periodTicketsSold,
    total_revenue: periodRevenue,
  };

  const periodPayments = rawPayments
    .filter((p) => {
      const tx = txMap.get(p.transaction_id);
      if (!tx) return false;
      return tx.transaction_date >= range.date_from && tx.transaction_date <= range.date_to;
    })
    .map((p) => {
      const tx = txMap.get(p.transaction_id);
      return {
        payment_id: p.payment_id,
        transaction_code: tx?.transaction_code || p.transaction_code || "-",
        transaction_date: tx?.transaction_date || "-",
        local_adult_count: tx?.local_adult_count ?? 0,
        local_child_count: tx?.local_child_count ?? 0,
        general_adult_count: tx?.general_adult_count ?? 0,
        general_child_count: tx?.general_child_count ?? 0,
        visitor_count: tx?.visitor_count ?? 0,
        payment_method: p.payment_method,
        payment_reference: p.payment_reference || "",
        payment_amount: Number(p.payment_amount || 0),
        amount_received: Number(p.amount_received || 0),
        change_amount: Number(p.change_amount || 0),
        payment_status: p.payment_status,
        paid_at: p.paid_at || null,
      };
    });

  const periodTickets = rawTickets
    .filter((t) => {
      const tx = txMap.get(t.transaction_id);
      if (!tx) return false;
      return tx.transaction_date >= range.date_from && tx.transaction_date <= range.date_to;
    })
    .map((t) => {
      const tx = txMap.get(t.transaction_id);
      const tCounts = extractSingleTicketTierCounts(t);
      return {
        ticket_code: t.ticket_code,
        ticket_type_label: t.ticket_type_label || tx?.ticket_label_snapshot || "-",
        transaction_code: tx?.transaction_code || t.transaction_code || "-",
        transaction_date: tx?.transaction_date || "-",
        ...tCounts,
        payment_status: tx?.payment_status || t.payment_status || "-",
        ticket_status: t.ticket_status,
        used_at: t.used_at || null,
        validated_by: t.validated_by || "-",
      };
    });

  return {
    range,
    comparison: {
      previous_range: prevRange,
      current_revenue: periodRevenue,
      previous_revenue: prevPaidTxs.reduce((sum, x) => sum + x.total_amount, 0),
      current_paid_transactions: periodPaidTxs.length,
      previous_paid_transactions: prevPaidTxs.length,
      current_tickets_sold: periodTicketsSold,
      previous_tickets_sold: prevPaidTxs.reduce((sum, x) => sum + x.visitor_count, 0),
    },
    summary_cards: {
      today_transactions: todayPaidTxs.length,
      today_revenue: todayPaidTxs.reduce((sum, x) => sum + x.total_amount, 0),
      today_visitors: todayPaidTxs.reduce((sum, x) => sum + x.visitor_count, 0),
      period_tickets_sold: periodTicketsSold,
      active_tickets_total: rawTickets.filter((t) => t.ticket_status === "AKTIF").length,
      used_tickets_total: rawTickets.filter((t) => t.ticket_status === "SUDAH_DIGUNAKAN").length,
      waiting_payment_count: waitingPaymentCount,
    },
    period_totals: {
      total_revenue: periodRevenue,
      paid_transactions_count: periodPaidTxs.length,
      all_transactions_count: periodTxs.length,
      cash_revenue: periodPaidTxs
        .filter((t) => t.payment_method === "TUNAI")
        .reduce((sum, x) => sum + x.total_amount, 0),
      qris_revenue: periodPaidTxs
        .filter((t) => t.payment_method === "QRIS")
        .reduce((sum, x) => sum + x.total_amount, 0),
      tickets_sold: periodTicketsSold,
    },
    visitor_breakdown: visitorBreakdown,
    charts: {
      daily_series: Object.values(seriesMap).sort((a, b) => a.date.localeCompare(b.date)),
    },
    report_rows: {
      revenue_rows: periodPaidTxs.map((tx) => ({
        transaction_code: tx.transaction_code,
        transaction_date: tx.transaction_date,
        local_adult_count: tx.local_adult_count,
        local_child_count: tx.local_child_count,
        general_adult_count: tx.general_adult_count,
        general_child_count: tx.general_child_count,
        visitor_count: tx.visitor_count,
        unit_price_snapshot: tx.unit_price_snapshot,
        payment_method: tx.payment_method,
        total_amount: tx.total_amount,
        created_at: tx.created_at,
      })),
      ticket_sales: periodPaidTxs.map((tx) => ({
        transaction_code: tx.transaction_code,
        transaction_date: tx.transaction_date,
        ticket_label: tx.ticket_label_snapshot || "Tiket Masuk Kolam Mandala",
        local_adult_count: tx.local_adult_count,
        local_child_count: tx.local_child_count,
        general_adult_count: tx.general_adult_count,
        general_child_count: tx.general_child_count,
        visitor_count: tx.visitor_count,
        unit_price: tx.unit_price_snapshot,
        total_amount: tx.total_amount,
        payment_method: tx.payment_method,
      })),
      cash_payments: periodPayments.filter((p) => p.payment_method === "TUNAI"),
      qris_payments: periodPayments.filter((p) => p.payment_method === "QRIS"),
      ticket_validations: periodTickets,
      transactions: periodTxs.map((tx) => ({
        transaction_code: tx.transaction_code,
        transaction_date: tx.transaction_date,
        local_adult_count: tx.local_adult_count,
        local_child_count: tx.local_child_count,
        general_adult_count: tx.general_adult_count,
        general_child_count: tx.general_child_count,
        visitor_count: tx.visitor_count,
        total_amount: tx.total_amount,
        payment_method: tx.payment_method,
        payment_status: tx.payment_status,
        transaction_status: tx.transaction_status,
        created_at: tx.created_at,
      })),
    },
  };
}
