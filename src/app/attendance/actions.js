
"use server";

import { createClient } from "../../lib/supabase/server";
import { sendPushToUser } from "../../lib/push";
import { logActivity } from "../../lib/activity-log";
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
  const { supabase, user, profile } = await getEmployee();

  const { data: openRecord, error: readError } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("employee_id", user.id)
    .is("check_out_at", null)
    .maybeSingle();

  if (readError) redirect("/attendance?error=database");
  if (openRecord) redirect("/attendance?error=already-in");

  const { data: record, error } = await supabase
    .from("attendance_records")
    .insert({
      employee_id: user.id,
    })
    .select("id")
    .single();

  if (error || !record) {
    console.error("ATTENDANCE CHECK-IN ERROR:", error);
    redirect("/attendance?error=checkin");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "attendance_check_in",
    description: `ورود ${profile.full_name} ثبت شد.`,
    entityType: "attendance_record",
    entityId: record.id,
  });

  revalidatePath("/attendance");
  redirect("/attendance?success=checkin");
}

export async function checkOutAction() {
  const { supabase, user, profile } = await getEmployee();

  const { data: openRecord, error: readError } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("employee_id", user.id)
    .is("check_out_at", null)
    .maybeSingle();

  if (readError || !openRecord) {
    redirect("/attendance?error=no-open-record");
  }

  const { data: updatedRecord, error } = await supabase
    .from("attendance_records")
    .update({
      check_out_at: new Date().toISOString(),
    })
    .eq("id", openRecord.id)
    .eq("employee_id", user.id)
    .is("check_out_at", null)
    .select("id")
    .maybeSingle();

  if (error || !updatedRecord) {
    console.error("ATTENDANCE CHECK-OUT ERROR:", error);
    redirect("/attendance?error=checkout");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "attendance_check_out",
    description: `خروج ${profile.full_name} ثبت شد.`,
    entityType: "attendance_record",
    entityId: updatedRecord.id,
  });

  revalidatePath("/attendance");
  redirect("/attendance?success=checkout");
}
