
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "../../lib/supabase/server";
import { createAdminClient } from "../../lib/supabase/admin";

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
    role: profile.role,
    admin: createAdminClient(),
  };
}

function readText(formData, field, label, maxLength, required = false) {
  const value = String(formData.get(field) ?? "").trim();

  if (required && !value) {
    throw new Error(`${label} الزامی است.`);
  }

  if (value.length > maxLength) {
    throw new Error(`${label} نباید بیشتر از ${maxLength} کاراکتر باشد.`);
  }

  return value || null;
}

function readGuardData(formData, includeNationalId) {
  const guard = {
    full_name: readText(
      formData,
      "full_name",
      "نام و نام خانوادگی",
      120,
      true
    ),
    personnel_code: readText(
      formData,
      "personnel_code",
      "کد پرسنلی",
      50
    ),
    father_name: readText(formData, "father_name", "نام پدر", 120),
    phone: readText(formData, "phone", "تلفن همراه", 30),
    phone2: readText(formData, "phone2", "تلفن دوم", 30),
    workplace: readText(formData, "workplace", "محل خدمت", 150),
    branch: readText(formData, "branch", "فرعی", 100),
    notes: readText(formData, "notes", "توضیحات", 2000),
  };

  const nationalId = includeNationalId
    ? readText(formData, "national_id", "کد ملی", 20)
    : null;

  return { guard, nationalId };
}

function validateId(value) {
  const id = String(value ?? "").trim();

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    throw new Error("شناسه نگهبان معتبر نیست.");
  }

  return id;
}

function handlePersonnelCodeError(error) {
  if (error?.code === "23505") {
    throw new Error("این کد پرسنلی قبلاً ثبت شده است.");
  }

  throw new Error("ذخیره اطلاعات نگهبان انجام نشد.");
}

export async function createGuard(formData) {
  const { role, admin } = await requireManagementAccess();
  const isCEO = role === "ceo";

  const { guard, nationalId } = readGuardData(formData, isCEO);

  const { data: createdGuard, error } = await admin
    .from("guards")
    .insert(guard)
    .select("id")
    .single();

  if (error || !createdGuard) {
    handlePersonnelCodeError(error);
  }

  if (isCEO) {
    const { error: privateError } = await admin
      .from("guard_private_details")
      .upsert(
        {
          guard_id: createdGuard.id,
          national_id: nationalId,
        },
        { onConflict: "guard_id" }
      );

    if (privateError) {
      await admin
        .from("guards")
        .delete()
        .eq("id", createdGuard.id);

      throw new Error(
        "ذخیره اطلاعات خصوصی انجام نشد؛ ثبت اولیه بازگردانی شد."
      );
    }
  }

  revalidatePath("/guards");

  return { success: true, id: createdGuard.id };
}

export async function updateGuard(formData) {
  const { role, admin } = await requireManagementAccess();
  const isCEO = role === "ceo";

  const id = validateId(formData.get("id"));
  const { guard, nationalId } = readGuardData(formData, isCEO);

  const { data: existing, error: existingError } = await admin
    .from("guards")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (existingError || !existing) {
    throw new Error("نگهبان موردنظر پیدا نشد.");
  }

  const { error } = await admin
    .from("guards")
    .update(guard)
    .eq("id", id);

  if (error) {
    handlePersonnelCodeError(error);
  }

  if (isCEO) {
    const { error: privateError } = await admin
      .from("guard_private_details")
      .upsert(
        {
          guard_id: id,
          national_id: nationalId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "guard_id" }
      );

    if (privateError) {
      throw new Error(
        "اطلاعات اصلی ذخیره شد، اما ذخیره کد ملی انجام نشد."
      );
    }
  }

  revalidatePath("/guards");

  return { success: true };
}

export async function setGuardStatus(formData) {
  const { role, admin } = await requireManagementAccess();

  if (role !== "ceo") {
    throw new Error(
      "فقط مدیرعامل مجاز به تغییر وضعیت نگهبان است."
    );
  }

  const id = validateId(formData.get("id"));
  const status = String(formData.get("is_active") ?? "");

  if (status !== "true" && status !== "false") {
    throw new Error("وضعیت انتخاب‌شده معتبر نیست.");
  }

  const { data: existing, error: existingError } = await admin
    .from("guards")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (existingError || !existing) {
    throw new Error("نگهبان موردنظر پیدا نشد.");
  }

  const { error } = await admin
    .from("guards")
    .update({ is_active: status === "true" })
    .eq("id", id);

  if (error) {
    throw new Error("تغییر وضعیت نگهبان انجام نشد.");
  }

  revalidatePath("/guards");

  return { success: true };
}
