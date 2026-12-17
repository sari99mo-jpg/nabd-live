import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminRoomPatchSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(request, adminRoomPatchSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const service = createServiceRoleClient();
    const { data, error } = await service.from("rooms").update({ status: "terminated", ended_at: new Date().toISOString() }).eq("id", parsed.data.room_id).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ room: data });
  } catch {
    return NextResponse.json({ error: "تعذر إيقاف الغرفة." }, { status: 500 });
  }
}
