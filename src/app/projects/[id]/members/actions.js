
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";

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
  await requireCEO(supabase);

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

  // فقط مدیر شیفت فعال مجاز به عضویت در پروژه است.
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

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);

  redirect(`/projects/${projectId}/members`);
}

export async function deactivateProjectMemberAction(formData) {
  const supabase = await createClient();
  await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const userId = String(formData.get("user_id") || "").trim();

  if (!UUID_REGEX.test(userId)) {
    throw new Error("شناسه کاربر معتبر نیست.");
  }

  const { error } = await supabase
    .from("project_members")
    .update({ is_active: false })
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    throw new Error("غیرفعال‌سازی عضویت انجام نشد.");
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);

  redirect(`/projects/${projectId}/members`);
}
