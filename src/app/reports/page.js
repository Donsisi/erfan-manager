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

export const instant = false;

export default async function ReportsPage() {
  await connection();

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
  if (profile.role !== "ceo") redirect("/dashboard");

  const { data: reports, error } = await supabase
    .from("command_reports")
    .select(`
      id,
      report_text,
      result,
      created_at,
      submitted_by,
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
                مرکز بررسی گزارش‌های سازمان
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
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm text-cyan-300"
        >
          <ArrowRight size={17} />
          بازگشت به پنل مدیرعامل
        </Link>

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
            {reports.map((report) => (
              <article
                key={report.id}
                className="rounded-2xl border border-white/10 bg-[#1B293C] p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-cyan-300">
                    <ClipboardList size={18} />
                    <span className="text-sm font-bold">
                      {report.commands?.title || "دستور سازمانی"}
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
                  <div className="rounded-xl border border-emerald-400/10 bg-emerald-400/[0.05] p-4">
                    <p className="mb-2 text-xs font-bold text-emerald-300">
                      نتیجه اقدامات
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-8 text-slate-300">
                      {report.result}
                    </p>
                  </div>
                )}

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <UserRound size={15} />
                  شناسه ثبت‌کننده: {report.submitted_by.slice(0, 8)}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
