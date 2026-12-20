
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";
import { createAdminClient } from "../../../../lib/supabase/admin";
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

async function findAuthUserByEmail(admin, email) {
  const target = email.toLowerCase();

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error) {
      throw new Error("بررسی حساب‌های ورود انجام نشد.");
    }

    const users = data?.users || [];
    const match = users.find(
      (item) => String(item.email || "").toLowerCase() === target
    );

    if (match) return match;
    if (users.length < 1000) return null;
  }

  throw new Error("تعداد حساب‌های ورود برای جست‌وجوی ایمن بیش از حد مجاز است.");
}

async function provisionProjectGuardSupervisorAccount(
  supabase,
  admin,
  projectId,
  guardId
) {
  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id, project_name, project_slug")
    .eq("id", projectId)
    .eq("is_active", true)
    .maybeSingle();

  if (projectError || !project) {
    throw new Error("پروژه فعال برای ساخت حساب سرپرستی پیدا نشد.");
  }

  const slug = String(project.project_slug || "").trim();

  if (!/^[a-z0-9]+([.-][a-z0-9]+)*$/.test(slug)) {
    throw new Error("شناسه لاتین پروژه معتبر نیست؛ ابتدا شناسه پروژه را اصلاح کنید.");
  }

  const { data: assignment, error: assignmentError } = await admin
    .from("project_guard_supervisors")
    .select("id, guard_id")
    .eq("project_id", projectId)
    .eq("guard_id", guardId)
    .lte("start_at", new Date().toISOString())
    .is("end_at", null)
    .maybeSingle();

  if (assignmentError || !assignment) {
    throw new Error("سرپرست انتخاب‌شده دیگر مسئول فعال این پروژه نیست.");
  }

  const { data: guard, error: guardError } = await admin
    .from("guards")
    .select("id, full_name, is_active")
    .eq("id", guardId)
    .eq("is_active", true)
    .maybeSingle();

  if (guardError || !guard) {
    throw new Error("نگهبان فعال برای ساخت حساب پیدا نشد.");
  }

  const username = `sup.${slug}`;
  const email = `${username}@erfan.local`;
  const fullName = `سرپرست پروژه ${project.project_name}`;

  const { data: existingAccount, error: accountError } = await admin
    .from("guard_supervisor_accounts")
    .select("profile_id, guard_id")
    .eq("project_id", projectId)
    .maybeSingle();

  if (accountError) {
    throw new Error("بررسی حساب فعلی سرپرستی انجام نشد.");
  }

  if (existingAccount?.guard_id === guardId) {
    const { data: existingProfile, error: profileError } = await admin
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", existingAccount.profile_id)
      .maybeSingle();

    if (profileError) {
      throw new Error("بررسی وضعیت پروفایل سرپرست انجام نشد.");
    }

    if (
      existingProfile?.role === "guard_supervisor" &&
      existingProfile.is_active
    ) {
      return existingProfile.id;
    }
  }

  const { data: suffix, error: suffixError } = await admin.rpc(
    "get_guard_supervisor_password_suffix",
    { p_guard_id: guardId }
  );

  if (suffixError || typeof suffix !== "string" || !/^[a-z]+$/.test(suffix)) {
    throw new Error("آوانویسی تأییدشده نام خانوادگی این نگهبان در دسترس نیست.");
  }

  const password = `${slug}135110${suffix}`;

  const { data: preparationData, error: preparationError } =
    await supabase.rpc("prepare_guard_supervisor_account_provisioning", {
      p_project_id: projectId,
      p_guard_id: guardId,
    });

  if (preparationError) {
    throw new Error(
      `آماده‌سازی حساب سرپرستی انجام نشد: ${preparationError.message}`
    );
  }

  const preparation = Array.isArray(preparationData)
    ? preparationData[0]
    : preparationData;

  if (!preparation || preparation.target_guard_id !== guardId) {
    throw new Error("پاسخ آماده‌سازی انتقال حساب معتبر نیست.");
  }

  const { data: transfer, error: transferError } = await admin
    .from("guard_supervisor_account_transfers")
    .select("previous_profile_id, target_guard_id")
    .eq("project_id", projectId)
    .maybeSingle();

  if (
    transferError ||
    !transfer ||
    transfer.target_guard_id !== guardId
  ) {
    throw new Error("وضعیت انتقال حساب سرپرستی معتبر نیست.");
  }

  const previousProfileId =
    preparation.previous_profile_id ||
    transfer.previous_profile_id ||
    null;

  if (previousProfileId) {
    const { data: oldUserData, error: oldUserError } =
      await admin.auth.admin.getUserById(previousProfileId);

    if (oldUserError) {
      const status = oldUserError.status;
      const code = oldUserError.code;

      if (status !== 404 && code !== "user_not_found") {
        throw new Error("بایگانی هویت ورود سرپرست قبلی انجام نشد.");
      }
    } else if (oldUserData?.user) {
      const archivedEmail =
        `archived.${previousProfileId.replace(/-/g, "")}@erfan.local`;

      if (
        String(oldUserData.user.email || "").toLowerCase() !==
        archivedEmail.toLowerCase()
      ) {
        const { error: archiveError } =
          await admin.auth.admin.updateUserById(previousProfileId, {
            email: archivedEmail,
            email_confirm: true,
          });

        if (archiveError) {
          throw new Error("انتقال شناسه ورود سرپرست قبلی به بایگانی انجام نشد.");
        }
      }
    }
  }

  let authUser = await findAuthUserByEmail(admin, email);

  if (authUser && authUser.id === previousProfileId) {
    throw new Error("هویت ورود قبلی هنوز از ایمیل پروژه جدا نشده است.");
  }

  if (authUser) {
    const metadata = authUser.user_metadata || {};

    if (metadata.guard_supervisor_project_id !== projectId) {
      throw new Error(
        "ایمیل ورود این پروژه قبلاً به هویت دیگری تعلق گرفته است؛ برای جلوگیری از تصاحب حساب، عملیات متوقف شد."
      );
    }

    const { data: updatedUserData, error: updateUserError } =
      await admin.auth.admin.updateUserById(authUser.id, {
        password,
        email_confirm: true,
        user_metadata: {
          ...metadata,
          guard_supervisor_project_id: projectId,
          guard_supervisor_guard_id: guardId,
          full_name: fullName,
        },
      });

    if (updateUserError || !updatedUserData?.user) {
      throw new Error("به‌روزرسانی اطلاعات ورود سرپرست انجام نشد.");
    }

    authUser = updatedUserData.user;
  } else {
    const { data: createdUserData, error: createUserError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          guard_supervisor_project_id: projectId,
          guard_supervisor_guard_id: guardId,
        },
      });

    if (createUserError || !createdUserData?.user) {
      throw new Error("ساخت هویت ورود سرپرست انجام نشد.");
    }

    authUser = createdUserData.user;
  }

  const { data: completedProfileId, error: completionError } =
    await admin.rpc("complete_guard_supervisor_account_provisioning", {
      p_project_id: projectId,
      p_guard_id: guardId,
      p_profile_id: authUser.id,
    });

  if (completionError || completedProfileId !== authUser.id) {
    throw new Error(
      "هویت ورود ساخته شد اما اتصال نهایی پایگاه داده کامل نشد. حساب حذف نشده و برای بازیابی، همین عملیات را دوباره اجرا کنید."
    );
  }

  return authUser.id;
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
      .lte("start_at", new Date().toISOString())
      .is("end_at", null)
      .maybeSingle();

  if (assignmentError) {
    throw new Error("بررسی سرپرست فعلی پروژه انجام نشد.");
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

  const admin = createAdminClient();

  let profileId;

  try {
    profileId = await provisionProjectGuardSupervisorAccount(
      supabase,
      admin,
      projectId,
      guardId
    );
  } catch (error) {
    throw new Error(
      `سرپرست ثبت شد، اما ساخت یا انتقال حساب کامل نشد. با انتخاب مجدد همین سرپرست می‌توانید عملیات را بازیابی کنید. جزئیات: ${error.message}`
    );
  }

  if (currentAssignment?.guard_id !== guardId) {
    await logActivity(supabase, {
      userId: user.id,
      action: "project_guard_supervisor_assigned",
      description: "سرپرست نگهبان پروژه ثبت یا جایگزین شد.",
      entityType: "project_guard_supervisor",
      entityId: assignmentId,
    });
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_supervisor_account_provisioned",
    description: "حساب سرپرستی پروژه به‌صورت خودکار ایجاد یا بازیابی شد.",
    entityType: "guard_supervisor_account",
    entityId: profileId,
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

export async function ensureProjectGuardSupervisorAccountAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);
  const projectId = getProjectId(formData);

  const { data: assignment, error } = await supabase
    .from("project_guard_supervisors")
    .select("guard_id")
    .eq("project_id", projectId)
    .lte("start_at", new Date().toISOString())
    .is("end_at", null)
    .maybeSingle();

  if (error || !assignment?.guard_id) {
    throw new Error("برای این پروژه سرپرست فعال وجود ندارد.");
  }

  const admin = createAdminClient();
  const profileId = await provisionProjectGuardSupervisorAccount(
    supabase,
    admin,
    projectId,
    assignment.guard_id
  );

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_supervisor_account_repaired",
    description: "حساب سرپرستی پروژه بررسی یا بازیابی شد.",
    entityType: "guard_supervisor_account",
    entityId: profileId,
  });

  revalidateProjectPaths(projectId);
  redirect(`/projects/${projectId}/members`);
}

export async function endProjectGuardSupervisorAction(formData) {
  const supabase = await createClient();
  const user = await requireCEO(supabase);
  const projectId = getProjectId(formData);

  const { data: assignmentId, error } = await supabase.rpc(
    "end_project_guard_supervisor",
    { p_project_id: projectId }
  );

  if (error || !assignmentId) {
    throw new Error(
      error?.message || "خاتمه مسئولیت سرپرست پروژه انجام نشد."
    );
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_guard_supervisor_ended",
    description: "مسئولیت سرپرست پروژه خاتمه یافت.",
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
