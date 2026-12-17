
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

async function getSupervisorContext() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    profile?.role !== "guard_supervisor" ||
    !profile.is_active
  ) {
    throw new Error("دسترسی سرپرست معتبر نیست.");
  }

  const { data: account, error: accountError } = await supabase
    .from("guard_supervisor_accounts")
    .select("project_id")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (accountError || !account?.project_id) {
    throw new Error("پروژه‌ای به حساب سرپرستی متصل نیست.");
  }

  return {
    supabase,
    user,
    projectId: account.project_id,
  };
}

function validateDate(date) {
  const match = DATE_RE.exec(date);

  if (!match) {
    throw new Error("تاریخ معتبر نیست.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error("تاریخ واردشده در تقویم معتبر نیست.");
  }

  return { year, month, day };
}

function getIranTimestamp(date, time) {
  validateDate(date);

  if (!TIME_RE.test(time)) {
    throw new Error("ساعت شروع یا پایان معتبر نیست.");
  }

  return new Date(`${date}T${time}:00+03:30`).toISOString();
}

function getPeriod(date) {
  const { year, month } = validateDate(date);

  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

function getShiftTimestamps(workDate, startTime, endTime) {
  const startAt = getIranTimestamp(workDate, startTime);
  let endAt = getIranTimestamp(workDate, endTime);

  // اگر ساعت پایان کوچک‌تر یا مساوی شروع باشد،
  // پایان شیفت متعلق به روز بعد است.
  if (new Date(endAt) <= new Date(startAt)) {
    endAt = new Date(
      new Date(endAt).getTime() + 24 * 60 * 60 * 1000
    ).toISOString();
  }

  const duration =
    new Date(endAt).getTime() - new Date(startAt).getTime();

  if (duration > 24 * 60 * 60 * 1000) {
    throw new Error("مدت شیفت نمی‌تواند بیشتر از ۲۴ ساعت باشد.");
  }

  return {
    actualStartAt: startAt,
    actualEndAt: endAt,
  };
}

async function getOrCreateReport(
  supabase,
  userId,
  projectId,
  workDate
) {
  const period = getPeriod(workDate);

  let { data: report, error } = await supabase
    .from("guard_work_reports")
    .select("id, status, period_start, period_end")
    .eq("project_id", projectId)
    .eq("period_start", period.start)
    .maybeSingle();

  if (error) {
    throw new Error("دریافت گزارش ماهانه انجام نشد.");
  }

  if (!report) {
    const created = await supabase
      .from("guard_work_reports")
      .insert({
        project_id: projectId,
        period_start: period.start,
        period_end: period.end,
        created_by: userId,
        status: "draft",
      })
      .select("id, status, period_start, period_end")
      .single();

    if (created.error) {
      const retry = await supabase
        .from("guard_work_reports")
        .select("id, status, period_start, period_end")
        .eq("project_id", projectId)
        .eq("period_start", period.start)
        .maybeSingle();

      if (retry.error || !retry.data) {
        throw new Error("ایجاد گزارش ماهانه انجام نشد.");
      }

      report = retry.data;
    } else {
      report = created.data;
    }
  }

  if (!["draft", "returned"].includes(report.status)) {
    throw new Error(
      "این گزارش ارسال شده و امکان ویرایش آن وجود ندارد."
    );
  }

  return report;
}

export async function saveGuardWorkEntryAction(formData) {
  const { supabase, user, projectId } =
    await getSupervisorContext();

  const guardId = String(
    formData.get("guard_id") || ""
  ).trim();

  const workDate = String(
    formData.get("work_date") || ""
  ).trim();

  const requestedStatus = String(
    formData.get("attendance_status") || "present"
  ).trim();

  const shiftName = String(
    formData.get("shift_name") || ""
  ).trim().slice(0, 80);

  const startTime = String(
    formData.get("actual_start") || ""
  ).trim();

  const endTime = String(
    formData.get("actual_end") || ""
  ).trim();

  const overtimeRaw = String(
    formData.get("overtime_minutes") || "0"
  ).trim();

  const note = String(
    formData.get("note") || ""
  ).trim().slice(0, 1000);

  if (!UUID_RE.test(guardId)) {
    throw new Error("نگهبان انتخاب‌شده معتبر نیست.");
  }

  validateDate(workDate);

  const allowedStatuses = [
    "present",
    "absent",
    "leave",
    "rest",
    "off",
  ];

  if (!allowedStatuses.includes(requestedStatus)) {
    throw new Error("وضعیت کارکرد معتبر نیست.");
  }

  // دیتابیس مقدار off را برای استراحت می‌پذیرد.
  const attendanceStatus =
    requestedStatus === "rest"
      ? "off"
      : requestedStatus;

  const overtimeMinutes = Number(overtimeRaw);

  if (
    !Number.isInteger(overtimeMinutes) ||
    overtimeMinutes < 0 ||
    overtimeMinutes > 1440
  ) {
    throw new Error(
      "اضافه‌کاری باید عددی بین صفر تا ۱۴۴۰ دقیقه باشد."
    );
  }

  const report = await getOrCreateReport(
    supabase,
    user.id,
    projectId,
    workDate
  );

  let actualStartAt = null;
  let actualEndAt = null;

  if (attendanceStatus === "present") {
    const timestamps = getShiftTimestamps(
      workDate,
      startTime,
      endTime
    );

    actualStartAt = timestamps.actualStartAt;
    actualEndAt = timestamps.actualEndAt;
  }

  const { error } = await supabase
    .from("guard_work_entries")
    .upsert(
      {
        report_id: report.id,
        guard_id: guardId,
        work_date: workDate,
        attendance_status: attendanceStatus,
        shift_name: shiftName || null,
        actual_start_at: actualStartAt,
        actual_end_at: actualEndAt,
        overtime_minutes:
          attendanceStatus === "present"
            ? overtimeMinutes
            : 0,
        note: note || null,
      },
      {
        onConflict: "report_id,guard_id,work_date",
      }
    );

  if (error) {
    throw new Error(
      "ثبت کارکرد انجام نشد؛ تخصیص نگهبان و وضعیت گزارش را بررسی کنید."
    );
  }

  revalidatePath("/dashboard/guard-supervisor/work");

  redirect("/dashboard/guard-supervisor/work");
}

export async function submitGuardWorkReportAction(formData) {
  const { supabase, projectId } =
    await getSupervisorContext();

  const reportId = String(
    formData.get("report_id") || ""
  ).trim();

  if (!UUID_RE.test(reportId)) {
    throw new Error("شناسه گزارش معتبر نیست.");
  }

  const { data: report, error: reportError } = await supabase
    .from("guard_work_reports")
    .select("id, project_id, status")
    .eq("id", reportId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (
    reportError ||
    !report ||
    !["draft", "returned"].includes(report.status)
  ) {
    throw new Error("گزارش برای ارسال در دسترس نیست.");
  }

  const { error } = await supabase.rpc(
    "submit_guard_work_report",
    {
      p_report_id: reportId,
    }
  );

  if (error) {
    throw new Error(
      error.message || "ارسال گزارش انجام نشد."
    );
  }

  revalidatePath("/dashboard/guard-supervisor/work");
  revalidatePath("/dashboard/guard-work-reports");

  redirect("/dashboard/guard-supervisor/work");
}
