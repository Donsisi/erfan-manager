"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PAGE_PATH = "/dashboard/shift-manager";

export async function reviewGuardWorkReportAction(formData) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    profile?.role !== "shift_manager" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const reportId = String(formData.get("report_id") || "").trim();
  const decision = String(formData.get("decision") || "").trim();
  const note = String(formData.get("note") || "").trim();

  if (!UUID_RE.test(reportId)) {
    redirect(`${PAGE_PATH}?reviewError=invalid`);
  }

  if (!["approved", "returned"].includes(decision)) {
    redirect(`${PAGE_PATH}?reviewError=decision`);
  }

  if (decision === "returned" && !note) {
    redirect(`${PAGE_PATH}?reviewError=note`);
  }

  const { error } = await supabase.rpc("review_guard_work_report", {
    p_report_id: reportId,
    p_decision: decision,
    p_note: decision === "returned" ? note : null,
    p_emergency: false,
  });

  if (error) {
    console.error("GUARD WORK REPORT REVIEW ERROR:", error);
    redirect(`${PAGE_PATH}?reviewError=save`);
  }

  revalidatePath(PAGE_PATH);
  revalidatePath("/dashboard/guard-supervisor/work");
  revalidatePath("/dashboard/accountant/work-reports");

  redirect(`${PAGE_PATH}?review=${decision}`);
}
