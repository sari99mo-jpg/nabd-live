import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminSettingsPatchSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, adminSettingsPatchSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const service = createServiceRoleClient();
    const { data, error } = await service.from("app_settings").update({
      ...parsed.data, logo_url: parsed.data.logo_url || "/icons/icon-192.svg",
    }).eq("id", 1).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ settings: data });
  } catch {
    return NextResponse.json({ error: "تعذر حفظ إعدادات المنصة." }, { status: 500 });
  }
}
