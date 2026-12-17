"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeDigits(value) {
  return String(value).replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export async function submitMonthlyShiftMessageAction(formData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", user.id).maybeSingle();
  if (profile?.role !== "guard_supervisor" || !profile.is_active) redirect("/dashboard");

  let rows;
  try {
    rows = JSON.parse(String(formData.get("rows_json") || "[]"));
  } catch {
    redirect("/dashboard/guard-supervisor/work?monthly=invalid");
  }

  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100) {
    redirect("/dashboard/guard-supervisor/work?monthly=invalid");
  }

  const normalizedRows = rows.map((row) => {
    const month = normalizeDigits(row.month_label).trim();
    const shiftCount = Number(normalizeDigits(row.shift_count));
    const guardId = String(row.guard_id || "").trim();
    if (!UUID_RE.test(guardId) || !/^\d{4}\/(0[1-9]|1[0-2])$/.test(month) || !Number.isInteger(shiftCount) || shiftCount < 0 || shiftCount > 100) {
      return null;
    }
    return { guard_id: guardId, month_label: month, shift_count: shiftCount };
  });

  if (normalizedRows.some((row) => !row)) {
    redirect("/dashboard/guard-supervisor/work?monthly=invalid");
  }

  const { error } = await supabase.rpc("submit_guard_monthly_shift_message", { p_rows: normalizedRows });
  if (error) {
    console.error("MONTHLY SHIFT MESSAGE ERROR:", error);
    redirect("/dashboard/guard-supervisor/work?monthly=failed");
  }

  revalidatePath("/dashboard/guard-supervisor/work");
  revalidatePath("/dashboard/monthly-shift-messages");
  redirect("/dashboard/guard-supervisor/work?monthly=sent");
}
