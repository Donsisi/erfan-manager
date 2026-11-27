"use server";

import { createClient } from "../../lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const ALLOWED_ROLES = [
  "administrator",
  "accountant",
  "clerk",
  "shift_manager",
  "inspector",
];

async function getEmployee() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile ||
    !profile.is_active ||
    !ALLOWED_ROLES.includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  return { supabase, user, profile };
}

export async function checkInAction() {
  const { supabase, user } = await getEmployee();

  const { data: openRecord, error: readError } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("employee_id", user.id)
    .is("check_out_at", null)
    .maybeSingle();

  if (readError) redirect("/attendance?error=database");
  if (openRecord) redirect("/attendance?error=already-in");

  const { error } = await supabase
    .from("attendance_records")
    .insert({
      employee_id: user.id,
    });

  if (error) {
    console.error("ATTENDANCE CHECK-IN ERROR:", error);
    redirect("/attendance?error=checkin");
  }

  revalidatePath("/attendance");
  redirect("/attendance?success=checkin");
}

export async function checkOutAction() {
  const { supabase, user } = await getEmployee();

  const { data: openRecord, error: readError } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("employee_id", user.id)
    .is("check_out_at", null)
    .maybeSingle();

  if (readError || !openRecord) {
    redirect("/attendance?error=no-open-record");
  }

  const { error } = await supabase
    .from("attendance_records")
    .update({
      check_out_at: new Date().toISOString(),
    })
    .eq("id", openRecord.id)
    .eq("employee_id", user.id)
    .is("check_out_at", null);

  if (error) {
    console.error("ATTENDANCE CHECK-OUT ERROR:", error);
    redirect("/attendance?error=checkout");
  }

  revalidatePath("/attendance");
  redirect("/attendance?success=checkout");
}
