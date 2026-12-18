import Link from "next/link";
import { createClient } from "../../../../lib/supabase/server";
import { redirect } from "next/navigation";

export const instant = false;

const ATTENDANCE_LABELS = {
  present: "حاضر",
  absent: "غایب",
  leave: "مرخصی",
  rest: "استراحت",
  off: "استراحت",
};

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${value}T12:00:00+03:30`));
}

function formatDateTime(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function AccountantWorkReportsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    profile.role !== "accountant" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const {
    data: reports,
    error: reportsError,
  } = await supabase
    .from("guard_work_reports")
    .select(`
      id,
      project_id,
      period_start,
      period_end,
      status,
      submitted_at,
      reviewed_at,
      reviewed_by,
      review_note,
      approval_role,
      approval_path,
      routed_to_accountant_at,
      projects (
        project_name
      ),
      reviewer:profiles!guard_work_reports_reviewed_by_fkey (
        full_name
      )
    `)
    .eq("status", "approved")
    .order("reviewed_at", { ascending: false });

  const reportList = reports || [];

  let entries = [];
  let entriesError = null;

  if (reportList.length > 0) {
    const result = await supabase
      .from("guard_work_entries")
      .select(`
        id,
        report_id,
        guard_id,
        work_date,
        attendance_status,
        shift_name,
        actual_start_at,
        actual_end_at,
        overtime_minutes,
        note,
        guards!guard_work_entries_guard_id_fkey (
          full_name,
          personnel_code
        )
      `)
      .in(
        "report_id",
        reportList.map((report) => report.id)
      )
      .order("work_date", { ascending: true });

    entries = result.data || [];
    entriesError = result.error;
  }

  const entriesByReport = new Map();

  for (const entry of entries) {
    const current = entriesByReport.get(entry.report_id) || [];
    current.push(entry);
    entriesByReport.set(entry.report_id, current);
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-slate-950 p-4 pb-12 text-white"
    >
      <div className="mx-auto max-w-6xl space-y-6">

        <header className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <Link
            href="/dashboard/accountant"
            className="mb-4 inline-block text-sm text-sky-400 hover:text-sky-300"
          >
            ← بازگشت به پنل حسابداری
          </Link>

          <h1 className="text-xl font-bold">
            گزارش کارکرد تأییدشده نگهبانان
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            مشاهده گزارش‌هایی که توسط مدیر شیفت یا مدیرعامل تأیید شده‌اند.
          </p>

          <p className="mt-2 text-sm text-slate-500">
            حسابدار: {profile.full_name}
          </p>
        </header>

        <section className="rounded-2xl border border-emerald-900 bg-emerald-950/30 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-emerald-300">
                تعداد گزارش‌های تأییدشده
              </p>

              <p className="mt-1 text-3xl font-bold tabular-nums">
                {reportList.length.toLocaleString("fa-IR")}
              </p>
            </div>

            <span className="rounded-xl bg-emerald-900/60 px-4 py-2 text-sm text-emerald-200">
              آماده بررسی حسابداری
            </span>
          </div>
        </section>

        {reportsError && (
          <section className="rounded-xl border border-red-800 bg-red-950/40 p-4 text-sm text-red-300">
            دریافت گزارش‌ها با خطا مواجه شد.
            <p className="mt-2 text-xs text-red-400">
              {reportsError.message}
            </p>
          </section>
        )}

        {!reportsError && reportList.length === 0 && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
            <h2 className="font-bold">
              هنوز گزارش تأییدشده‌ای دریافت نشده است.
            </h2>

            <p className="mt-3 text-sm text-slate-400">
              پس از ثبت گزارش توسط سرپرست و تأیید آن توسط مدیر شیفت،
              گزارش در این قسمت نمایش داده خواهد شد.
            </p>
          </section>
        )}

        {entriesError && !reportsError && (
          <section className="rounded-xl border border-amber-800 bg-amber-950/40 p-4 text-sm text-amber-300">
            دریافت ریزکارکرد گزارش‌ها با خطا مواجه شد.
            <p className="mt-2 text-xs text-amber-400">
              {entriesError.message}
            </p>
          </section>
        )}

        {!reportsError && reportList.map((report) => {
          const reportEntries = entriesByReport.get(report.id) || [];

          const totalOvertime = reportEntries.reduce(
            (sum, entry) => sum + (entry.overtime_minutes || 0),
            0
          );

          return (
            <section
              key={report.id}
              className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
            >
              <div className="border-b border-slate-800 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">
                      {report.projects?.project_name || "پروژه نامشخص"}
                    </h2>

                    <p className="mt-2 text-sm text-slate-400">
                      دوره:{" "}
                      {formatDate(report.period_start)}
                      {" "}تا{" "}
                      {formatDate(report.period_end)}
                    </p>
                  </div>

                  <span className="rounded-lg bg-emerald-900/60 px-3 py-2 text-sm text-emerald-300">
                    تأییدشده
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl bg-slate-800/70 p-3">
                    <p className="text-slate-400">تأییدکننده</p>
                    <p className="mt-1 font-medium">
                      {report.reviewer?.full_name || "نامشخص"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-800/70 p-3">
                    <p className="text-slate-400">تاریخ تأیید</p>
                    <p className="mt-1 font-medium">
                      {formatDateTime(report.reviewed_at)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-800/70 p-3">
                    <p className="text-slate-400">مسیر تأیید</p>
                    <p className="mt-1 font-medium">
                      {report.approval_path === "normal"
                        ? "تأیید عادی مدیر شیفت"
                        : report.approval_path === "emergency"
                          ? "تأیید اضطراری مدیرعامل"
                          : "نامشخص"}
                    </p>
                  </div>
                </div>

                {report.review_note && (
                  <div className="mt-3 rounded-xl bg-slate-800/70 p-3 text-sm">
                    <p className="text-slate-400">یادداشت تأیید</p>
                    <p className="mt-1">{report.review_note}</p>
                  </div>
                )}
              </div>

              <div className="p-5">
                <div className="mb-4 flex flex-wrap gap-4 text-sm">
                  <span className="text-slate-300">
                    تعداد ردیف‌های کارکرد:{" "}
                    <strong className="text-white">
                      {reportEntries.length.toLocaleString("fa-IR")}
                    </strong>
                  </span>

                  <span className="text-slate-300">
                    مجموع اضافه‌کاری:{" "}
                    <strong className="text-white">
                      {totalOvertime.toLocaleString("fa-IR")} دقیقه
                    </strong>
                  </span>
                </div>

                {entriesError ? (
                  <p className="rounded-xl bg-amber-950/40 p-4 text-center text-sm text-amber-300">
                    جزئیات این گزارش به دلیل خطای دریافت اطلاعات قابل نمایش نیست.
                  </p>
                ) : reportEntries.length === 0 ? (
                  <p className="rounded-xl bg-slate-800 p-4 text-center text-sm text-slate-400">
                    برای این گزارش ریزکارکردی پیدا نشد.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-800 text-right text-slate-300">
                          <th className="p-3">تاریخ</th>
                          <th className="p-3">نام نگهبان</th>
                          <th className="p-3">کد پرسنلی</th>
                          <th className="p-3">وضعیت حضور</th>
                          <th className="p-3">شیفت</th>
                          <th className="p-3">شروع</th>
                          <th className="p-3">پایان</th>
                          <th className="p-3">اضافه‌کاری</th>
                          <th className="p-3">توضیحات</th>
                        </tr>
                      </thead>

                      <tbody>
                        {reportEntries.map((entry) => (
                          <tr
                            key={entry.id}
                            className="border-b border-slate-800"
                          >
                            <td className="whitespace-nowrap p-3">
                              {formatDate(entry.work_date)}
                            </td>

                            <td className="p-3">
                              {entry.guards?.full_name || "نامشخص"}
                            </td>

                            <td className="p-3">
                              {entry.guards?.personnel_code || "—"}
                            </td>

                            <td className="p-3">
                              {ATTENDANCE_LABELS[entry.attendance_status] ||
                                entry.attendance_status ||
                                "—"}
                            </td>

                            <td className="p-3">
                              {entry.shift_name || "—"}
                            </td>

                            <td className="whitespace-nowrap p-3">
                              {formatDateTime(entry.actual_start_at)}
                            </td>

                            <td className="whitespace-nowrap p-3">
                              {formatDateTime(entry.actual_end_at)}
                            </td>

                            <td className="whitespace-nowrap p-3">
                              {(entry.overtime_minutes || 0).toLocaleString("fa-IR")}
                              {" "}دقیقه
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
              </div>
            </section>
          );
        })}

        <footer className="text-center text-xs text-slate-500">
          اطلاعات این صفحه فقط برای مشاهده حسابدار است.
        </footer>

      </div>
    </main>
  );
}