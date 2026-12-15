export type PaymentMethod = "TUNAI" | "QRIS";
export type PaymentStatus =
  | "MENUNGGU_PEMBAYARAN"
  | "LUNAS"
  | "KEDALUWARSA"
  | "GAGAL"
  | "DIBATALKAN";
export type TransactionStatus =
  | "MENUNGGU_PEMBAYARAN"
  | "BERJALAN"
  | "SELESAI"
  | "KEDALUWARSA"
  | "GAGAL"
  | "DIBATALKAN";
export type TicketStatus =
  | "MENUNGGU_PEMBAYARAN"
  | "AKTIF"
  | "SUDAH_DIGUNAKAN"
  | "DIBATALKAN"
  | "KEDALUWARSA";
export type AdminRole = "SUPER_ADMIN" | "KASIR" | "PETUGAS_PINTU";
export type AdminStatus = "AKTIF" | "NONAKTIF";

export type VisitorCategory = "LOCAL" | "UMUM";
export type TransactionVisitorCategory = VisitorCategory | "CAMPURAN";
export type AgeGroup = "DEWASA" | "ANAK";
export type TicketTierKey =
  | "local_adult"
  | "local_child"
  | "general_adult"
  | "general_child";

export interface TicketPrices {
  local_adult: number;
  local_child: number;
  general_adult: number;
  general_child: number;
}

export interface TicketCountsInput {
  local_adult_count: number;
  local_child_count: number;
  general_adult_count: number;
  general_child_count: number;
}

export interface TicketBreakdownItem {
  tier_key: TicketTierKey;
  category: VisitorCategory;
  age_group: AgeGroup;
  label: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface PaymentRecord {
  payment_id: string;
  transaction_id?: string;
  transaction_code?: string;
  transaction_date?: string;
  payment_method: PaymentMethod;
  payment_reference: string;
  payment_amount: number;
  amount_received: number;
  change_amount: number;
  payment_status: PaymentStatus;
  paid_at: string | null;
  created_at?: string;
}

export interface TicketRecord {
  ticket_id: string;
  transaction_id?: string;
  transaction_code?: string;
  payment_status?: string;
  ticket_code: string;
  qr_token: string | null;
  ticket_status: TicketStatus;
  ticket_category?: VisitorCategory | string;
  age_group?: AgeGroup | string;
  ticket_type_label?: string;
  unit_price_snapshot?: number;
  used_at: string | null;
  validated_by?: string | null;
  created_at?: string;
}

export interface TransactionView {
  transaction_id: string;
  transaction_code: string;
  transaction_date: string;
  visitor_category?: TransactionVisitorCategory;
  local_adult_count?: number;
  local_child_count?: number;
  general_adult_count?: number;
  general_child_count?: number;
  ticket_items?: TicketBreakdownItem[];
  ticket_breakdown_json?: string;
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
  payment: PaymentRecord | null;
  tickets: TicketRecord[];
  qris_payment_session?: {
    mode: "test_mode" | "midtrans_sandbox" | "midtrans_production";
    is_test_mode: boolean;
    label: string;
    snap_token?: string;
    redirect_url?: string;
  };
}

export interface AdminUser {
  admin_id: string;
  username: string;
  role: AdminRole;
  status: AdminStatus;
  created_at?: string;
  updated_at?: string;
}

export interface SettingItem {
  setting_id: string;
  setting_name: string;
  setting_value: string;
  updated_at: string;
}
