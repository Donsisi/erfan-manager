import { createClient } from "../../../../lib/supabase/server";
import ReviewReportForm from "./ReviewReportForm";

const STATUS_LABELS = {
  submitted: "در انتظار بررسی",
  approved: "تأیید شده",
  returned: "برگشت برای اصلاح",
};

const ACTION_LABELS = {
  submitted: "ارسال برای بررسی",
  resubmitted: "ارسال مجدد",
  approved: "تأیید گزارش",
  returned: "برگشت برای اصلاح",
};

const ATTENDANCE_LABELS = {
  present: "حاضر",
  absent: "غایب",
  leave: "مرخصی",
  rest: "استراحت",
  off: "استراحت",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatTime(value) {
  if (!value) return "—";

  return new Date(value).toLocaleTimeString("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relationOne(value) {
  return Array.isArray(value) ? value[0] || null : value;
}

function ReportCard({ report, entries, events, pending = false }) {
  const project = relationOne(report.projects);
  const supervisor = relationOne(report.supervisor);
  const reviewer = relationOne(report.reviewer);

  return (
    <article className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-white">
            {project?.project_name || "پروژه نامشخص"}
          </h3>
          <p className="mt-2 text-xs text-slate-400">
            دوره: {report.period_start} تا {report.period_end}
          </p>
        </div>

        <span
          className={`rounded-lg px-3 py-1 text-xs font-bold ${
            report.status === "approved"
              ? "bg-emerald-400/10 text-emerald-300"
              : report.status === "returned"
                ? "bg-amber-400/10 text-amber-300"
                : "bg-cyan-400/10 text-cyan-300"
          }`}
        >
          {STATUS_LABELS[report.status] || report.status}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-[#101827] p-4 text-xs sm:grid-cols-2">
        <p className="text-slate-300">
          ثبت‌کننده: {supervisor?.full_name || "نامشخص"}
        </p>
        <p className="text-slate-300">
          زمان ارسال: {formatDate(report.submitted_at)}
        </p>
        {reviewer && (
          <p className="text-slate-300">
            بررسی‌کننده: {reviewer.full_name}
          </p>
        )}
        {report.reviewed_at && (
          <p className="text-slate-300">
            زمان بررسی: {formatDate(report.reviewed_at)}
          </p>
        )}
      </div>

      {report.review_note && (
        <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4">
          <p className="text-sm font-bold text-amber-300">
            توضیح بررسی قبلی
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-300">
            {report.review_note}
          </p>
        </div>
      )}

      <div className="mt-5">
        <h4 className="mb-3 font-bold text-white">
          ریزکارکرد نگهبانان ({entries.length} ردیف)
        </h4>

        {entries.length === 0 ? (
          <p className="rounded-lg bg-[#101827] p-4 text-sm text-slate-400">
            برای این گزارش ریزکارکردی ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[850px] text-right text-xs">
              <thead className="bg-[#101827] text-slate-300">
                <tr>
                  <th className="p-3">تاریخ</th>
                  <th className="p-3">نام نگهبان</th>
                  <th className="p-3">کد پرسنلی</th>
                  <th className="p-3">وضعیت</th>
                  <th className="p-3">شیفت</th>
                  <th className="p-3">شروع</th>
                  <th className="p-3">پایان</th>
                  <th className="p-3">اضافه‌کار (دقیقه)</th>
                  <th className="p-3">توضیحات</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const guard = relationOne(entry.guards);

                  return (
                    <tr
                      key={entry.id}
                      className="border-t border-white/10 text-slate-300"
                    >
                      <td className="p-3">{entry.work_date}</td>
                      <td className="p-3">{guard?.full_name || "—"}</td>
                      <td className="p-3">{guard?.personnel_code || "—"}</td>
                      <td className="p-3">
                        {ATTENDANCE_LABELS[entry.attendance_status] ||
                          entry.attendance_status ||
                          "—"}
                      </td>
                      <td className="p-3">{entry.shift_name || "—"}</td>
                      <td className="p-3">{formatTime(entry.actual_start_at)}</td>
                      <td className="p-3">{formatTime(entry.actual_end_at)}</td>
                      <td className="p-3">{entry.overtime_minutes ?? 0}</td>
                      <td className="whitespace-pre-wrap p-3">
                        {entry.note || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {events.length > 0 && (
        <div className="mt-5">
          <h4 className="mb-3 font-bold text-white">تاریخچه گردش گزارش</h4>
          <ol className="space-y-3 border-r border-white/10 pr-4">
            {events.map((event) => {
              const actor = relationOne(event.actor);

              return (
                <li key={event.id} className="relative">
                  <span className="absolute -right-[21px] top-1 h-2.5 w-2.5 rounded-full bg-cyan-400" />
                  <p className="text-sm font-bold text-cyan-300">
                    {ACTION_LABELS[event.action] || event.action}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {actor?.full_name || "کاربر"} · {event.actor_role || "—"} ·{" "}
                    {formatDate(event.created_at)}
                  </p>
                  {event.reason && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {event.reason}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {pending && (
        <div className="mt-6 border-t border-white/10 pt-5">
          <h4 className="mb-3 font-bold text-white">تصمیم بررسی گزارش</h4>
          <ReviewReportForm reportId={report.id} />
        </div>
      )}
    </article>
  );
}

export default async function ReviewReportsSection({ searchParams }) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "shift_manager" || !profile.is_active) {
    return null;
  }

  const { data: reports, error } = await supabase
    .from("guard_work_reports")
    .select(`
      id,
      project_id,
      period_start,
      period_end,
      status,
      created_by,
      submitted_at,
      reviewed_by,
      reviewed_at,
      review_note,
      approval_role,
      approval_path,
      routed_to_accountant_at,
      projects:projects!guard_work_reports_project_id_fkey(project_name),
      supervisor:profiles!guard_work_reports_created_by_fkey(full_name),
      reviewer:profiles!guard_work_reports_reviewed_by_fkey(full_name)
    `)
    .in("status", ["submitted", "approved", "returned"])
    .order("submitted_at", { ascending: false });

  if (error) {
    console.error("SHIFT MANAGER WORK REPORTS ERROR:", error);

    return (
      <section className="rounded-2xl border border-red-400/20 bg-[#1B293C] p-5 text-sm leading-7 text-red-300">
        دریافت گزارش‌های کارکرد با خطا مواجه شد. لطفاً موضوع را به مدیر سامانه اطلاع دهید.
      </section>
    );
  }

  const allReports = reports || [];
  const pendingReports = allReports.filter(
    (report) => report.status === "submitted"
  );
  const historyReports = allReports.filter((report) =>
    ["approved", "returned"].includes(report.status)
  );

  const reportIds = allReports.map((report) => report.id);

  let entries = [];
  let events = [];

  if (reportIds.length > 0) {
    const [entriesResult, eventsResult] = await Promise.all([
      supabase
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
          guards:guards!guard_work_entries_guard_id_fkey(full_name, personnel_code)
        `)
        .in("report_id", reportIds)
        .order("work_date", { ascending: true }),

      supabase
        .from("guard_work_report_events")
        .select(`
          id,
          report_id,
          actor_id,
          actor_role,
          action,
          from_status,
          to_status,
          reason,
          created_at,
          actor:profiles!guard_work_report_events_actor_id_fkey(full_name)
        `)
        .in("report_id", reportIds)
        .order("created_at", { ascending: true }),
    ]);

    if (entriesResult.error || eventsResult.error) {
      console.error(
        "SHIFT MANAGER WORK REPORT DETAILS ERROR:",
        entriesResult.error || eventsResult.error
      );

      return (
        <section className="rounded-2xl border border-red-400/20 bg-[#1B293C] p-5 text-sm leading-7 text-red-300">
          دریافت جزئیات یا تاریخچه گزارش‌ها با خطا مواجه شد.
        </section>
      );
    }

    entries = entriesResult.data || [];
    events = eventsResult.data || [];
  }

  const entriesByReport = new Map();
  const eventsByReport = new Map();

  for (const entry of entries) {
    const list = entriesByReport.get(entry.report_id) || [];
    list.push(entry);
    entriesByReport.set(entry.report_id, list);
  }

  for (const event of events) {
    const list = eventsByReport.get(event.report_id) || [];
    list.push(event);
    eventsByReport.set(event.report_id, list);
  }

  const params = await searchParams;

  const reviewMessages = {
    approved: "گزارش با موفقیت تأیید شد.",
    returned: "گزارش برای اصلاح به سرپرست نگهبانان برگشت داده شد.",
  };

  const reviewErrors = {
    invalid: "شناسه گزارش معتبر نیست.",
    decision: "تصمیم بررسی معتبر نیست.",
    note: "برای برگشت گزارش، نوشتن توضیح الزامی است.",
    save: "ثبت تصمیم انجام نشد. وضعیت گزارش و دسترسی دیتابیس را بررسی کنید.",
  };

  return (
    <section className="space-y-6 rounded-2xl border border-violet-400/20 bg-[#17243A] p-5">
      <div>
        <h2 className="text-lg font-black text-white">
          بررسی گزارش کارکرد نگهبانان
        </h2>
        <p className="mt-2 text-xs leading-6 text-slate-400">
          گزارش‌های پروژه‌های فعال را بررسی کنید. تأیید یا برگشت گزارش از طریق گردش‌کار ثبت‌شده انجام می‌شود.
        </p>
      </div>

      {reviewMessages[params?.review] && (
        <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
          {reviewMessages[params.review]}
        </p>
      )}

      {reviewErrors[params?.reviewError] && (
        <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
          {reviewErrors[params.reviewError]}
        </p>
      )}

      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-bold text-white">در انتظار بررسی</h3>
          <span className="rounded-lg bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">
            {pendingReports.length} گزارش
          </span>
        </div>

        {pendingReports.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#101827] p-5 text-sm text-slate-400">
            در حال حاضر گزارشی برای بررسی وجود ندارد.
          </p>
        ) : (
          <div className="space-y-4">
            {pendingReports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                entries={entriesByReport.get(report.id) || []}
                events={eventsByReport.get(report.id) || []}
                pending
              />
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-white/10 pt-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-bold text-white">تاریخچه بررسی‌ها</h3>
          <span className="rounded-lg bg-white/5 px-3 py-1 text-xs text-slate-300">
            {historyReports.length} گزارش
          </span>
        </div>

        {historyReports.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#101827] p-5 text-sm text-slate-400">
            هنوز گزارشی تأیید یا برگشت داده نشده است.
          </p>
        ) : (
          <div className="space-y-4">
            {historyReports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                entries={entriesByReport.get(report.id) || []}
                events={eventsByReport.get(report.id) || []}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
