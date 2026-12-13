import crypto from "crypto";
import {
  computeTicketOrder,
  DEFAULT_TICKET_PRICES,
  parseTicketBreakdownJson,
  resolveTicketPricesFromSettings,
} from "./ticket-pricing";
import { buildReportPayloadFromLists } from "./report-builder";
import type {
  AdminRole,
  AdminStatus,
  AgeGroup,
  PaymentMethod,
  PaymentStatus,
  TicketCountsInput,
  TicketStatus,
  TransactionStatus,
  TransactionVisitorCategory,
  VisitorCategory,
} from "./types";

interface AdminRow {
  admin_id: string;
  username: string;
  password_hash: string;
  role: AdminRole;
  status: AdminStatus;
  created_at: string;
  updated_at: string;
}

interface TransactionRow {
  transaction_id: string;
  transaction_code: string;
  transaction_date: string;
  visitor_category: TransactionVisitorCategory;
  local_adult_count: number;
  local_child_count: number;
  general_adult_count: number;
  general_child_count: number;
  ticket_breakdown_json: string;
  ticket_label_snapshot: string;
  visitor_count: number;
  unit_price_snapshot: number;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  transaction_status: TransactionStatus;
  payment_expired_at: string;
  created_at: string;
  updated_at: string;
}

interface PaymentRow {
  payment_id: string;
  transaction_id: string;
  payment_method: PaymentMethod;
  payment_reference: string;
  payment_amount: number;
  amount_received: number;
  change_amount: number;
  payment_status: PaymentStatus;
  paid_at: string;
  created_at: string;
  updated_at: string;
}

interface TicketRow {
  ticket_id: string;
  transaction_id: string;
  ticket_code: string;
  qr_token: string;
  ticket_status: TicketStatus;
  ticket_category: VisitorCategory;
  age_group: AgeGroup;
  ticket_type_label: string;
  unit_price_snapshot: number;
  used_at: string;
  validated_by: string;
  created_at: string;
}

interface LogRow {
  log_id: string;
  admin_id: string;
  activity_type: string;
  activity_description: string;
  reference_id: string;
  created_at: string;
}

interface SettingRow {
  setting_id: string;
  setting_name: string;
  setting_value: string;
  updated_at: string;
}

interface StoreState {
  ADMIN: AdminRow[];
  TRANSAKSI: TransactionRow[];
  PEMBAYARAN: PaymentRow[];
  TIKET: TicketRow[];
  LOG_AKTIVITAS: LogRow[];
  PENGATURAN: SettingRow[];
}

function formatMakassarIso(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}:${map.second}+08:00`;
}

function formatMakassarDate(date = new Date()): string {
  return formatMakassarIso(date).slice(0, 10);
}

function genId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
}

function genTxCode(): string {
  const d = formatMakassarDate().replace(/-/g, "");
  return `KML-${d}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function genTicketCode(): string {
  return `TKT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

function genQrToken(): string {
  return `QR_${crypto.randomBytes(20).toString("hex").toUpperCase()}`;
}

function createInitialState(): StoreState {
  const now = formatMakassarIso();
  const defaultSettings: Array<[string, string]> = [
    ["venue_name", "Kolam Mandala"],
    ["venue_tagline", "Pembelian tiket masuk kolam renang tanpa akun dan tanpa data pribadi."],
    ["ticket_label", "Tiket Masuk Kolam Mandala"],
    ["ticket_price_local_adult", String(DEFAULT_TICKET_PRICES.local_adult)],
    ["ticket_price_local_child", String(DEFAULT_TICKET_PRICES.local_child)],
    ["ticket_price_general_adult", String(DEFAULT_TICKET_PRICES.general_adult)],
    ["ticket_price_general_child", String(DEFAULT_TICKET_PRICES.general_child)],
    ["ticket_price", String(DEFAULT_TICKET_PRICES.general_adult)],
    ["operating_hours", ""],
    ["logo_url", "/brand/kolam-mandala-logo.png"],
    ["pool_photo_url", "/images/kolam-mandala-pool.jpg"],
    ["hero_video_url", "/videos/hero-vidio.mp4"],
    ["qris_image_url", ""],
    ["qris_merchant_name", ""],
    ["contact_info", ""],
    ["payment_expiry_minutes_cash", "60"],
    ["payment_expiry_minutes_qris", "15"],
  ];
  return {
    ADMIN: [],
    TRANSAKSI: [],
    PEMBAYARAN: [],
    TIKET: [],
    LOG_AKTIVITAS: [],
    PENGATURAN: defaultSettings.map(([k, v]) => ({
      setting_id: genId("SET"),
      setting_name: k,
      setting_value: v,
      updated_at: now,
    })),
  };
}

const globalForStore = globalThis as unknown as { __kmStore?: StoreState };
function getStore(): StoreState {
  if (!globalForStore.__kmStore) {
    globalForStore.__kmStore = createInitialState();
  }
  return globalForStore.__kmStore;
}

export function resetInMemoryStore(): void {
  globalForStore.__kmStore = createInitialState();
}

function logAct(adminId: string, type: string, desc: string, refId: string) {
  getStore().LOG_AKTIVITAS.push({
    log_id: genId("LOG"),
    admin_id: adminId,
    activity_type: type,
    activity_description: desc,
    reference_id: refId,
    created_at: formatMakassarIso(),
  });
}

function sweepExpiredInternal(nowMs = Date.now()): number {
  const s = getStore();
  const nowIso = formatMakassarIso(new Date(nowMs));
  const expiredIds = new Set<string>();
  for (const tx of s.TRANSAKSI) {
    if (tx.payment_status === "MENUNGGU_PEMBAYARAN" && tx.payment_expired_at) {
      if (nowMs > new Date(tx.payment_expired_at).getTime()) {
        tx.payment_status = "KEDALUWARSA";
        tx.transaction_status = "KEDALUWARSA";
        tx.updated_at = nowIso;
        expiredIds.add(tx.transaction_id);
        logAct("SYSTEM", "PAYMENT_EXPIRED", `Transaksi kedaluwarsa: ${tx.transaction_code}`, tx.transaction_id);
      }
    }
  }
  if (expiredIds.size === 0) return 0;

  for (const p of s.PEMBAYARAN) {
    if (expiredIds.has(p.transaction_id) && p.payment_status === "MENUNGGU_PEMBAYARAN") {
      p.payment_status = "KEDALUWARSA";
      p.updated_at = nowIso;
    }
  }
  for (const t of s.TIKET) {
    if (expiredIds.has(t.transaction_id) && t.ticket_status === "MENUNGGU_PEMBAYARAN") {
      t.ticket_status = "KEDALUWARSA";
    }
  }
  return expiredIds.size;
}

function buildTxView(tx: TransactionRow, includeQrSecrets = false) {
  const s = getStore();
  const isPaid = tx.payment_status === "LUNAS";
  const payment = s.PEMBAYARAN.find((p) => p.transaction_id === tx.transaction_id) || null;
  const tickets = s.TIKET.filter((t) => t.transaction_id === tx.transaction_id).map((t) => ({
    ticket_id: t.ticket_id,
    ticket_code: t.ticket_code,
    qr_token: isPaid || includeQrSecrets ? t.qr_token : null,
    ticket_status: t.ticket_status,
    ticket_category: t.ticket_category,
    age_group: t.age_group,
    ticket_type_label: t.ticket_type_label,
    unit_price_snapshot: t.unit_price_snapshot,
    used_at: t.used_at || null,
  }));
  return {
    ...tx,
    ticket_items: parseTicketBreakdownJson(tx.ticket_breakdown_json),
    payment: payment ? { ...payment, paid_at: payment.paid_at || null } : null,
    tickets,
  };
}

function checkCloseTx(txId: string) {
  const s = getStore();
  const tickets = s.TIKET.filter((t) => t.transaction_id === txId);
  if (tickets.length > 0 && tickets.every((t) => t.ticket_status === "SUDAH_DIGUNAKAN")) {
    const tx = s.TRANSAKSI.find((t) => t.transaction_id === txId);
    if (tx) {
      tx.transaction_status = "SELESAI";
      tx.updated_at = formatMakassarIso();
    }
  }
}

export async function dispatchInMemoryGas(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<unknown> {
  const s = getStore();
  const now = formatMakassarIso();

  switch (action) {
    case "setup.status":
      return { ready: true, missingSheets: [], hasAdmin: s.ADMIN.length > 0 };

    case "auth.getAdminForLogin": {
      const uname = String(payload.username || "").trim().toLowerCase();
      return s.ADMIN.find((a) => a.username.toLowerCase() === uname) || null;
    }

    case "auth.bootstrapSuperAdmin": {
      if (s.ADMIN.length > 0) throw new Error("Bootstrap ditolak: akun admin sudah ada.");
      const rec: AdminRow = {
        admin_id: genId("ADM"),
        username: String(payload.username).toLowerCase(),
        password_hash: String(payload.password_hash),
        role: "SUPER_ADMIN",
        status: "AKTIF",
        created_at: now,
        updated_at: now,
      };
      s.ADMIN.push(rec);
      logAct(rec.admin_id, "ADMIN_BOOTSTRAP", `Bootstrap admin ${rec.username}`, rec.admin_id);
      return { admin_id: rec.admin_id, username: rec.username, role: rec.role, status: rec.status };
    }

    case "admin.list":
      return s.ADMIN.map(({ password_hash: _pw, ...rest }) => rest);

    case "admin.create": {
      const uname = String(payload.username || "").trim().toLowerCase();
      if (s.ADMIN.some((a) => a.username.toLowerCase() === uname)) {
        throw new Error(`Username '${uname}' sudah digunakan.`);
      }
      const rec: AdminRow = {
        admin_id: genId("ADM"),
        username: uname,
        password_hash: String(payload.password_hash),
        role: payload.role as AdminRole,
        status: "AKTIF",
        created_at: now,
        updated_at: now,
      };
      s.ADMIN.push(rec);
      logAct(String(payload.actor_id || "SYSTEM"), "ADMIN_CREATE", `Create admin ${uname}`, rec.admin_id);
      const { password_hash: _pw, ...safe } = rec;
      return safe;
    }

    case "admin.update": {
      const target = s.ADMIN.find((a) => a.admin_id === payload.admin_id);
      if (!target) throw new Error("Admin tidak ditemukan.");
      if (payload.role) target.role = payload.role as AdminRole;
      if (payload.status) target.status = payload.status as AdminStatus;
      if (payload.password_hash) target.password_hash = String(payload.password_hash);
      target.updated_at = now;
      logAct(String(payload.actor_id || "SYSTEM"), "ADMIN_UPDATE", `Update admin ${target.username}`, target.admin_id);
      const { password_hash: _pw, ...safe } = target;
      return safe;
    }

    case "settings.get":
      return s.PENGATURAN;

    case "settings.update": {
      const updates = (payload.settings as Array<{ setting_name: string; setting_value: string }>) || [];
      for (const u of updates) {
        const found = s.PENGATURAN.find((r) => r.setting_name === u.setting_name);
        if (found) {
          found.setting_value = u.setting_value;
          found.updated_at = now;
        } else {
          s.PENGATURAN.push({
            setting_id: genId("SET"),
            setting_name: u.setting_name,
            setting_value: u.setting_value,
            updated_at: now,
          });
        }
      }
      logAct(String(payload.actor_id || "SYSTEM"), "SETTINGS_UPDATE", "Update settings", "PENGATURAN");
      return s.PENGATURAN;
    }

    case "logs.list":
      return [...s.LOG_AKTIVITAS].reverse().slice(0, Number(payload.limit || 200));

    case "transactions.sweepExpired":
      return { expired: sweepExpiredInternal(Number(payload.now_ms || Date.now())) };

    case "transactions.create": {
      sweepExpiredInternal();
      const method = payload.payment_method as PaymentMethod;
      if (method !== "TUNAI" && method !== "QRIS") {
        throw new Error("Metode pembayaran harus TUNAI atau QRIS.");
      }

      const settingsMap: Record<string, string> = {};
      for (const row of s.PENGATURAN) {
        settingsMap[row.setting_name] = row.setting_value;
      }
      const prices = resolveTicketPricesFromSettings(settingsMap);
      const order = computeTicketOrder(
        payload as Partial<TicketCountsInput> & { visitor_count?: number },
        prices
      );

      const expiryMins = Number(
        settingsMap[
          method === "QRIS" ? "payment_expiry_minutes_qris" : "payment_expiry_minutes_cash"
        ] || (method === "QRIS" ? "15" : "60")
      );

      const txId = genId("TX");
      const txCode = genTxCode();
      const expIso = formatMakassarIso(new Date(Date.now() + expiryMins * 60000));

      const tickets: TicketRow[] = [];
      for (const item of order.items) {
        for (let i = 0; i < item.quantity; i++) {
          tickets.push({
            ticket_id: genId("TIK"),
            transaction_id: txId,
            ticket_code: genTicketCode(),
            qr_token: genQrToken(),
            ticket_status: "SUDAH_DIGUNAKAN",
            ticket_category: item.category,
            age_group: item.age_group,
            ticket_type_label: item.label,
            unit_price_snapshot: item.unit_price,
            used_at: now,
            validated_by: "AUTO_VALIDASI",
            created_at: now,
          });
        }
      }

      const tx: TransactionRow = {
        transaction_id: txId,
        transaction_code: txCode,
        transaction_date: formatMakassarDate(),
        visitor_category: order.visitor_category,
        local_adult_count: order.counts.local_adult_count,
        local_child_count: order.counts.local_child_count,
        general_adult_count: order.counts.general_adult_count,
        general_child_count: order.counts.general_child_count,
        ticket_breakdown_json: order.ticket_breakdown_json,
        ticket_label_snapshot: order.ticket_label_snapshot,
        visitor_count: order.visitor_count,
        unit_price_snapshot: order.unit_price_snapshot,
        total_amount: order.total_amount,
        payment_method: method,
        payment_status: "LUNAS",
        transaction_status: "SELESAI",
        payment_expired_at: expIso,
        created_at: now,
        updated_at: now,
      };
      s.TRANSAKSI.push(tx);
      s.PEMBAYARAN.push({
        payment_id: genId("PAY"),
        transaction_id: txId,
        payment_method: method,
        payment_reference: method === "QRIS" ? txCode : `CASH-${txCode}`,
        payment_amount: order.total_amount,
        amount_received: order.total_amount,
        change_amount: 0,
        payment_status: "LUNAS",
        paid_at: now,
        created_at: now,
        updated_at: now,
      });
      s.TIKET.push(...tickets);
      logAct(
        "VISITOR",
        "TRANSACTION_CREATE",
        `Tagihan & tiket ${txCode} (${order.ticket_label_snapshot})`,
        txId
      );
      return buildTxView(tx, true);
    }

    case "transactions.getByCode": {
      sweepExpiredInternal();
      const code = String(payload.transaction_code || "").trim().toUpperCase();
      const tx = s.TRANSAKSI.find((t) => t.transaction_code.toUpperCase() === code);
      return tx ? buildTxView(tx, Boolean(payload.include_qr_secrets)) : null;
    }

    case "transactions.list": {
      const search = String(payload.search || "").trim().toUpperCase();
      const status = String(payload.payment_status || "").trim();
      const method = String(payload.payment_method || "").trim();
      const df = String(payload.date_from || "").trim();
      const dt = String(payload.date_to || "").trim();
      return [...s.TRANSAKSI]
        .filter((t) => {
          if (search && !t.transaction_code.toUpperCase().includes(search)) return false;
          if (status && t.payment_status !== status) return false;
          if (method && t.payment_method !== method) return false;
          if (df && t.transaction_date < df) return false;
          if (dt && t.transaction_date > dt) return false;
          return true;
        })
        .reverse();
    }

    case "transactions.cancel": {
      const tx = s.TRANSAKSI.find((t) => t.transaction_id === payload.transaction_id);
      if (!tx) throw new Error("Transaksi tidak ditemukan.");
      if (tx.payment_status !== "MENUNGGU_PEMBAYARAN") {
        throw new Error("Hanya transaksi menunggu pembayaran yang dapat dibatalkan.");
      }
      tx.payment_status = "DIBATALKAN";
      tx.transaction_status = "DIBATALKAN";
      tx.updated_at = now;
      s.PEMBAYARAN.filter((p) => p.transaction_id === tx.transaction_id).forEach((p) => {
        p.payment_status = "DIBATALKAN";
        p.updated_at = now;
      });
      s.TIKET.filter((t) => t.transaction_id === tx.transaction_id).forEach((t) => {
        t.ticket_status = "DIBATALKAN";
      });
      return { transaction_id: tx.transaction_id, payment_status: "DIBATALKAN" };
    }

    case "payments.confirm": {
      sweepExpiredInternal();
      const code = String(payload.transaction_code || "").trim().toUpperCase();
      const tx = s.TRANSAKSI.find((t) => t.transaction_code.toUpperCase() === code);
      if (!tx) throw new Error("Transaksi tidak ditemukan.");
      if (tx.payment_status !== "MENUNGGU_PEMBAYARAN") throw new Error(`Status transaksi saat ini: ${tx.payment_status}`);
      const p = s.PEMBAYARAN.find((pay) => pay.transaction_id === tx.transaction_id)!;

      if (tx.payment_method === "TUNAI") {
        const received = Number(payload.amount_received ?? -1);
        if (received < tx.total_amount) throw new Error("Nominal uang diterima kurang dari total pembayaran.");
        p.amount_received = received;
        p.change_amount = received - tx.total_amount;
        p.payment_reference = `CASH-${tx.transaction_code}`;
      } else {
        p.amount_received = tx.total_amount;
        p.change_amount = 0;
        p.payment_reference = String(payload.payment_reference || `QRIS-VERIFIED-${tx.transaction_code}`);
      }

      tx.payment_status = "LUNAS";
      tx.transaction_status = "BERJALAN";
      tx.updated_at = now;
      p.payment_status = "LUNAS";
      p.paid_at = now;
      p.updated_at = now;
      s.TIKET.filter((t) => t.transaction_id === tx.transaction_id).forEach((t) => {
        t.ticket_status = "AKTIF";
      });
      logAct(String(payload.actor_id || "SYSTEM"), "PAYMENT_CONFIRMED", `Confirmed ${tx.transaction_code}`, tx.transaction_id);
      return buildTxView(tx, false);
    }

    case "payments.attachReference": {
      const pay = s.PEMBAYARAN.find((p) => p.transaction_id === payload.transaction_id);
      if (!pay) throw new Error("Pembayaran tidak ditemukan.");
      pay.payment_reference = String(payload.payment_reference || "");
      pay.updated_at = now;
      return pay;
    }

    case "payments.webhook": {
      const code = String(payload.transaction_code || "").trim().toUpperCase();
      const target = payload.payment_status as PaymentStatus;
      const tx = s.TRANSAKSI.find((t) => t.transaction_code.toUpperCase() === code);
      if (!tx) throw new Error("Transaksi tidak ditemukan.");
      if (tx.payment_status !== "MENUNGGU_PEMBAYARAN") {
        logAct("WEBHOOK", "WEBHOOK_IDEMPOTENT", `Duplicate ignored ${code}`, tx.transaction_id);
        return { idempotent: true, transaction_code: tx.transaction_code, payment_status: tx.payment_status };
      }
      const p = s.PEMBAYARAN.find((pay) => pay.transaction_id === tx.transaction_id)!;
      if (target === "LUNAS") {
        tx.payment_status = "LUNAS";
        tx.transaction_status = "BERJALAN";
        tx.updated_at = now;
        p.payment_status = "LUNAS";
        p.payment_reference = String(payload.payment_reference || tx.transaction_code);
        p.amount_received = tx.total_amount;
        p.change_amount = 0;
        p.paid_at = now;
        p.updated_at = now;
        s.TIKET.filter((t) => t.transaction_id === tx.transaction_id).forEach((t) => {
          t.ticket_status = "AKTIF";
        });
      } else {
        tx.payment_status = target;
        tx.transaction_status = target as TransactionStatus;
        tx.updated_at = now;
        p.payment_status = target;
        p.updated_at = now;
        s.TIKET.filter((t) => t.transaction_id === tx.transaction_id).forEach((t) => {
          t.ticket_status = target === "KEDALUWARSA" ? "KEDALUWARSA" : "DIBATALKAN";
        });
      }
      logAct("WEBHOOK", `PAYMENT_${target}`, `Webhook ${code} -> ${target}`, tx.transaction_id);
      return { idempotent: false, transaction_code: tx.transaction_code, payment_status: target };
    }

    case "payments.list":
      return [...s.PEMBAYARAN].reverse().map((p) => {
        const tx = s.TRANSAKSI.find((t) => t.transaction_id === p.transaction_id);
        return { ...p, transaction_code: tx?.transaction_code || "-", transaction_date: tx?.transaction_date || "-" };
      });

    case "tickets.check": {
      sweepExpiredInternal();
      const val = String(payload.code_or_token || "").trim().toUpperCase();
      const ticket = s.TIKET.find((t) => t.qr_token.toUpperCase() === val || t.ticket_code.toUpperCase() === val);
      if (!ticket) return { scan_status: "TIDAK_VALID", message: "Tiket tidak ditemukan.", can_redeem: false, ticket: null, transaction: null };
      const tx = s.TRANSAKSI.find((t) => t.transaction_id === ticket.transaction_id)!;
      let scan_status = "TIDAK_VALID";
      let message = "Status tiket tidak valid.";
      let can_redeem = false;
      if (ticket.ticket_status === "SUDAH_DIGUNAKAN") {
        scan_status = "SUDAH_DIGUNAKAN";
        message = `Tiket sudah tervalidasi pada ${ticket.used_at || "-"}.`;
      } else if (tx.payment_status === "MENUNGGU_PEMBAYARAN") {
        scan_status = "BELUM_LUNAS";
        message = "Pembayaran belum dikonfirmasi lunas.";
      } else if (ticket.ticket_status === "DIBATALKAN" || tx.payment_status === "DIBATALKAN") {
        scan_status = "DIBATALKAN";
        message = "Tiket dibatalkan.";
      } else if (ticket.ticket_status === "AKTIF" && tx.payment_status === "LUNAS") {
        scan_status = "VALID";
        message = "Tiket valid dan dapat digunakan.";
        can_redeem = true;
      }
      return {
        scan_status,
        message,
        can_redeem,
        ticket: {
          ticket_id: ticket.ticket_id,
          ticket_code: ticket.ticket_code,
          ticket_status: ticket.ticket_status,
          ticket_category: ticket.ticket_category,
          age_group: ticket.age_group,
          ticket_type_label: ticket.ticket_type_label,
          unit_price_snapshot: ticket.unit_price_snapshot,
          used_at: ticket.used_at || null,
        },
        transaction: {
          transaction_id: tx.transaction_id,
          transaction_code: tx.transaction_code,
          payment_status: tx.payment_status,
          visitor_category: tx.visitor_category,
          ticket_label_snapshot: tx.ticket_label_snapshot,
        },
      };
    }

    case "tickets.redeem": {
      sweepExpiredInternal();
      const val = String(payload.code_or_token || "").trim().toUpperCase();
      const ticket = s.TIKET.find((t) => t.qr_token.toUpperCase() === val || t.ticket_code.toUpperCase() === val);
      if (!ticket) return { success: false, scan_status: "TIDAK_VALID", message: "Tiket tidak ditemukan." };
      const tx = s.TRANSAKSI.find((t) => t.transaction_id === ticket.transaction_id)!;
      if (ticket.ticket_status === "SUDAH_DIGUNAKAN") {
        return { success: false, scan_status: "SUDAH_DIGUNAKAN", message: "Tiket sudah pernah digunakan." };
      }
      if (tx.payment_status === "MENUNGGU_PEMBAYARAN") {
        return { success: false, scan_status: "BELUM_LUNAS", message: "Pembayaran belum lunas." };
      }
      if (ticket.ticket_status !== "AKTIF" || tx.payment_status !== "LUNAS") {
        return {
          success: false,
          scan_status: ticket.ticket_status === "DIBATALKAN" ? "DIBATALKAN" : "TIDAK_VALID",
          message: "Tiket tidak berlaku.",
        };
      }
      ticket.ticket_status = "SUDAH_DIGUNAKAN";
      ticket.used_at = now;
      ticket.validated_by = String(payload.actor_id || "SYSTEM");
      logAct(ticket.validated_by, "TICKET_REDEEM", `Redeem ${ticket.ticket_code}`, ticket.ticket_id);
      checkCloseTx(tx.transaction_id);
      return {
        success: true,
        scan_status: "VALID",
        message: "Tiket berhasil divalidasi.",
        ticket,
        transaction_code: tx.transaction_code,
      };
    }

    case "tickets.list":
      return [...s.TIKET].reverse().map((t) => {
        const tx = s.TRANSAKSI.find((x) => x.transaction_id === t.transaction_id);
        return { ...t, transaction_code: tx?.transaction_code || "-", payment_status: tx?.payment_status || "-" };
      });

    case "reports.dashboard": {
      return buildReportPayloadFromLists(
        s.TRANSAKSI,
        s.PEMBAYARAN,
        s.TIKET,
        {
          preset: String(payload.preset || "today"),
          date_from: String(payload.date_from || ""),
          date_to: String(payload.date_to || ""),
        }
      );
    }

    default:
      throw new Error(`Action tidak dikenal: ${action}`);
  }
}
