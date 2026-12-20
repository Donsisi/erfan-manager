
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { logoutAction } from "../actions";
import EnableNotifications from "../../../components/EnableNotifications";
import CommandInbox from "../../../components/CommandInbox";

import {
  startPatrol,
  submitInspectionReport,
  finishPatrol,
} from "./actions";

export const instant = false;

export default async function InspectorDashboard() {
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
    profile.role !== "inspector" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const { data: patrol } = await supabase
    .from("inspection_patrols")
    .select("id, started_at")
    .eq("inspector_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  const { data: projects } = await supabase
    .from("projects")
    .select("id, project_name")
    .eq("is_active", true)
    .order("project_name");

  let reports = [];

  if (patrol) {
    const { data } = await supabase
      .from("inspection_reports")
      .select("id, title, report_text, created_at, projects(project_name)")
      .eq("patrol_id", patrol.id)
      .eq("inspector_id", user.id)
      .order("created_at", { ascending: true });

    reports = data || [];
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] p-4 text-white sm:p-5"
    >
      <div className="mx-auto max-w-2xl space-y-5">

        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <h1 className="text-xl font-black">
            پنل بازرسی
          </h1>

          <p className="mt-3 text-slate-300">
            خوش آمدید، {profile.full_name}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            سامانه مدیریت مؤسسه حفاظتی عرفان
          </p>

          <div className="mt-5 border-t border-white/10 pt-4">
            <EnableNotifications />
          </div>
        </header>

        <CommandInbox userId={user.id} />

        <section className="rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5">
          <h2 className="text-lg font-bold">
            حضور و غیاب
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            ثبت ورود، ثبت خروج و مشاهده سوابق حضور
          </p>

          <Link
            href="/attendance"
            className="mt-4 block rounded-xl bg-emerald-600 p-3 text-center font-bold hover:bg-emerald-700"
          >
            ورود به سامانه حضور و غیاب
          </Link>
        </section>

        <section className="space-y-4 rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <div>
            <h2 className="text-lg font-bold">
              گشت بازرسی
            </h2>

            <p className="mt-2 text-sm leading-7 text-slate-400">
              برای ثبت گزارش پروژه‌ها ابتدا گشت را آغاز کنید.
              در طول یک گشت می‌توانید برای چند پروژه گزارش ثبت کنید.
            </p>
          </div>

          {!patrol ? (
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
              <p className="text-sm text-amber-300">
                در حال حاضر گشت فعالی ندارید.
              </p>

              <form action={startPatrol}>
                <button
                  type="submit"
                  className="mt-4 w-full rounded-xl bg-emerald-600 p-3 font-bold hover:bg-emerald-700"
                >
                  شروع گشت بازرسی
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-emerald-300">
                    گشت فعال
                  </span>

                  <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                    در حال انجام
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-400">
                  زمان شروع:{" "}
                  {new Date(patrol.started_at).toLocaleString("fa-IR", {
                    dateStyle: "short",
                    timeStyle: "short",
                    timeZone: "Asia/Tehran",
                  })}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  تعداد گزارش‌های ثبت‌شده: {reports.length}
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-white/10 bg-[#101827] p-4">
                <h3 className="font-bold">
                  ثبت گزارش جدید
                </h3>

                {projects && projects.length > 0 ? (
                  <form action={submitInspectionReport} className="space-y-4">
                    <div>
                      <label
                        htmlFor="project_id"
                        className="mb-2 block text-sm text-slate-300"
                      >
                        انتخاب پروژه
                      </label>

                      <select
                        id="project_id"
                        name="project_id"
                        required
                        defaultValue=""
                        className="w-full rounded-xl border border-white/10 bg-[#1B293C] p-3 text-white outline-none focus:border-cyan-400"
                      >
                        <option value="" disabled>
                          پروژه موردنظر را انتخاب کنید
                        </option>

                        {projects.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.project_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="report_text"
                        className="mb-2 block text-sm text-slate-300"
                      >
                        متن گزارش بازرسی
                      </label>

                      <textarea
                        id="report_text"
                        name="report_text"
                        required
                        minLength={5}
                        rows={6}
                        placeholder="شرح وضعیت پروژه، بررسی نگهبانان، موارد مشاهده‌شده و اقدامات لازم..."
                        className="w-full resize-y rounded-xl border border-white/10 bg-[#1B293C] p-3 text-sm leading-7 text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-cyan-600 p-3 font-bold hover:bg-cyan-700"
                    >
                      ثبت و ارسال گزارش
                    </button>
                  </form>
                ) : (
                  <p className="rounded-xl bg-amber-400/5 p-3 text-sm leading-7 text-amber-300">
                    در حال حاضر پروژه فعالی برای ثبت گزارش وجود ندارد.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="font-bold">
                  گزارش‌های این گشت
                </h3>

                {reports.length === 0 ? (
                  <p className="rounded-xl border border-white/10 p-4 text-sm text-slate-400">
                    هنوز گزارشی در این گشت ثبت نشده است.
                  </p>
                ) : (
                  reports.map((report, index) => (
                    <article
                      key={report.id}
                      className="rounded-xl border border-white/10 bg-[#101827] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-cyan-300">
                          گزارش شماره {index + 1}
                        </span>

                        <span className="text-xs text-slate-500">
                          {new Date(report.created_at).toLocaleString("fa-IR", {
                            dateStyle: "short",
                            timeStyle: "short",
                            timeZone: "Asia/Tehran",
                          })}
                        </span>
                      </div>

                      <p className="mt-3 text-sm font-bold text-slate-300">
                        {report.projects?.project_name || "پروژه بدون نام"}
                      </p>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-8 text-slate-400">
                        {report.report_text}
                      </p>
                    </article>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
                <h3 className="font-bold text-amber-300">
                  ارزیابی نگهبانان
                </h3>

                <p className="mt-2 text-sm leading-7 text-slate-400">
                  پروژه و نگهبان را انتخاب کنید، چهار معیار و امتیاز
                  ستاره‌ای را ثبت کنید.
                </p>

                <Link
                  href="/dashboard/inspector/evaluations"
                  className="mt-4 block rounded-xl bg-amber-600 p-3 text-center font-bold hover:bg-amber-700"
                >
                  ورود به ارزیابی نگهبانان
                </Link>
              </div>

              <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4">
                <h3 className="font-bold text-red-300">
                  خاتمه گشت
                </h3>

                <p className="mt-2 text-sm leading-7 text-slate-400">
                  پس از پایان بازرسی، گشت را خاتمه دهید.
                  خلاصه گزارش‌های ثبت‌شده برای مدیرعامل ارسال خواهد شد.
                </p>

                <form action={finishPatrol}>
                  <button
                    type="submit"
                    disabled={reports.length === 0}
                    className="mt-4 w-full rounded-xl bg-red-600 p-3 font-bold hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    خاتمه گشت و ارسال خلاصه
                  </button>
                </form>

                {reports.length === 0 && (
                  <p className="mt-2 text-xs text-amber-300">
                    برای خاتمه گشت، ابتدا حداقل یک گزارش ثبت کنید.
                  </p>
                )}
              </div>
            </>
          )}
        </section>

        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full rounded-xl border border-red-400/20 bg-red-400/10 p-3 font-bold text-red-300"
          >
            خروج از حساب
          </button>
        </form>

      </div>
    </main>
  );
}
