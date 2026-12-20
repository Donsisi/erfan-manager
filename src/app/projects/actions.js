"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../lib/supabase/server";
import { logActivity } from "../../lib/activity-log";

async function requireManagementAccess(supabase) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, is_active, full_name")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile?.is_active ||
    !["ceo", "admin"].includes(profile.role)
  ) {
    throw new Error("دسترسی غیرمجاز است.");
  }

  return { user, profile };
}

export async function createProjectAction(formData) {
  const supabase = await createClient();
  const { user, profile } = await requireManagementAccess(supabase);

  const project_name = String(formData.get("project_name") || "").trim();
  const client_name = String(formData.get("client_name") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!project_name) {
    throw new Error("نام پروژه الزامی است.");
  }

  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      project_name,
      client_name: client_name || null,
      address: address || null,
      notes: notes || null,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error("ثبت پروژه انجام نشد: " + error.message);
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_create",
    description: `پروژه «${project_name}» توسط ${profile.full_name} ایجاد شد.`,
    entityType: "project",
    entityId: project.id,
  });

  revalidatePath("/projects");
  revalidatePath("/dashboard");

  redirect("/projects");
}

export async function updateProjectAction(formData) {
  const supabase = await createClient();
  const { user, profile } = await requireManagementAccess(supabase);

  const projectId = String(formData.get("project_id") || "").trim();
  const project_name = String(formData.get("project_name") || "").trim();
  const client_name = String(formData.get("client_name") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const is_active = formData.get("is_active") === "on";

  if (!projectId) {
    throw new Error("شناسه پروژه معتبر نیست.");
  }

  if (!project_name) {
    throw new Error("نام پروژه الزامی است.");
  }

  const { data: project, error } = await supabase
    .from("projects")
    .update({
      project_name,
      client_name: client_name || null,
      address: address || null,
      notes: notes || null,
      is_active,
    })
    .eq("id", projectId)
    .select("id, project_name")
    .single();

  if (error || !project) {
    throw new Error(
      "ویرایش پروژه انجام نشد: " +
        (error?.message || "پروژه پیدا نشد.")
    );
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "project_update",
    description: `اطلاعات پروژه «${project.project_name}» توسط ${profile.full_name} ویرایش شد.`,
    entityType: "project",
    entityId: project.id,
  });

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${projectId}/members`);

  redirect("/projects");
}
