import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../lib/supabase/server";
import { logoutAction } from "../dashboard/actions";
import {
  ShieldCheck,
  ArrowRight,
  FileText,
  Clock3,
  UserRound,
  ClipboardList,
} from "lucide-react";
import { approveReport, returnReport } from "./actions";

export const instant = false;

const reviewLabels = {
  pending: "در انتظار بررسی مدیرعامل",
  approved: "تأیید شده",
  returned: "برگشت برای اصلاح",
};

export default async function ReportsPage({ searchParams }) {
  await connection();

  const params = await searchParams;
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

  if (!profile || !profile.is_active) redirect("/login");

  if (!["ceo", "admin"].includes(profile.role)) {
    redirect("/dashboard");
  }

  const isCEO = profile.role === "ceo";
  const backHref = isCEO ? "/dashboard" : "/dashboard/admin";

  const { data: reports, error } = await supabase
    .from("command_reports")
    .select(`
      id,
      report_text,
      result,
      created_at,
      submitted_by,
      review_status,
      review_note,
      commands (
        id,
        title
      )
    `)
    .order("created_at", { ascending: false });

  return (
    <main dir="rtl" className="min-h-screen bg-[#101827] text-slate-200">
      <header className="border-b border-white/10 bg-[#111d2e]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <FileText size={23} />
            </div>
            <div>
              <h1 className="font-black text-white">گزارش‌های کاری</h1>
              <p className="mt-1 text-xs text-slate-500">
                {isCEO
                  ? "مرکز بررسی گزارش‌های سازمان"
                  : "مشاهده گزارش‌های کاری سازمان"}
              </p>
            </div>
          </div>

          <form action={logoutAction}>
            <button className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs text-red-300">
              خروج
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-7">
        <Link
          href={backHref}
          className="mb-6 inline-flex items-center gap-2 text-sm text-cyan-300"
        >
          <ArrowRight size={17} />
          {isCEO ? "بازگشت به پنل مدیرعامل" : "بازگشت به پنل ادمین"}
        </Link>

        {isCEO && params?.success === "approved" && (
          <div className="mb-4 rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-300">
            گزارش با موفقیت تأیید شد.
          </div>
        )}

        {isCEO && params?.success === "returned" && (
          <div className="mb-4 rounded-xl bg-amber-500/10 p-4 text-sm text-amber-300">
            گزارش برای اصلاح به سرپرست شیفت برگشت داده شد.
          </div>
        )}

        {isCEO && params?.error && (
          <div className="mb-4 rounded-xl bg-red-500/10 p-4 text-sm text-red-300">
            عملیات انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید.
          </div>
        )}

        <section className="mb-6 rounded-2xl border border-cyan-400/10 bg-[#1B293C] p-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="text-cyan-300" size={25} />
            <div>
              <h2 className="font-black text-white">
                گزارش‌های ارسال‌شده توسط سرپرست شیفت
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                تعداد گزارش‌ها: {reports?.length || 0}
              </p>
              {!isCEO && (
                <p className="mt-2 text-xs text-amber-300">
                  دسترسی ادمین در این بخش فقط برای مشاهده گزارش‌ها است.
                </p>
              )}
            </div>
          </div>
        </section>

        {error ? (
          <div className="rounded-2xl border border-red-400/20 bg-red-400/10 p-5 text-sm text-red-300">
            دریافت گزارش‌ها با خطا مواجه شد: {error.message}
          </div>
        ) : !reports?.length ? (
          <div className="rounded-2xl border border-white/10 bg-[#1B293C] p-10 text-center">
            <FileText className="mx-auto mb-4 text-slate-500" size={35} />
            <p className="font-bold text-white">
              هنوز گزارشی ثبت نشده است.
            </p>
            <p className="mt-2 text-xs text-slate-500">
              پس از ارسال گزارش توسط سرپرست شیفت، گزارش در این بخش نمایش داده می‌شود.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => {
              const command = Array.isArray(report.commands)
                ? report.commands[0]
                : report.commands;

              const status = report.review_status || "pending";

              return (
                <article
                  key={report.id}
                  className="rounded-2xl border border-white/10 bg-[#1B293C] p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-cyan-300">
                      <ClipboardList size={18} />
                      <span className="text-sm font-bold">
                        {command?.title || "دستور سازمانی"}
                      </span>
                    </div>

                    <span className="flex items-center gap-2 text-[11px] text-slate-500">
                      <Clock3 size={14} />
                      {new Date(report.created_at).toLocaleString("fa-IR")}
                    </span>
                  </div>

                  <div className="mb-4 rounded-xl bg-[#101827] p-4">
                    <p className="mb-2 text-xs font-bold text-slate-400">
                      متن گزارش
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-8 text-slate-200">
                      {report.report_text}
                    </p>
                  </div>

                  {report.result && (
                    <div className="mb-4 rounded-xl border border-emerald-400/10 bg-emerald-400/[0.05] p-4">
                      <p className="mb-2 text-xs font-bold text-emerald-300">
                        نتیجه اقدامات
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-8 text-slate-300">
                        {report.result}
                      </p>
                    </div>
                  )}

                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">
                      وضعیت: {reviewLabels[status] || status}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-slate-500">
                      <UserRound size={15} />
                      شناسه ثبت‌کننده: {report.submitted_by.slice(0, 8)}
                    </span>
                  </div>

                  {status === "returned" && report.review_note && (
                    <div className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4">
                      <p className="mb-2 text-xs font-bold text-amber-300">
                        توضیح مدیرعامل برای اصلاح
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-7 text-amber-100">
                        {report.review_note}
                      </p>
                    </div>
                  )}

                  {isCEO && status === "pending" && (
                    <div className="mt-5 grid gap-3 border-t border-white/10 pt-5">
                      <form action={approveReport}>
                        <input
                          type="hidden"
                          name="report_id"
                          value={report.id}
                        />
                        <input
                          type="hidden"
                          name="command_id"
                          value={command?.id || ""}
                        />
                        <button
                          type="submit"
                          className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white"
                        >
                          تأیید گزارش
                        </button>
                      </form>

                      <form action={returnReport} className="space-y-3">
                        <input
                          type="hidden"
                          name="report_id"
                          value={report.id}
                        />
                        <input
                          type="hidden"
                          name="command_id"
                          value={command?.id || ""}
                        />
                        <textarea
                          name="review_note"
                          required
                          rows={3}
                          placeholder="علت برگشت گزارش و موارد موردنیاز برای اصلاح را بنویسید..."
                          className="w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-sm text-white outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm font-bold text-amber-300"
                        >
                          برگشت گزارش برای اصلاح
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
