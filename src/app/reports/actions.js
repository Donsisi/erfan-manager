
"use server";

import { createClient } from "../../lib/supabase/server";
import { sendPushToUser } from "../../lib/push";
import { logActivity } from "../../lib/activity-log";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function getCEO() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "ceo" || !profile.is_active) {
    redirect("/dashboard");
  }

  return { supabase, user, profile };
}

async function reviewReport(formData, decision) {
  const { supabase, user, profile } = await getCEO();

  const reportId = String(formData.get("report_id") || "").trim();
  const note = String(formData.get("review_note") || "").trim();

  if (!reportId || (decision === "returned" && !note)) {
    redirect("/reports?error=invalid");
  }

  const { data: report, error: reportError } = await supabase
    .from("command_reports")
    .select("id, command_id, review_status")
    .eq("id", reportId)
    .single();

  if (reportError || !report || report.review_status !== "pending") {
    redirect("/reports?error=review");
  }

  const { data: command, error: commandReadError } = await supabase
    .from("commands")
    .select("id, status, assigned_to")
    .eq("id", report.command_id)
    .single();

  if (commandReadError || !command) {
    redirect("/reports?error=command");
  }

  const newCommandStatus =
    decision === "approved" ? "approved" : "returned";

  const { error: commandError } = await supabase
    .from("commands")
    .update({ status: newCommandStatus })
    .eq("id", report.command_id);

  if (commandError) {
    console.error("COMMAND REVIEW ERROR:", commandError);
    redirect("/reports?error=command");
  }

  const { error: updateError } = await supabase
    .from("command_reports")
    .update({
      review_status: decision,
      review_note: decision === "returned" ? note : null,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", reportId)
    .eq("review_status", "pending");

  if (updateError) {
    console.error("REPORT REVIEW ERROR:", updateError);

    await supabase
      .from("commands")
      .update({ status: command.status })
      .eq("id", report.command_id);

    redirect("/reports?error=review");
  }

  await logActivity(supabase, {
    userId: user.id,
    action:
      decision === "approved"
        ? "report_approved"
        : "report_returned",
    description:
      decision === "approved"
        ? "گزارش بازرسی تأیید شد."
        : `گزارش بازرسی برای اصلاح برگشت داده شد: ${note}`,
    entityType: "command_report",
    entityId: report.id,
  });

  if (command.assigned_to) {
    try {
      await sendPushToUser(command.assigned_to, {
        title:
          decision === "approved"
            ? "گزارش بازرسی تأیید شد"
            : "گزارش بازرسی نیازمند اصلاح است",
        body:
          decision === "approved"
            ? "گزارش ارسالی شما توسط مدیرعامل تأیید شد."
            : `گزارش شما برای اصلاح برگشت داده شد: ${note}`,
        url: "/reports",
      });
    } catch (pushError) {
      console.error("REPORT REVIEW PUSH ERROR:", pushError);
    }
  }

  await logActivity(supabase, {
    userId: user.id,
    action:
      decision === "approved"
        ? "report_approve"
        : "report_return",
    description:
      decision === "approved"
        ? `گزارش دستور توسط ${profile.full_name} تأیید شد.`
        : `گزارش دستور توسط ${profile.full_name} برای اصلاح بازگردانده شد. توضیح: ${note}`,
    entityType: "command_report",
    entityId: report.id,
  });

  revalidatePath("/reports");
  revalidatePath("/commands");
  revalidatePath("/dashboard/shift-manager");

  redirect(
    decision === "approved"
      ? "/reports?success=approved"
      : "/reports?success=returned"
  );
}

export async function approveReport(formData) {
  await reviewReport(formData, "approved");
}

export async function returnReport(formData) {
  await reviewReport(formData, "returned");
}
