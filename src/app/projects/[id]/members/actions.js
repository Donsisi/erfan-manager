
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
import { PASSWORD_SUFFIX } from "../../../../lib/auth/password-config";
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

function revalidateProjectPaths(projectId) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}/members`);
  revalidatePath("/dashboard");
}

async function ensureProject(supabase, projectId) {
  const { data: project, error } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    throw new Error("پروژه موردنظر پیدا نشد.");
  }

  return project;
}

function getAssignmentErrorMessage(error) {
  if (error?.code === "23P01" || error?.code === "23505") {
    return "این نگهبان با یک تخصیص فعال از همین نوع تداخل دارد. ابتدا تخصیص قبلی را بررسی کنید.";
  }

  if (error?.code === "23503") {
    return "پروژه یا نگهبان انتخاب‌شده معتبر نیست.";
  }

  return "عملیات تخصیص نگهبان انجام نشد. لطفاً دوباره تلاش کنید.";
}

export async function saveProjectMemberAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const userId = String(formData.get("user_id") || "").trim();
  const memberRole = String(formData.get("member_role") || "").trim();

  if (
    !UUID_REGEX.test(userId) ||
    memberRole !== "project_representative"
  ) {
    throw new Error("اطلاعات نماینده پروژه معتبر نیست.");
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    throw new Error("پروژه موردنظر پیدا نشد.");
  }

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
    throw new Error("رکورد نماینده فعال برای این پروژه پیدا نشد.");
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

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

export async function saveProjectGuardSupervisorAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const guardId = String(formData.get("guard_id") || "").trim();

  if (!UUID_REGEX.test(guardId)) {
    throw new Error("شناسه نگهبان معتبر نیست.");
  }

  await ensureProject(supabase, projectId);

  const { data: guard, error: guardError } = await supabase
    .from("guards")
    .select("id")
    .eq("id", guardId)
    .eq("is_active", true)
    .maybeSingle();

  if (guardError || !guard) {
    throw new Error("فقط نگهبان فعال قابل انتخاب است.");
  }

  const { data: currentAssignment, error: assignmentError } =
    await supabase
      .from("project_guard_supervisors")
      .select("id, guard_id")
      .eq("project_id", projectId)
      .is("end_at", null)
      .maybeSingle();

  if (assignmentError) {
    throw new Error("بررسی سرپرست فعلی پروژه انجام نشد.");
  }

  if (currentAssignment?.guard_id === guardId) {
    revalidateProjectPaths(projectId);
    redirect(`/projects/${projectId}/members`);
  }

  const { data: assignmentId, error: rpcError } = await supabase.rpc(
    "assign_project_guard_supervisor",
    {
      p_project_id: projectId,
      p_guard_id: guardId,
    }
  );

  if (rpcError || !assignmentId) {
    throw new Error(
      rpcError?.message || "ثبت سرپرست نگهبان پروژه انجام نشد."
    );
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_supervisor_assigned",
    description: "سرپرست نگهبان پروژه ثبت یا جایگزین شد.",
    entityType: "project_guard_supervisor",
    entityId: assignmentId,
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

/**
 * تخصیص نگهبان به پروژه به‌صورت اصلی یا موقت.
 */
export async function assignProjectGuardAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const guardId = String(formData.get("guard_id") || "").trim();
  const assignmentType = String(
    formData.get("assignment_type") || ""
  ).trim();

  if (!UUID_REGEX.test(guardId)) {
    throw new Error("شناسه نگهبان معتبر نیست.");
  }

  if (!["primary", "temporary"].includes(assignmentType)) {
    throw new Error("نوع تخصیص معتبر نیست.");
  }

  await ensureProject(supabase, projectId);

  const { data: guard, error: guardError } = await supabase
    .from("guards")
    .select("id")
    .eq("id", guardId)
    .eq("is_active", true)
    .maybeSingle();

  if (guardError || !guard) {
    throw new Error("فقط نگهبان فعال قابل تخصیص است.");
  }

  const { data: assignment, error: insertError } = await supabase
    .from("guard_assignments")
    .insert({
      guard_id: guardId,
      project_id: projectId,
      assignment_type: assignmentType,
      assigned_by: user.id,
    })
    .select("id")
    .single();

  if (insertError || !assignment) {
    throw new Error(getAssignmentErrorMessage(insertError));
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_assigned",
    description:
      assignmentType === "primary"
        ? "نگهبان به‌عنوان نیروی اصلی پروژه تخصیص داده شد."
        : "نگهبان به‌صورت موقت به پروژه تخصیص داده شد.",
    entityType: "guard_assignment",
    entityId: assignment.id,
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

/**
 * خاتمه تخصیص فعال نگهبان و حفظ سابقه آن.
 */
export async function endProjectGuardAssignmentAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);

  const projectId = getProjectId(formData);
  const assignmentId = String(
    formData.get("assignment_id") || ""
  ).trim();

  if (!UUID_REGEX.test(assignmentId)) {
    throw new Error("شناسه تخصیص معتبر نیست.");
  }

  await ensureProject(supabase, projectId);

  const { data: endedAssignment, error: updateError } = await supabase
    .from("guard_assignments")
    .update({
      end_at: new Date().toISOString(),
    })
    .eq("id", assignmentId)
    .eq("project_id", projectId)
    .is("end_at", null)
    .select("id, guard_id, assignment_type")
    .maybeSingle();

  if (updateError) {
    throw new Error("خاتمه تخصیص نگهبان انجام نشد.");
  }

  if (!endedAssignment) {
    throw new Error(
      "تخصیص فعال موردنظر پیدا نشد یا قبلاً خاتمه یافته است."
    );
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_assignment_ended",
    description: "تخصیص نگهبان به پروژه خاتمه یافت.",
    entityType: "guard_assignment",
    entityId: endedAssignment.id,
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

/**
 * برای حفظ امکان مدیریت سوابق قدیمی board_member نگه داشته شده است.
 * این اکشن دیگر مسیر افزودن عضو جدید نیست.
 */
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
    throw new Error("عضویت فعال موردنظر پیدا نشد.");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_member_deactivated",
    description: "عضویت قدیمی عضو پروژه غیرفعال شد.",
    entityType: "project_member",
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

/**
 * ساخت حساب مستقل سرپرستی برای پروژه.
 * حساب به پروژه تعلق دارد و با تغییر سرپرست حفظ می‌شود.
 */
export async function createProjectGuardSupervisorAccountAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);
  const projectId = getProjectId(formData);

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, project_name, project_slug")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    throw new Error("پروژه موردنظر پیدا نشد.");
  }

  const slug = String(project.project_slug || "").trim();

  if (!/^[a-z0-9]+([.-][a-z0-9]+)*$/.test(slug)) {
    throw new Error("شناسه لاتین پروژه معتبر نیست.");
  }

  const username = `sup.${slug}`;
  const email = `${username}@erfan.local`;
  const password = `${slug}${PASSWORD_SUFFIX}`;
  const admin = createAdminClient();

  const { data: existingAccount, error: accountCheckError } = await admin
    .from("guard_supervisor_accounts")
    .select("profile_id")
    .eq("project_id", projectId)
    .maybeSingle();

  if (accountCheckError) {
    throw new Error("بررسی حساب سرپرستی پروژه ناموفق بود.");
  }

  if (existingAccount) {
    throw new Error("برای این پروژه قبلاً حساب سرپرستی ساخته شده است.");
  }

  const { data: existingProfile, error: profileCheckError } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username)
    .maybeSingle();

  if (profileCheckError) {
    throw new Error("بررسی نام کاربری ناموفق بود.");
  }

  if (existingProfile) {
    throw new Error("این نام کاربری قبلاً استفاده شده است.");
  }

  const { data: authData, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: `سرپرست پروژه ${project.project_name}`,
      },
    });

  if (authError || !authData.user) {
    throw new Error("ساخت حساب ورود سرپرست ناموفق بود.");
  }

  const authUserId = authData.user.id;

  const { error: insertProfileError } = await admin
    .from("profiles")
    .insert({
      id: authUserId,
      username,
      full_name: `سرپرست پروژه ${project.project_name}`,
      role: "guard_supervisor",
      is_active: true,
    });

  if (insertProfileError) {
    await admin.auth.admin.deleteUser(authUserId);
    throw new Error("ثبت پروفایل سرپرست ناموفق بود.");
  }

  const { error: insertAccountError } = await admin
    .from("guard_supervisor_accounts")
    .insert({
      profile_id: authUserId,
      project_id: projectId,
    });

  if (insertAccountError) {
    const { error: profileRollbackError } = await admin
      .from("profiles")
      .delete()
      .eq("id", authUserId);

    if (profileRollbackError) {
      throw new Error(
        "ثبت اتصال پروژه ناموفق بود و حذف پروفایل نیز انجام نشد؛ حساب نیازمند بررسی مدیر سیستم است."
      );
    }

    await admin.auth.admin.deleteUser(authUserId);
    throw new Error("اتصال حساب سرپرستی به پروژه ناموفق بود.");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_supervisor_account_created",
    description: "حساب مستقل سرپرستی پروژه ساخته شد.",
    entityType: "guard_supervisor_account",
    entityId: authUserId,
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}
