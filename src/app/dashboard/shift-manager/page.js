
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { logActivity } from "../../../lib/activity-log";
import { logoutAction } from "../actions";
import EnableNotifications from "../../../components/EnableNotifications";
import Link from "next/link";
import ReviewReportsSection from "./work-reports/ReviewReportsSection";

import {
  ShieldCheck,
  ClipboardList,
  Send,
  Clock3,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from "lucide-react";

export const instant = false;

async function submitReport(formData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "shift_manager" || !profile.is_active) {
    redirect("/dashboard");
  }

  const commandId = String(formData.get("command_id") || "").trim();
  const reportText = String(formData.get("report_text") || "").trim();
  const result = String(formData.get("result") || "").trim();

  if (!commandId || !reportText) {
    redirect("/dashboard/shift-manager?error=empty");
  }

  const { data: command } = await supabase
    .from("commands")
    .select("id, status")
    .eq("id", commandId)
    .eq("assigned_to", user.id)
    .single();

  if (!command) {
    redirect("/dashboard/shift-manager?error=access");
  }

  const { data: latestReport, error: latestError } = await supabase
    .from("command_reports")
    .select("id, review_status")
    .eq("command_id", commandId)
    .eq("submitted_by", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestError) {
    redirect("/dashboard/shift-manager?error=check");
  }

  if (latestReport && latestReport.review_status !== "returned") {
    redirect("/dashboard/shift-manager?error=already");
  }

  if (!["new", "referred", "in_progress", "returned"].includes(command.status)) {
    redirect("/dashboard/shift-manager?error=status");
  }

  const { data: report, error: insertError } = await supabase
    .from("command_reports")
    .insert({
      command_id: commandId,
      submitted_by: user.id,
      report_text: reportText,
      result: result || null,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("REPORT INSERT ERROR:", insertError);
    redirect("/dashboard/shift-manager?error=save");
  }

  const { error: commandError } = await supabase
    .from("commands")
    .update({ status: "submitted" })
    .eq("id", commandId)
    .eq("assigned_to", user.id);

  if (commandError) {
    console.error("COMMAND STATUS UPDATE ERROR:", commandError);
    redirect("/dashboard/shift-manager?error=command");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "report_submitted",
    description: `گزارش دستور ${commandId} ارسال شد`,
    entityType: "command_report",
    entityId: report.id,
  });

  redirect("/dashboard/shift-manager?sent=1");
}

const reviewLabels = {
  pending: "در انتظار بررسی مدیرعامل",
  approved: "تأیید شده",
  returned: "برگشت برای اصلاح",
};

export default async function ShiftManagerPage({ searchParams }) {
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

  if (!profile || profile.role !== "shift_manager" || !profile.is_active) {
    redirect("/dashboard");
  }

  const {
    data: commands = [],
    error: commandsError,
  } = await supabase
    .from("commands")
    .select("id, title, description, priority, status, due_at, created_at")
    .eq("assigned_to", user.id)
    .order("created_at", { ascending: false });

  const {
    data: reports = [],
    error: reportsError,
  } = await supabase
    .from("command_reports")
    .select(
      "id, command_id, report_text, result, review_status, review_note, created_at"
    )
    .eq("submitted_by", user.id)
    .order("created_at", { ascending: false });

  const latestReports = new Map();

  for (const report of reports) {
    if (!latestReports.has(report.command_id)) {
      latestReports.set(report.command_id, report);
    }
  }

  const params = await searchParams;

  return (
    <main dir="rtl" className="min-h-screen bg-[#101827] text-slate-200">
      <header className="border-b border-white/10 bg-[#111d2e] px-4 py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <ShieldCheck size={25} />
            </div>

            <div>
              <h1 className="font-black text-white">ERFAN MANAGER</h1>
              <p className="mt-1 text-xs text-slate-400">
                پنل سرپرست شیفت
              </p>
            </div>
          </div>

          <form action={logoutAction}>
            <button className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-xs font-bold text-red-300">
              خروج
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-7">
        <section className="rounded-3xl border border-cyan-400/10 bg-gradient-to-l from-[#17344d] to-[#1B293C] p-6">
          <p className="text-sm text-cyan-300">میز کار عملیاتی</p>

          <h2 className="mt-3 text-2xl font-black text-white">
            خوش آمدید، {profile.full_name}
          </h2>

          <p className="mt-3 text-sm leading-7 text-slate-400">
            دستورات مدیرعامل را مشاهده کنید، اقدامات را انجام دهید و گزارش کار را ارسال کنید.
          </p>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
          <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-400/10 px-4 py-2 text-xs text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            حساب سازمانی فعال
          </div>
          <EnableNotifications />
        </div>
      </section>

        <section className="rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5">
          <Link
            href="/attendance"
            className="flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300">
                <Clock3 size={25} />
              </div>

              <div>
                <h2 className="font-black text-white">حضور و غیاب</h2>
                <p className="mt-1 text-xs text-slate-400">
                  ثبت ورود، ثبت خروج و مشاهده سوابق حضور
                </p>
              </div>
            </div>

            <span className="text-sm font-bold text-emerald-300">
              ورود ←
            </span>
          </Link>
        </section>

        <section className="rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <Link href="/dashboard/monthly-shift-messages" className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-black text-white">لیست‌های شیفت ماهانه نگهبانان</h2>
              <p className="mt-2 text-xs text-slate-400">مشاهده پیام‌های سرپرستان و دریافت خروجی Excel</p>
            </div>
            <span className="text-sm font-bold text-cyan-300">مشاهده ←</span>
          </Link>
        </section>

        <ReviewReportsSection searchParams={params} />

        {params?.sent && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 size={19} />
            گزارش با موفقیت ارسال شد و برای بررسی مدیرعامل ثبت گردید.
          </div>
        )}

        {params?.error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
            <AlertCircle size={19} />

            {params.error === "already"
              ? "برای این دستور گزارش در انتظار بررسی یا تأییدشده وجود دارد."
              : params.error === "status"
              ? "وضعیت این دستور اجازه ارسال گزارش جدید را نمی‌دهد."
              : params.error === "empty"
              ? "لطفاً متن گزارش را وارد کنید."
              : "ارسال گزارش انجام نشد. لطفاً اطلاعات و دسترسی دیتابیس را بررسی کنید."}
          </div>
        )}

        <section>
          <div className="mb-4 flex items-center gap-2">
            <ClipboardList className="text-cyan-400" />
            <h2 className="text-lg font-black text-white">
              دستورات ارجاع‌شده
            </h2>

            <span className="mr-auto rounded-lg bg-white/5 px-3 py-1 text-xs">
              {commands.length} دستور
            </span>
          </div>

          {commandsError ? (
            <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-5 text-sm leading-7 text-red-300">
              دریافت دستورات با خطا مواجه شد. لطفاً موضوع را به مدیر سامانه اطلاع دهید.
            </div>
          ) : reportsError ? (
            <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-5 text-sm leading-7 text-red-300">
              دریافت سوابق گزارش‌ها با خطا مواجه شد. لطفاً موضوع را به مدیر سامانه اطلاع دهید.
            </div>
          ) : commands.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#1B293C] p-8 text-center">
              <ClipboardList className="mx-auto text-slate-500" size={35} />

              <p className="mt-4 font-bold text-white">
                هنوز دستوری به شما ارجاع نشده است.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {commands.map((command) => {
                const latest = latestReports.get(command.id);
                const canSubmit =
                  !latest || latest.review_status === "returned";

                return (
                  <article
                    key={command.id}
                    className="rounded-2xl border border-white/10 bg-[#1B293C] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-black text-white">
                        {command.title}
                      </h3>

                      <span className="rounded-lg bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">
                        {command.priority || "عادی"}
                      </span>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-slate-400">
                      {command.description}
                    </p>

                    {command.due_at && (
                      <p className="mt-3 flex items-center gap-2 text-xs text-amber-300">
                        <Clock3 size={15} />
                        مهلت انجام:{" "}
                        {new Date(command.due_at).toLocaleDateString("fa-IR")}
                      </p>
                    )}

                    {latest && (
                      <div className="mt-4 rounded-xl border border-white/10 bg-[#101827] p-4">
                        <p className="text-sm font-bold text-white">
                          وضعیت آخرین گزارش:{" "}
                          {reviewLabels[latest.review_status] ||
                            latest.review_status}
                        </p>

                        {latest.review_status === "returned" && (
                          <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3">
                            <p className="flex items-center gap-2 text-sm font-bold text-amber-300">
                              <RotateCcw size={16} />
                              توضیح مدیرعامل برای اصلاح
                            </p>

                            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                              {latest.review_note || "توضیحی ثبت نشده است."}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {canSubmit ? (
                      <form action={submitReport} className="mt-5 space-y-4">
                        <input
                          type="hidden"
                          name="command_id"
                          value={command.id}
                        />

                        <div>
                          <label className="mb-2 block text-sm font-bold text-white">
                            {latest ? "گزارش اصلاح‌شده" : "گزارش اقدامات انجام‌شده"}
                          </label>

                          <textarea
                            name="report_text"
                            required
                            rows={4}
                            defaultValue={
                              latest?.review_status === "returned"
                                ? latest.report_text
                                : ""
                            }
                            placeholder="شرح اقدامات انجام‌شده را بنویسید..."
                            className="w-full rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-white outline-none focus:border-cyan-400"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-sm font-bold text-white">
                            نتیجه کار
                          </label>

                          <textarea
                            name="result"
                            rows={2}
                            defaultValue={
                              latest?.review_status === "returned"
                                ? latest.result || ""
                                : ""
                            }
                            placeholder="نتیجه نهایی یا موارد باقی‌مانده..."
                            className="w-full rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-white outline-none focus:border-cyan-400"
                          />
                        </div>

                        <button
                          type="submit"
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 font-bold text-[#071525] transition hover:bg-cyan-400"
                        >
                          <Send size={17} />
                          {latest
                            ? "ارسال مجدد گزارش اصلاح‌شده"
                            : "ارسال گزارش به مدیرعامل"}
                        </button>
                      </form>
                    ) : (
                      <p className="mt-4 rounded-xl bg-white/5 p-3 text-center text-xs text-slate-400">
                        تا زمان بررسی گزارش فعلی، امکان ارسال گزارش جدید وجود ندارد.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-lg font-black text-white">
            سوابق گزارش‌های ارسال‌شده
          </h2>

          {reports.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-[#1B293C] p-5 text-sm text-slate-400">
              هنوز گزارشی ارسال نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="rounded-xl border border-white/10 bg-[#1B293C] p-4"
                >
                  <p className="text-xs font-bold text-cyan-300">
                    {reviewLabels[report.review_status] ||
                      report.review_status}
                  </p>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                    {report.report_text}
                  </p>

                  {report.result && (
                    <p className="mt-3 text-sm leading-7 text-emerald-300">
                      نتیجه: {report.result}
                    </p>
                  )}

                  {report.review_status === "returned" &&
                    report.review_note && (
                      <p className="mt-3 whitespace-pre-wrap rounded-lg bg-amber-400/10 p-3 text-sm leading-7 text-amber-300">
                        نظر مدیرعامل: {report.review_note}
                      </p>
                    )}

                  <p className="mt-3 text-xs text-slate-500">
                    {new Date(report.created_at).toLocaleString("fa-IR")}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="border-t border-white/10 py-5 text-center text-xs text-slate-500">
          ERFAN MANAGER · پنل سرپرست شیفت
        </footer>
      </div>
    </main>
  );
}

