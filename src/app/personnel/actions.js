"use server";

import { createClient } from "../../lib/supabase/server";
import { createAdminClient } from "../../lib/supabase/admin";

const ALLOWED_ROLES = [
  "inspector",
  "administrator",
  "accountant",
  "shift_manager",
  "clerk",
];

async function requireManagementAccess() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("برای انجام این عملیات باید وارد سامانه شوید.");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile ||
    !["ceo", "admin"].includes(profile.role) ||
    profile.is_active !== true
  ) {
    throw new Error("اجازه انجام این عملیات را ندارید.");
  }

  return {
    user,
    role: profile.role,
    admin: createAdminClient(),
  };
}

function validateText(value, label, maxLength = 100) {
  const result = String(value || "").trim();

  if (!result || result.length > maxLength) {
    throw new Error(`${label} معتبر نیست.`);
  }

  return result;
}

function validateRole(role) {
  if (!ALLOWED_ROLES.includes(role)) {
    throw new Error("سمت انتخاب‌شده معتبر نیست.");
  }

  return role;
}

export async function createPersonnel(formData) {
  const { admin } = await requireManagementAccess();

  const fullName = validateText(formData.get("full_name"), "نام", 120);
  const username = validateText(
    formData.get("username"),
    "نام کاربری",
    50
  );
  const email = validateText(formData.get("email"), "ایمیل", 254).toLowerCase();
  const password = validateText(
    formData.get("password"),
    "رمز عبور",
    128
  );
  const role = validateRole(formData.get("role"));

  if (password.length < 8) {
    throw new Error("رمز عبور باید حداقل ۸ کاراکتر باشد.");
  }

  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username)
    .limit(1);

  if (existing?.length) {
    throw new Error("این نام کاربری قبلاً ثبت شده است.");
  }

  const { data: authData, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

  if (authError || !authData?.user) {
    throw new Error(
      authError?.message || "ایجاد حساب کاربری انجام نشد."
    );
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: authData.user.id,
    username,
    full_name: fullName,
    role,
    is_active: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(authData.user.id);
    throw new Error(
      "ثبت مشخصات پرسنل انجام نشد؛ حساب ایجادشده بازگردانی شد."
    );
  }

  return { success: true };
}

export async function updatePersonnel(formData) {
  const { admin, role: actorRole } = await requireManagementAccess();

  const id = validateText(formData.get("id"), "شناسه حساب", 100);
  const fullName = validateText(formData.get("full_name"), "نام", 120);
  const username = validateText(
    formData.get("username"),
    "نام کاربری",
    50
  );
  const role = validateRole(formData.get("role"));

  const { data: target, error: targetError } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", id)
    .single();

  if (
    targetError ||
    !target ||
    target.role === "ceo" ||
    target.role === "admin"
  ) {
    throw new Error("حساب موردنظر قابل ویرایش نیست.");
  }

  if (actorRole === "admin" && target.id === id && target.role === "admin") {
    throw new Error("امکان ویرایش حساب ادمین وجود ندارد.");
  }

  const { data: duplicate } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username)
    .neq("id", id)
    .limit(1);

  if (duplicate?.length) {
    throw new Error("این نام کاربری قبلاً ثبت شده است.");
  }

  const { error } = await admin
    .from("profiles")
    .update({ full_name: fullName, username, role })
    .eq("id", id);

  if (error) {
    throw new Error("ویرایش مشخصات انجام نشد: " + error.message);
  }

  return { success: true };
}

export async function setPersonnelStatus(formData) {
  const { user, admin, role: actorRole } = await requireManagementAccess();

  const id = validateText(formData.get("id"), "شناسه حساب", 100);
  const isActive = formData.get("is_active") === "true";

  const { data: target, error: targetError } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", id)
    .single();

  if (
    targetError ||
    !target ||
    target.role === "ceo" ||
    target.role === "admin" ||
    (actorRole === "admin" && target.id === user.id)
  ) {
    throw new Error("حساب موردنظر قابل تغییر وضعیت نیست.");
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", id);

  if (profileError) {
    throw new Error("تغییر وضعیت حساب انجام نشد.");
  }

  const { error: authError } = await admin.auth.admin.updateUserById(id, {
    ban_duration: isActive ? "none" : "876000h",
  });

  if (authError) {
    await admin
      .from("profiles")
      .update({ is_active: !isActive })
      .eq("id", id);

    throw new Error(
      "تغییر وضعیت ورود انجام نشد؛ وضعیت حساب بازگردانی شد."
    );
  }

  return { success: true };
}
