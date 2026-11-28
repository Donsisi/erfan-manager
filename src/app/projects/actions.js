"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../lib/supabase/server";

async function requireCEO(supabase) {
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

  if (error || !profile?.is_active || profile.role !== "ceo") {
    throw new Error("دسترسی غیرمجاز است.");
  }

  return user;
}

export async function createProjectAction(formData) {
  const supabase = await createClient();

  await requireCEO(supabase);

  const project_name = String(formData.get("project_name") || "").trim();
  const client_name = String(formData.get("client_name") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!project_name) {
    throw new Error("نام پروژه الزامی است.");
  }

  const { error } = await supabase.from("projects").insert({
    project_name,
    client_name: client_name || null,
    address: address || null,
    notes: notes || null,
    is_active: true,
  });

  if (error) {
    throw new Error("ثبت پروژه انجام نشد: " + error.message);
  }

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  redirect("/projects");
}
