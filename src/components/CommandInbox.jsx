import { createClient } from "../lib/supabase/server";

const priorityLabels = {
  low: "کم",
  normal: "عادی",
  high: "زیاد",
  urgent: "فوری",
};

const statusLabels = {
  pending: "در انتظار انجام",
  in_progress: "در حال انجام",
  submitted: "ارسال گزارش",
  completed: "تکمیل‌شده",
  approved: "تأییدشده",
  rejected: "ردشده",
  cancelled: "لغوشده",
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

export default async function CommandInbox({ userId }) {
  const supabase = await createClient();

  const { data: commands, error } = await supabase
    .from("commands")
    .select("id, title, description, priority, status, due_at, created_at")
    .eq("assigned_to", userId)
    .order("created_at", { ascending: false });

  return (
    <section
      dir="rtl"
      className="space-y-4 rounded-2xl border border-amber-400/20 bg-[#1B293C] p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">
          دستورات ارجاع‌شده
        </h2>

        {!error && (
          <span className="rounded-lg bg-white/5 px-3 py-1 text-xs text-slate-300">
            {(commands || []).length} دستور
          </span>
        )}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4">
          <p className="font-bold text-red-300">
            دریافت دستورات با خطا مواجه شد.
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
          {commands.map((command) => (
            <article
              key={command.id}
              className="space-y-3 rounded-xl border border-white/10 bg-[#101827] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-white">
                  {command.title}
                </h3>

                <span className="rounded-lg bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
                  {priorityLabels[command.priority] || command.priority || "عادی"}
                </span>
              </div>

              <p className="whitespace-pre-wrap text-sm leading-8 text-slate-300">
                {command.description}
              </p>

              <div className="grid gap-2 border-t border-white/10 pt-3 text-xs text-slate-400 sm:grid-cols-2">
                <p>
                  وضعیت:{" "}
                  {statusLabels[command.status] || command.status || "نامشخص"}
                </p>

                <p>
                  مهلت انجام: {formatDate(command.due_at)}
                </p>

                <p className="sm:col-span-2">
                  تاریخ ارجاع: {formatDate(command.created_at)}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
