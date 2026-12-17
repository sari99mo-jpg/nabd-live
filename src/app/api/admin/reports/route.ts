import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminReportPatchSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, adminReportPatchSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const service = createServiceRoleClient();
    const { data, error } = await service.from("reports").update({ status: parsed.data.status, reviewed_by: auth.admin.id }).eq("id", parsed.data.report_id).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ report: data });
  } catch {
    return NextResponse.json({ error: "تعذر تحديث حالة البلاغ." }, { status: 500 });
  }
}
