import { z } from "zod";

const ticketCountField = z
  .number({ message: "Jumlah tiket harus berupa angka" })
  .int("Jumlah tiket harus bilangan bulat")
  .min(0, "Jumlah tiket tidak boleh negatif")
  .max(100, "Maksimal 100 pengunjung per transaksi");

export const createTransactionSchema = z
  .object({
    local_adult_count: ticketCountField.optional().default(0),
    local_child_count: ticketCountField.optional().default(0),
    general_adult_count: ticketCountField.optional().default(0),
    general_child_count: ticketCountField.optional().default(0),
    visitor_count: z
      .number()
      .int("Jumlah pengunjung harus bilangan bulat")
      .min(1, "Minimal 1 pengunjung")
      .max(100, "Maksimal 100 pengunjung per transaksi")
      .optional(),
    payment_method: z.enum(["TUNAI", "QRIS"], {
      message: "Metode pembayaran harus TUNAI atau QRIS",
    }),
  })
  .superRefine((val, ctx) => {
    const tierTotal =
      val.local_adult_count +
      val.local_child_count +
      val.general_adult_count +
      val.general_child_count;
    const total = tierTotal > 0 ? tierTotal : (val.visitor_count ?? 0);
    if (total < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Pilih minimal 1 tiket pengunjung",
        path: ["local_adult_count"],
      });
    }
    if (total > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Maksimal 100 pengunjung per transaksi",
        path: ["local_adult_count"],
      });
    }
  });

export const adminLoginSchema = z.object({
  username: z.string().trim().min(3, "Username minimal 3 karakter").max(50),
  password: z.string().min(6, "Password minimal 6 karakter").max(128),
});

export const bootstrapAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username hanya boleh huruf, angka, titik, garis bawah, atau tanda hubung"),
  password: z.string().min(8, "Password minimal 8 karakter").max(128),
});

export const createAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(8, "Password minimal 8 karakter").max(128),
  role: z.enum(["SUPER_ADMIN", "KASIR", "PETUGAS_PINTU"]),
});

export const updateAdminSchema = z.object({
  admin_id: z.string().trim().min(1),
  role: z.enum(["SUPER_ADMIN", "KASIR", "PETUGAS_PINTU"]).optional(),
  status: z.enum(["AKTIF", "NONAKTIF"]).optional(),
  password: z.string().min(8).max(128).optional(),
});

export const confirmPaymentSchema = z.object({
  transaction_code: z.string().trim().min(1),
  amount_received: z.number().min(0).optional(),
  payment_reference: z.string().trim().max(120).optional(),
});

export const ticketActionSchema = z.object({
  code_or_token: z.string().trim().min(3, "Kode tiket atau token QR wajib diisi"),
});

export const updateSettingsSchema = z.object({
  settings: z
    .array(
      z.object({
        setting_name: z.string().trim().min(1).max(80),
        setting_value: z
          .union([z.string(), z.number().finite()])
          .transform((val) => String(val))
          .pipe(z.string().max(45000)),
      })
    )
    .min(1),
});
