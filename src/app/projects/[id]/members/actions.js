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

  // مسیر مستقل نماینده پروژه
  if (memberRole === "project_representative") {
    const { data: representativeProfile, error: profileError } =
      await supabase
        .from("profiles")
        .select("id")
        .eq("id", userId)
        .eq("is_active", true)
        .eq("role", "project_representative")
        .maybeSingle();

    if (profileError || !representativeProfile) {
      throw new Error(
        "فقط حساب فعال با نقش نماینده پروژه قابل انتخاب است."
      );
    }

    const { data: representative, error: representativeError } =
      await supabase
        .from("project_representatives")
        .select("id, linked_profile_id")
        .eq("project_id", projectId)
        .eq("is_active", true)
        .maybeSingle();

    if (representativeError || !representative) {
      throw new Error(
        "رکورد نماینده فعال برای این پروژه پیدا نشد."
      );
    }

    if (
      representative.linked_profile_id &&
      representative.linked_profile_id !== userId
    ) {
      throw new Error(
        "این پروژه قبلاً به حساب نماینده دیگری متصل شده است."
      );
    }

    const { data: existingLink, error: existingLinkError } =
      await supabase
        .from("project_representatives")
        .select("id")
        .eq("linked_profile_id", userId)
        .eq("is_active", true)
        .neq("project_id", projectId)
        .maybeSingle();

    if (existingLinkError) {
      throw new Error("بررسی اتصال قبلی نماینده انجام نشد.");
    }

    if (existingLink) {
      throw new Error(
        "این حساب نماینده قبلاً به پروژه دیگری متصل شده است."
      );
    }

    const { error: updateError } = await supabase
      .from("project_representatives")
      .update({ linked_profile_id: userId })
      .eq("id", representative.id)
      .eq("is_active", true)
      .or(`linked_profile_id.is.null,linked_profile_id.eq.${userId}`);

    if (updateError) {
      if (updateError.code === "23505") {
        throw new Error(
          "این حساب نماینده قبلاً به پروژه دیگری اختصاص داده شده است."
        );
      }

      throw new Error("اتصال حساب نماینده به پروژه انجام نشد.");
    }

    await logActivity(supabase, {
      userId: user.id,
      action: "project_representative_linked",
      description: "حساب نماینده مستقل به پروژه متصل شد.",
      entityType: "project_representative",
      entityId: representative.id,
    });
  }

  // مسیر عضو هیئت‌مدیره؛ سازوکار قبلی حفظ می‌شود.
  if (memberRole === "board_member") {
    const { data: memberProfile, error: memberError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .eq("is_active", true)
      .eq("role", "shift_manager")
      .maybeSingle();

    if (memberError || !memberProfile) {
      throw new Error(
        "فقط کاربران فعال با نقش مدیر شیفت می‌توانند عضو هیئت‌مدیره شوند."
      );
    }

    const { data: previousMembership, error: previousError } =
      await supabase
        .from("project_members")
        .select("is_active")
        .eq("project_id", projectId)
        .eq("user_id", userId)
        .maybeSingle();

    if (previousError) {
      throw new Error("بررسی عضویت قبلی انجام نشد.");
    }

    const { error: saveError } = await supabase
      .from("project_members")
      .upsert(
        {
          project_id: projectId,
          user_id: userId,
          member_role: "board_member",
          is_active: true,
        },
        { onConflict: "project_id,user_id" }
      );

    if (saveError) {
      throw new Error("ثبت عضویت هیئت‌مدیره انجام نشد.");
    }

    const description = !previousMembership
      ? "عضو هیئت‌مدیره جدیدی به پروژه اضافه شد."
      : !previousMembership.is_active
        ? "عضویت عضو هیئت‌مدیره مجدداً فعال شد."
        : "اطلاعات عضویت عضو هیئت‌مدیره ویرایش شد.";

    await logActivity(supabase, {
      userId: user.id,
      action: "project_member_saved",
      description,
      entityType: "project_member",
    });
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);
  revalidatePath("/dashboard");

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
    .eq("member_role", "board_member")
    .eq("is_active", true)
    .select("user_id")
    .maybeSingle();

  if (error) {
    throw new Error("غیرفعال‌سازی عضویت انجام نشد.");
  }

  if (!deactivatedMember) {
    throw new Error("عضویت فعال هیئت‌مدیره موردنظر پیدا نشد.");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_member_deactivated",
    description: "عضویت عضو هیئت‌مدیره پروژه غیرفعال شد.",
    entityType: "project_member",
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);

  redirect(`/projects/${projectId}/members`);
}