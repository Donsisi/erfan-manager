"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";
import { logActivity } from "../../../../lib/activity-log";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireCEO(supabase) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile?.is_active || profile.role !== "ceo") {
    throw new Error("دسترسی غیرمجاز است.");
  }

  return user;
}

function getProjectId(formData) {
  const id = String(formData.get("project_id") || "").trim();

  if (!UUID_REGEX.test(id)) {
    throw new Error("شناسه پروژه معتبر نیست.");
  }

  return id;
}

export async function saveProjectMemberAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const userId = String(formData.get("user_id") || "").trim();
  const memberRole = String(formData.get("member_role") || "").trim();

  if (
    !UUID_REGEX.test(userId) ||
    !["project_representative", "board_member"].includes(memberRole)
  ) {
    throw new Error("اطلاعات عضویت معتبر نیست.");
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    throw new Error("پروژه موردنظر پیدا نشد.");
  }

  const { data: memberProfile, error: memberError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", userId)
    .eq("is_active", true)
    .eq("role", "shift_manager")
    .single();

  if (memberError || !memberProfile) {
    throw new Error(
      "فقط کاربران فعال با نقش مدیر شیفت می‌توانند عضو پروژه شوند."
    );
  }

  const { data: previousMembership, error: previousError } = await supabase
    .from("project_members")
    .select("is_active, member_role")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (previousError) {
    throw new Error("بررسی عضویت قبلی انجام نشد.");
  }

  const { error } = await supabase
    .from("project_members")
    .upsert(
      {
        project_id: projectId,
        user_id: userId,
        member_role: memberRole,
        is_active: true,
      },
      { onConflict: "project_id,user_id" }
    );

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        "این پروژه از قبل یک نماینده فعال دارد. ابتدا نماینده فعلی را غیرفعال کنید."
      );
    }

    throw new Error(
      "ثبت عضویت انجام نشد. اطلاعات و دسترسی دیتابیس را بررسی کنید."
    );
  }

  const description = !previousMembership
    ? "عضو جدیدی به پروژه اضافه شد."
    : !previousMembership.is_active
      ? "عضویت غیرفعال پروژه مجدداً فعال شد."
      : "اطلاعات عضویت یکی از اعضای پروژه ویرایش شد.";

  await logActivity(supabase, {
    userId: user.id,
    action: "project_member_saved",
    description,
    entityType: "project_member",
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);

  redirect(`/projects/${projectId}/members`);
}

export async function deactivateProjectMemberAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const userId = String(formData.get("user_id") || "").trim();

  if (!UUID_REGEX.test(userId)) {
    throw new Error("شناسه کاربر معتبر نیست.");
  }

  const { data: deactivatedMember, error } = await supabase
    .from("project_members")
    .update({ is_active: false })
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .eq("is_active", true)
    .select("user_id")
    .maybeSingle();

  if (error) {
    throw new Error("غیرفعال‌سازی عضویت انجام نشد.");
  }

  if (!deactivatedMember) {
    throw new Error("عضویت فعال موردنظر پیدا نشد.");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_member_deactivated",
    description: "عضویت یکی از اعضای پروژه غیرفعال شد.",
    entityType: "project_member",
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);

  redirect(`/projects/${projectId}/members`);
}