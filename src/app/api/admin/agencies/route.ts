import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { adminAgencyPatchSchema, adminAgencyPostSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const rl = checkRateLimit(`admin_ag:${getClientIdentifier(request, auth.admin.id)}`, 20, 60 * 1000);
  if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

  const parsed = await parseJsonBody(request, adminAgencyPostSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const service = createServiceRoleClient();
    const { data, error } = await service.from("agencies").insert({ ...parsed.data, is_active: true }).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ agency: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذر إنشاء الوكالة." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, adminAgencyPatchSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const { id, ...payload } = parsed.data;
    const service = createServiceRoleClient();
    const { data, error } = await service.from("agencies").update(payload).eq("id", id).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ agency: data });
  } catch {
    return NextResponse.json({ error: "تعذر تحديث بيانات الوكالة." }, { status: 500 });
  }
}
