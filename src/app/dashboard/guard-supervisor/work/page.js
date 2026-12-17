
import { createClient } from "../../../../lib/supabase/server";
import {
  saveGuardWorkEntryAction,
  submitGuardWorkReportAction,
} from "./actions";
import JalaliDatePicker from "./JalaliDatePicker";


export const instant = false;

const STATUS_LABELS = {
  draft: "پیش‌نویس",
  submitted: "ارسال‌شده",
  approved: "تأییدشده",
  returned: "بازگشت برای اصلاح",
};

const ATTENDANCE_LABELS = {
  present: "حاضر",
  absent: "غایب",
  leave: "مرخصی",
  rest: "استراحت",
  off: "استراحت",
};

function getTehranDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getPeriodBounds(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  return {
    periodStart: `${month}-01`,
    periodEnd: `${month}-${String(lastDay).padStart(2, "0")}`,
    startTimestamp: `${month}-01T00:00:00+03:30`,
    endTimestamp: `${month}-${String(lastDay).padStart(2, "0")}T23:59:59+03:30`,
  };
}

function formatTime(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(`${value}T12:00:00+03:30`));
}

export default async function GuardWorkPage({ searchParams }) {
  const params = await searchParams;
  const today = getTehranDate();
  const requestedMonth =
    typeof params?.month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month)
      ? params.month
      : today.slice(0, 7);

  const {
    periodStart,
    periodEnd,
    startTimestamp,
    endTimestamp,
  } = getPeriodBounds(requestedMonth);

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return (
      <main dir="rtl" className="mx-auto max-w-5xl p-4">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          برای مشاهده این صفحه ابتدا وارد حساب کاربری شوید.
        </div>
      </main>
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "guard_supervisor" ||
    !profile.is_active
  ) {
    return (
      <main dir="rtl" className="mx-auto max-w-5xl p-4">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          دسترسی به بخش ثبت کارکرد برای این حساب مجاز نیست.
        </div>
      </main>
    );
  }

  const { data: supervisorAccount, error: accountError } = await supabase
    .from("guard_supervisor_accounts")
    .select("project_id")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (accountError || !supervisorAccount?.project_id) {
    return (
      <main dir="rtl" className="mx-auto max-w-5xl p-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
          برای حساب سرپرست، پروژه فعالی ثبت نشده است.
        </div>
      </main>
    );
  }

  const projectId = supervisorAccount.project_id;

  const { data: project } = await supabase
    .from("projects")
    .select("id, project_name")
    .eq("id", projectId)
    .maybeSingle();

  const { data: report } = await supabase
    .from("guard_work_reports")
    .select(
      "id, project_id, period_start, period_end, status, submitted_at, reviewed_at, review_note"
    )
    .eq("project_id", projectId)
    .eq("period_start", periodStart)
    .maybeSingle();

  const { data: assignments, error: assignmentsError } = await supabase
    .from("guard_assignments")
    .select(
      "guard_id, start_at, end_at, guards!guard_assignments_guard_id_fkey(id, full_name, personnel_code, is_active)"
    )
    .eq("project_id", projectId)
    .lte("start_at", endTimestamp)
    .or(`end_at.is.null,end_at.gte.${startTimestamp}`);

  const guardsMap = new Map();

  for (const assignment of assignments || []) {
    const guard = assignment.guards;

    if (guard?.id && guard.is_active) {
      guardsMap.set(guard.id, guard);
    }
  }

  const guards = Array.from(guardsMap.values()).sort((a, b) =>
    (a.full_name || "").localeCompare(b.full_name || "", "fa")
  );

  let entries = [];

  if (report?.id) {
    const { data: entryData } = await supabase
      .from("guard_work_entries")
      .select(
        "id, guard_id, work_date, attendance_status, shift_name, actual_start_at, actual_end_at, overtime_minutes, note, guards!guard_work_entries_guard_id_fkey(id, full_name, personnel_code)"
      )
      .eq("report_id", report.id)
      .gte("work_date", periodStart)
      .lte("work_date", periodEnd)
      .order("work_date", { ascending: false });

    entries = entryData || [];
  }

  const editable = !report || ["draft", "returned"].includes(report.status);

  return (
    <main dir="rtl" className="mx-auto max-w-6xl space-y-6 p-4 pb-12 text-gray-800">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">ثبت کارکرد نگهبانان</h1>
        <p className="text-sm text-gray-500">
          پروژه: {project?.project_name || "نامشخص"}
        </p>
      </header>

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <form method="GET" className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <label htmlFor="month" className="mb-2 block text-sm font-medium">
              دوره گزارش
            </label>
            <input
              id="month"
              name="month"
              type="month"
              defaultValue={requestedMonth}
              className="w-full rounded-lg border border-gray-300 p-3"
              required
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-gray-800 px-5 py-3 text-white hover:bg-gray-700"
          >
            نمایش دوره
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">وضعیت گزارش ماهانه</h2>

          <span
            className={`rounded-full px-3 py-1 text-sm ${
              report?.status === "approved"
                ? "bg-green-100 text-green-700"
                : report?.status === "returned"
                  ? "bg-amber-100 text-amber-800"
                  : report?.status === "submitted"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-gray-100 text-gray-700"
            }`}
          >
            {report ? STATUS_LABELS[report.status] || report.status : "ایجاد نشده"}
          </span>
        </div>

        <p className="text-sm text-gray-600">
          دوره انتخاب‌شده: {formatDate(periodStart)} تا {formatDate(periodEnd)}
        </p>

        {report?.review_note && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="mb-1 text-sm font-bold text-amber-900">
              یادداشت بررسی گزارش
            </p>
            <p className="text-sm text-amber-800">{report.review_note}</p>
          </div>
        )}
      </section>

      {editable && (
        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-4 text-lg font-bold">ثبت کارکرد روزانه</h2>

          {assignmentsError && (
            <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              دریافت فهرست نگهبانان با خطا مواجه شد.
            </p>
          )}

          {guards.length === 0 ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              برای این پروژه در دوره انتخاب‌شده نگهبان فعال تخصیص‌یافته‌ای پیدا نشد.
            </p>
          ) : (
            <form action={saveGuardWorkEntryAction} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  نگهبان
                </label>
                <select
                  name="guard_id"
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white p-3"
                  defaultValue=""
                >
                  <option value="" disabled>
                    انتخاب نگهبان
                  </option>
                  {guards.map((guard) => (
                    <option key={guard.id} value={guard.id}>
                      {guard.full_name}
                      {guard.personnel_code
                        ? ` - ${guard.personnel_code}`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  تاریخ کارکرد
                </label>
                <JalaliDatePicker
                  name="work_date"
                  min={periodStart}
                  max={periodEnd}
                  value={
                    today.slice(0, 7) === requestedMonth
                      ? today
                      : periodStart
                  }
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  وضعیت حضور
                </label>
                <select
                  name="attendance_status"
                  required
                  defaultValue="present"
                  className="w-full rounded-lg border border-gray-300 bg-white p-3"
                >
                  <option value="present">حاضر</option>
                  <option value="absent">غایب</option>
                  <option value="leave">مرخصی</option>
                  <option value="rest">استراحت</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  نام شیفت
                </label>
                <input
                  type="text"
                  name="shift_name"
                  placeholder="مثلاً روزکار، شب‌کار یا ۲۴ ساعته"
                  className="w-full rounded-lg border border-gray-300 p-3"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    ساعت شروع واقعی
                  </label>
                  <input
                    type="time"
                    name="actual_start"
                    className="w-full rounded-lg border border-gray-300 p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    ساعت پایان واقعی
                  </label>
                  <input
                    type="time"
                    name="actual_end"
                    className="w-full rounded-lg border border-gray-300 p-3"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  اضافه‌کاری (دقیقه)
                </label>
                <input
                  type="number"
                  name="overtime_minutes"
                  min="0"
                  step="1"
                  defaultValue="0"
                  className="w-full rounded-lg border border-gray-300 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  توضیحات
                </label>
                <textarea
                  name="note"
                  rows={3}
                  placeholder="توضیحات تکمیلی درباره کارکرد..."
                  className="w-full rounded-lg border border-gray-300 p-3"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-blue-700 px-5 py-3 font-medium text-white hover:bg-blue-800"
              >
                ذخیره کارکرد روزانه
              </button>
            </form>
          )}
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">
          سوابق ثبت‌شده این ماه
        </h2>

        {entries.length === 0 ? (
          <p className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-500">
            هنوز کارکردی برای این دوره ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] border-collapse text-sm">
              <thead>
                <tr className="bg-gray-100 text-right">
                  <th className="p-3">تاریخ</th>
                  <th className="p-3">نگهبان</th>
                  <th className="p-3">وضعیت</th>
                  <th className="p-3">شیفت</th>
                  <th className="p-3">شروع</th>
                  <th className="p-3">پایان</th>
                  <th className="p-3">اضافه‌کاری</th>
                  <th className="p-3">توضیحات</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-gray-100">
                    <td className="p-3">{formatDate(entry.work_date)}</td>
                    <td className="p-3">
                      {entry.guards?.full_name || "نامشخص"}
                    </td>
                    <td className="p-3">
                      {ATTENDANCE_LABELS[entry.attendance_status] ||
                        entry.attendance_status}
                    </td>
                    <td className="p-3">{entry.shift_name || "—"}</td>
                    <td className="p-3">{formatTime(entry.actual_start_at)}</td>
                    <td className="p-3">{formatTime(entry.actual_end_at)}</td>
                    <td className="p-3">
                      {entry.overtime_minutes || 0} دقیقه
                    </td>
                    <td className="max-w-48 whitespace-normal p-3">
                      {entry.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editable && report?.id && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <h2 className="mb-2 font-bold text-blue-900">
            ارسال گزارش برای بررسی سرپرست شیفت
          </h2>
          <p className="mb-4 text-sm text-blue-800">
            پس از ارسال، گزارش برای مدیرعامل و سرپرست شیفت قابل مشاهده می‌شود. بررسی عادی با سرپرست شیفت است و پس از تأیید، گزارش برای حسابدار ارسال می‌شود. تا زمان بازگشت گزارش برای اصلاح، امکان ویرایش وجود ندارد.
          </p>

          <form action={submitGuardWorkReportAction}>
            <input type="hidden" name="report_id" value={report.id} />
            <button
              type="submit"
              className="w-full rounded-lg bg-green-700 px-5 py-3 font-medium text-white hover:bg-green-800"
            >
              ارسال گزارش ماهانه
            </button>
          </form>
        </section>
      )}

      {!editable && (
        <section className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
          این گزارش در وضعیت «{STATUS_LABELS[report.status] || report.status}» است
          و در حال حاضر امکان ویرایش آن وجود ندارد.
        </section>
      )}
    </main>
  );
}
