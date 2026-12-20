"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../lib/supabase/server";
import { logActivity } from "../../lib/activity-log";

const ROLE_PATHS = {
  administrator: "/dashboard/administrator",
  accountant: "/dashboard/accountant",
  clerk: "/dashboard/clerk",
};

export async function submitStaffCommandReport(formData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    !profile.is_active ||
    !Object.prototype.hasOwnProperty.call(ROLE_PATHS, profile.role)
  ) {
    redirect("/dashboard");
  }

  const commandId = String(formData.get("command_id") || "").trim();
  const reportText = String(formData.get("report_text") || "").trim();
  const result = String(formData.get("result") || "").trim();

  const basePath = ROLE_PATHS[profile.role];

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      commandId
    ) ||
    !reportText ||
    reportText.length > 10000 ||
    result.length > 10000
  ) {
    redirect(`${basePath}?commandReport=invalid`);
  }

  const { data: reportId, error } = await supabase.rpc(
    "submit_staff_command_report",
    {
      p_command_id: commandId,
      p_report_text: reportText,
      p_result: result || null,
    }
  );

  if (error || !reportId) {
    console.error("STAFF COMMAND REPORT ERROR:", error?.message);
    redirect(`${basePath}?commandReport=error`);
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "staff_command_report_submitted",
    description: "گزارش انجام دستور سازمانی ارسال شد.",
    entityType: "command_report",
    entityId: reportId,
  });

  revalidatePath(basePath);
  revalidatePath("/reports");

  redirect(`${basePath}?commandReport=sent`);
}
