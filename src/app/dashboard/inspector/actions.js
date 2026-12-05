
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../../lib/supabase/server";
import { logActivity } from "../../../lib/activity-log";
import {
  sendPushToProjectRepresentatives,
  sendPushToRole,
} from "../../../lib/push";

async function requireInspector(supabase) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile?.is_active ||
    profile.role !== "inspector"
  ) {
    throw new Error("دسترسی غیرمجاز است.");
  }

  return { user, profile };
}

export async function startPatrol() {
  const supabase = await createClient();
  const { user } = await requireInspector(supabase);

  const { data: existingPatrol, error: existingError } = await supabase
    .from("inspection_patrols")
    .select("id")
    .eq("inspector_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (existingError) {
    throw new Error("بررسی وضعیت گشت انجام نشد.");
  }

  if (existingPatrol) {
    throw new Error("یک گشت فعال دارید.");
  }

  const { data: patrol, error } = await supabase
    .from("inspection_patrols")
    .insert({
      inspector_id: user.id,
      status: "active",
    })
    .select("id")
    .single();

  if (error) {
    throw new Error("شروع گشت انجام نشد: " + error.message);
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "inspection_patrol_started",
    description: "گشت بازرسی آغاز شد.",
    entityType: "inspection_patrol",
    entityId: patrol.id,
  });

  revalidatePath("/dashboard/inspector");

  return {
    success: true,
    patrolId: patrol.id,
  };
}

export async function submitInspectionReport(formData) {
  const supabase = await createClient();
  const { user } = await requireInspector(supabase);

  const projectId = String(formData.get("project_id") || "").trim();
  const reportText = String(formData.get("report_text") || "").trim();

  if (!projectId || !reportText) {
    throw new Error("انتخاب پروژه و متن گزارش الزامی است.");
  }

  const { data: patrol, error: patrolError } = await supabase
    .from("inspection_patrols")
    .select("id")
    .eq("inspector_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (patrolError || !patrol) {
    throw new Error("گشت فعال برای ثبت گزارش پیدا نشد.");
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, project_name")
    .eq("id", projectId)
    .eq("is_active", true)
    .single();

  if (projectError || !project) {
    throw new Error("پروژه انتخاب‌شده معتبر یا فعال نیست.");
  }

  const { data: report, error: reportError } = await supabase
    .from("inspection_reports")
    .insert({
      project_id: project.id,
      inspector_id: user.id,
      patrol_id: patrol.id,
      title: "گزارش گشت بازرسی",
      report_text: reportText,
    })
    .select("id")
    .single();

  if (reportError) {
    throw new Error("ثبت گزارش انجام نشد: " + reportError.message);
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "inspection_report_created",
    description: `گزارش بازرسی پروژه «${project.project_name}» ثبت شد.`,
    entityType: "inspection_report",
    entityId: report.id,
  });

  try {
    await sendPushToProjectRepresentatives(project.id, {
      title: "گزارش بازرسی جدید",
      body: `گزارش جدیدی برای پروژه ${project.project_name} ثبت شد.`,
      url: "/inspection-reports",
    });
  } catch (error) {
    console.error("INSPECTION REPORT PUSH ERROR:", error);
  }

  revalidatePath("/dashboard/inspector");
  revalidatePath("/inspection-reports");

  return {
    success: true,
    message: "گزارش با موفقیت ثبت شد.",
  };
}

export async function finishPatrol() {
  const supabase = await createClient();
  const { user } = await requireInspector(supabase);

  const { data: patrol, error: patrolError } = await supabase
    .from("inspection_patrols")
    .select("id, started_at")
    .eq("inspector_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (patrolError || !patrol) {
    throw new Error("گشت فعال برای خاتمه پیدا نشد.");
  }

  const { data: reports, error: reportsError } = await supabase
    .from("inspection_reports")
    .select("id, title, report_text, projects(project_name)")
    .eq("patrol_id", patrol.id)
    .order("created_at", { ascending: true });

  if (reportsError) {
    throw new Error("دریافت گزارش‌های گشت انجام نشد.");
  }

  if (!reports || reports.length === 0) {
    throw new Error("برای خاتمه گشت، ابتدا حداقل یک گزارش ثبت کنید.");
  }

  const summary = reports
    .map((report, index) => {
      const projectName =
        report.projects?.project_name || "پروژه بدون نام";

      return `${index + 1}. ${projectName}\n${report.report_text}`;
    })
    .join("\n\n");

  const { data: completedPatrol, error: finishError } = await supabase
    .from("inspection_patrols")
    .update({
      status: "completed",
      ended_at: new Date().toISOString(),
      summary,
    })
    .eq("id", patrol.id)
    .eq("inspector_id", user.id)
    .eq("status", "active")
    .select("id")
    .single();

  if (finishError || !completedPatrol) {
    throw new Error("خاتمه گشت انجام نشد.");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "inspection_patrol_completed",
    description: `گشت بازرسی با ${reports.length} گزارش خاتمه یافت.`,
    entityType: "inspection_patrol",
    entityId: patrol.id,
  });

  try {
    await sendPushToRole("ceo", {
      title: "گشت بازرسی خاتمه یافت",
      body: `گشت بازرسی با ${reports.length} گزارش به پایان رسید.`,
      url: "/inspection-reports",
    });
  } catch (error) {
    console.error("PATROL COMPLETION PUSH ERROR:", error);
  }

  revalidatePath("/dashboard/inspector");
  revalidatePath("/inspection-reports");

  return {
    success: true,
    message: "گشت با موفقیت خاتمه یافت.",
  };
}
