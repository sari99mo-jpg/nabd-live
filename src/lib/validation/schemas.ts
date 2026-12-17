import { NextResponse } from "next/server";
import { z } from "zod";

export async function parseJsonBody<T>(
  request: Request, schema: z.ZodType<T>
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const raw: unknown = await request.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, response: NextResponse.json({ error: parsed.error.issues[0]?.message || "البيانات المدخلة غير صالحة." }, { status: 400 }) };
    }
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, response: NextResponse.json({ error: "صيغة الطلب JSON غير صالحة." }, { status: 400 }) };
  }
}

export const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2, "الاسم الظاهر حرفان على الأقل.").max(40, "الاسم الظاهر بحد أقصى 40 حرفاً."),
  bio: z.string().trim().max(240, "النبذة بحد أقصى 240 حرفاً.").optional().default(""),
  avatar_url: z.string().trim().refine((v) => v === "" || /^https?:\/\/.+/.test(v) || v.startsWith("/"), "رابط الصورة غير صالح.").nullable().optional(),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, "اسم المستخدم: أحرف إنجليزية صغيرة أو أرقام أو (_) بين 3 و24.").nullable().optional(),
});

export const createRoomSchema = z.object({
  title: z.string().trim().min(3, "عنوان البث 3 أحرف على الأقل.").max(80, "عنوان البث بحد أقصى 80 حرفاً."),
  room_type: z.enum(["video", "audio", "pk"]).default("video"),
  mic_count: z.union([z.literal(8), z.literal(12)]).optional().default(8),
  cover_url: z.string().trim().nullable().optional(),
});

export const patchRoomSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("end") }),
  z.object({ action: z.literal("sync_viewers"), viewer_count: z.number().int().min(0).max(100000) }),
]);

export const micActionSchema = z.object({
  action: z.enum(["request", "cancel_request", "approve", "reject", "claim_slot", "leave", "kick", "toggle_mute", "toggle_lock"]),
  slot_index: z.number().int().min(0).max(11).optional(),
  target_user_id: z.string().uuid("معرف المستخدم غير صالح.").optional(),
});

export const pkActionSchema = z.object({
  action: z.enum(["join_opponent", "restart_round", "leave_opponent"]),
  duration_minutes: z.number().int().min(1).max(15).optional().default(5),
});

export const followSchema = z.object({ target_user_id: z.string().uuid("معرف المذيع غير صالح.") });
export const livekitTokenSchema = z.object({ room_id: z.string().uuid("معرف الغرفة غير صالح.") });
export const createMessageSchema = z.object({
  content: z.string().trim().min(1, "الرسالة فارغة.").max(250, "الرسالة بحد أقصى 250 حرفاً."),
  message_type: z.enum(["chat", "join"]).optional().default("chat"),
});

export const sendGiftSchema = z.object({
  room_id: z.string().uuid(), receiver_id: z.string().uuid(), gift_id: z.string().uuid(), quantity: z.number().int().min(1).max(100).default(1),
});

export const walletTopupSchema = z.object({ coins: z.union([z.literal(500), z.literal(2000), z.literal(5000), z.literal(15000)]) });
export const walletWithdrawSchema = z.object({
  diamonds: z.number().int().min(1, "كمية الألماس غير صالحة."),
  mode: z.enum(["convert_to_coins", "cash_withdrawal"]),
  payout_details: z.string().trim().max(250).optional().default(""),
}).refine((v) => v.mode !== "cash_withdrawal" || v.payout_details.length >= 5, { message: "أدخل تفاصيل الاستلام (5 أحرف على الأقل)." });

export const createReportSchema = z.object({
  reported_user_id: z.string().uuid().nullable().optional(),
  room_id: z.string().uuid().nullable().optional(),
  reason: z.string().trim().min(3, "اكتب سبب البلاغ.").max(120),
  details: z.string().trim().max(500).optional().default(""),
});

export const adminUserPatchSchema = z.discriminatedUnion("action", [
  z.object({ user_id: z.string().uuid(), action: z.literal("toggle_verify"), is_verified: z.boolean() }),
  z.object({ user_id: z.string().uuid(), action: z.literal("ban"), ban_hours: z.number().min(0).max(87600).default(0), ban_reason: z.string().trim().min(3).max(200) }),
  z.object({ user_id: z.string().uuid(), action: z.literal("unban") }),
  z.object({ user_id: z.string().uuid(), action: z.literal("set_agency"), agency_id: z.string().uuid().nullable() }),
  z.object({ user_id: z.string().uuid(), action: z.literal("adjust_balance"), coins_delta: z.number().int().min(-10000000).max(10000000), diamonds_delta: z.number().int().min(-10000000).max(10000000), reason: z.string().trim().min(3).max(200) }),
]);

export const adminAgencyPostSchema = z.object({ name: z.string().trim().min(2).max(60), code: z.string().trim().min(2).max(20).transform((v) => v.toUpperCase()), commission_rate: z.number().min(0).max(80) });
export const adminAgencyPatchSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(60).optional(), commission_rate: z.number().min(0).max(80).optional(), is_active: z.boolean().optional() });
export const adminRoomPatchSchema = z.object({ room_id: z.string().uuid() });
export const adminReportPatchSchema = z.object({ report_id: z.string().uuid(), status: z.enum(["open", "reviewing", "resolved", "dismissed"]) });
export const adminGiftPostSchema = z.object({ name: z.string().trim().min(2).max(50), icon_url: z.string().trim().min(1).max(300), animation_type: z.enum(["pulse", "burst", "luxury", "rocket"]).default("pulse"), coins_price: z.number().int().min(1).max(1000000), diamonds_value: z.number().int().min(0).max(1000000) });
export const adminGiftPatchSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(50).optional(), icon_url: z.string().trim().min(1).max(300).optional(), animation_type: z.enum(["pulse", "burst", "luxury", "rocket"]).optional(), coins_price: z.number().int().min(1).max(1000000).optional(), diamonds_value: z.number().int().min(0).max(1000000).optional(), is_active: z.boolean().optional() });
export const adminSettingsPatchSchema = z.object({ app_name: z.string().trim().min(2).max(60), logo_url: z.string().trim().max(300).optional().default("/icons/icon-192.svg"), commission_rate: z.number().min(0).max(100), min_withdrawal_diamonds: z.number().int().min(1).max(1000000), maintenance_mode: z.boolean() });
