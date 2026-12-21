"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../../../lib/supabase/server";
import { logActivity } from "../../../../lib/activity-log";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_NOTES_LENGTH = 2000;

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
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile?.is_active || profile.role !== "inspector") {
    throw new Error("دسترسی غیرمجاز است.");
  }

  return user;
}

// هر معیار باید صراحتاً انتخاب شده باشد؛ مقدار پیش‌فرض وجود ندارد.
function readChoice(formData, name) {
  const value = String(formData.get(name) || "");

  if (value === "yes") return true;
  if (value === "no") return false;

  return null;
}

function buildPath(projectId, result) {
  const base = `/dashboard/inspector/evaluations?project=${projectId}`;

  return result ? `${base}&result=${result}` : base;
}

/**
 * ثبت یک ارزیابی مستقل برای نگهبان.
 * نوشتن فقط از طریق تابع submit_guard_evaluation در دیتابیس انجام می‌شود
 * و اعتبارسنجی نهایی (گشت فعال، اتصال نگهبان به پروژه) آنجاست.
 */
export async function submitGuardEvaluationAction(formData) {
  const supabase = await createClient();
  const user = await requireInspector(supabase);

  const projectId = String(formData.get("project_id") || "").trim();
  const guardId = String(formData.get("guard_id") || "").trim();

  if (!UUID_RE.test(projectId)) {
    redirect("/dashboard/inspector/evaluations");
  }

  if (!UUID_RE.test(guardId)) {
    redirect(buildPath(projectId, "invalid"));
  }

  const appearanceOk = readChoice(formData, "appearance_ok");
  const onPost = readChoice(formData, "on_post");
  const wasAsleep = readChoice(formData, "was_asleep");
  const reportWritten = readChoice(formData, "report_written");

  const rating = Number(String(formData.get("star_rating") || ""));

  const notes = String(formData.get("notes") || "").trim();

  if (
    appearanceOk === null ||
    onPost === null ||
    wasAsleep === null ||
    reportWritten === null ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    notes.length > MAX_NOTES_LENGTH
  ) {
    redirect(buildPath(projectId, "invalid"));
  }

  const { data: evaluationId, error } = await supabase.rpc(
    "submit_guard_evaluation",
    {
      p_project_id: projectId,
      p_guard_id: guardId,
      p_appearance_ok: appearanceOk,
      p_on_post: onPost,
      p_was_asleep: wasAsleep,
      p_report_written: reportWritten,
      p_star_rating: rating,
      p_notes: notes || null,
    }
  );

  if (error || !evaluationId) {
    console.error("GUARD EVALUATION ERROR:", error);
    redirect(buildPath(projectId, "failed"));
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "guard_evaluation_created",
    description: "ارزیابی نگهبان ثبت شد.",
    entityType: "guard_evaluation",
    entityId: evaluationId,
  });

  revalidatePath("/dashboard/inspector/evaluations");

  redirect(buildPath(projectId, "saved"));
}
