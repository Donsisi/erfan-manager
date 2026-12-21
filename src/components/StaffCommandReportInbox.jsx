import { createClient } from "../lib/supabase/server";
import StaffCommandReportForm from "./StaffCommandReportForm";

const priorityLabels = {
  low: "کم",
  normal: "عادی",
  high: "زیاد",
  urgent: "فوری",
};

const statusLabels = {
  new: "جدید",
  referred: "ارجاع‌شده",
  pending: "در انتظار انجام",
  in_progress: "در حال انجام",
  returned: "برگشت برای اصلاح",
  submitted: "گزارش ارسال‌شده",
  completed: "تکمیل‌شده",
  approved: "تأییدشده",
  rejected: "ردشده",
  cancelled: "لغوشده",
};

const reportStatusLabels = {
  pending: "در انتظار بررسی مدیرعامل",
  approved: "تأییدشده توسط مدیرعامل",
  returned: "برگشت برای اصلاح",
};

function formatDate(value) {
  if (!value) return "تعیین نشده";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "نامشخص";

  return date.toLocaleString("fa-IR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

export default async function StaffCommandReportInbox({ userId }) {
  const supabase = await createClient();

  const [
    { data: commands, error: commandsError },
    { data: reports, error: reportsError },
  ] = await Promise.all([
    supabase
      .from("commands")
      .select("id, title, description, priority, status, due_at, created_at")
      .eq("assigned_to", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("command_reports")
      .select(
        "id, command_id, report_text, result, review_status, review_note, created_at"
      )
      .eq("submitted_by", userId)
      .order("created_at", { ascending: false }),
  ]);

  const latestReports = new Map();

  for (const report of reports || []) {
    if (!latestReports.has(report.command_id)) {
      latestReports.set(report.command_id, report);
    }
  }

  return (
    <section
      dir="rtl"
      className="space-y-4 rounded-2xl border border-amber-400/20 bg-[#1B293C] p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">
          دستورات ارجاع‌شده و گزارش انجام کار
        </h2>

        {!commandsError && (
          <span className="rounded-lg bg-white/5 px-3 py-1 text-xs text-slate-300">
            {(commands || []).length} دستور
          </span>
        )}
      </div>

      {commandsError || reportsError ? (
        <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4">
          <p className="font-bold text-red-300">
            دریافت دستورات یا گزارش‌ها با خطا مواجه شد.
          </p>
          <p className="mt-2 text-sm leading-7 text-slate-400">
            لطفاً موضوع را به مدیر سامانه اطلاع دهید.
          </p>
        </div>
      ) : !commands?.length ? (
        <p className="rounded-xl border border-white/10 bg-[#101827] p-4 text-sm leading-7 text-slate-400">
          در حال حاضر دستوری به شما ارجاع نشده است.
        </p>
      ) : (
        <div className="space-y-3">
          {commands.map((command) => {
            const report = latestReports.get(command.id);
            const canSubmit =
              ["new", "referred", "in_progress", "returned"].includes(
                command.status
              ) && (!report || report.review_status === "returned");

            return (
              <article
                key={command.id}
                className="space-y-3 rounded-xl border border-white/10 bg-[#101827] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-white">{command.title}</h3>
                  <span className="rounded-lg bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
                    {priorityLabels[command.priority] ||
                      command.priority ||
                      "عادی"}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm leading-8 text-slate-300">
                  {command.description || "بدون توضیحات"}
                </p>

                <div className="grid gap-2 border-t border-white/10 pt-3 text-xs text-slate-400 sm:grid-cols-2">
                  <p>
                    وضعیت دستور:{" "}
                    {statusLabels[command.status] ||
                      command.status ||
                      "نامشخص"}
                  </p>
                  <p>مهلت انجام: {formatDate(command.due_at)}</p>
                  <p className="sm:col-span-2">
                    تاریخ ارجاع: {formatDate(command.created_at)}
                  </p>
                </div>

                {report && (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-white">
                        آخرین گزارش ارسالی
                      </h4>
                      <span className="text-xs text-amber-300">
                        {reportStatusLabels[report.review_status] ||
                          report.review_status}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                      {report.report_text}
                    </p>

                    {report.result && (
                      <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                        نتیجه: {report.result}
                      </p>
                    )}

                    {report.review_note && (
                      <p className="rounded-lg bg-red-400/5 p-3 text-sm leading-7 text-red-300">
                        توضیح مدیرعامل: {report.review_note}
                      </p>
                    )}

                    <p className="text-xs text-slate-500">
                      تاریخ ارسال: {formatDate(report.created_at)}
                    </p>
                  </div>
                )}

                {canSubmit ? (
                  <StaffCommandReportForm
                    commandId={command.id}
                    report={
                      report?.review_status === "returned" ? report : null
                    }
                  />
                ) : !report ? (
                  <p className="rounded-lg bg-white/5 p-3 text-xs leading-6 text-slate-400">
                    در وضعیت فعلی امکان ارسال گزارش برای این دستور وجود ندارد.
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
