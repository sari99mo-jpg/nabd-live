import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminGiftPatchSchema, adminGiftPostSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, adminGiftPostSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const service = createServiceRoleClient();
    const { data, error } = await service.from("gifts").insert({ ...parsed.data, is_active: true }).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ gift: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذر إضافة الهدية." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, adminGiftPatchSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const { id, ...payload } = parsed.data;
    const service = createServiceRoleClient();
    const { data, error } = await service.from("gifts").update(payload).eq("id", id).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ gift: data });
  } catch {
    return NextResponse.json({ error: "تعذر تحديث الهدية." }, { status: 500 });
  }
}
