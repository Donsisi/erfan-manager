import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { logoutAction } from "../dashboard/actions";
import {
  ArrowRight,
  ClipboardList,
  Clock3,
  FileText,
  ShieldCheck,
} from "lucide-react";

export const instant = false;

function formatDate(value) {
  if (!value) return "نامشخص";

  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

export default async function InspectionReportsPage() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile?.is_active) {
    redirect("/login");
  }

  const isCEO = profile.role === "ceo";
  const isAdmin = profile.role === "admin";
  const isInspector = profile.role === "inspector";
  const canViewAll = isCEO || isAdmin;

  let isRepresentative = false;
  let representativeProjectIds = [];

  if (!canViewAll && !isInspector) {
    const {
      data: representatives,
      error: representativesError,
    } = await supabase
      .from("project_representatives")
      .select("project_id")
      .eq("linked_profile_id", user.id)
      .eq("is_active", true);

    if (representativesError) {
      throw new Error("دریافت پروژه‌های نماینده با خطا مواجه شد.");
    }

    representativeProjectIds = [
      ...new Set(
        (representatives || []).map((item) => item.project_id)
      ),
    ];

    isRepresentative = representativeProjectIds.length > 0;
  }

  if (!canViewAll && !isInspector && !isRepresentative) {
    redirect("/dashboard");
  }

  let reportsQuery = supabase
    .from("inspection_reports")
    .select(`
      id,
      title,
      report_text,
      inspection_date,
      created_at,
      project_id,
      inspector_id,
      patrol_id,
      projects (
        project_name
      )
    `)
    .order("created_at", { ascending: false });

  if (isRepresentative) {
    reportsQuery = reportsQuery.in(
      "project_id",
      representativeProjectIds
    );
  }

  const {
    data: reports,
    error: reportsError,
  } = await reportsQuery;

  let patrols = [];
  let patrolsError = null;

  if (canViewAll) {
    const result = await supabase
      .from("inspection_patrols")
      .select(`
        id,
        inspector_id,
        started_at,
        ended_at,
        summary,
        status
      `)
      .eq("status", "completed")
      .order("ended_at", { ascending: false });

    patrols = result.data || [];
    patrolsError = result.error;
  }

  const visibleReports = reports || [];

  const backHref = isAdmin
    ? "/dashboard/admin"
    : isCEO
      ? "/dashboard"
      : isInspector
        ? "/dashboard/inspector"
        : "/dashboard/project-representative";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] text-slate-200"
    >
      <header className="border-b border-white/10 bg-[#111d2e]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <FileText size={23} />
            </div>

            <div>
              <h1 className="font-black text-white">
                گزارش‌های بازرسی
              </h1>

              <p className="mt-1 text-xs text-slate-500">
                سامانه مدیریت مؤسسه حفاظتی عرفان
              </p>
            </div>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs text-red-300"
            >
              خروج
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-7">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm text-cyan-300"
        >
          <ArrowRight size={17} />
          بازگشت به پنل
        </Link>

        <section className="rounded-2xl border border-cyan-400/10 bg-[#1B293C] p-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="text-cyan-300" size={26} />

            <div>
              <h2 className="font-black text-white">
                مرکز گزارش‌های بازرسی
              </h2>

              <p className="mt-2 text-xs text-slate-400">
                {canViewAll
                  ? "مشاهده تمام گزارش‌ها و گشت‌های خاتمه‌یافته"
                  : isInspector
                    ? "مشاهده گزارش‌های ثبت‌شده توسط شما"
                    : "مشاهده گزارش‌های پروژه‌های تحت نمایندگی شما"}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#101827] p-4">
              <p className="text-xs text-slate-400">
                تعداد گزارش‌ها
              </p>

              <p className="mt-2 text-2xl font-black text-cyan-300">
                {visibleReports.length}
              </p>
            </div>

            {canViewAll && (
              <div className="rounded-xl bg-[#101827] p-4">
                <p className="text-xs text-slate-400">
                  گشت‌های خاتمه‌یافته
                </p>

                <p className="mt-2 text-2xl font-black text-emerald-300">
                  {patrols.length}
                </p>
              </div>
            )}
          </div>
        </section>

        {reportsError ? (
          <section className="rounded-xl border border-red-400/20 bg-red-400/10 p-5 text-sm leading-7 text-red-300">
            دریافت گزارش‌ها با خطا مواجه شد.

            <p className="mt-2 text-xs">
              {reportsError.message}
            </p>
          </section>
        ) : visibleReports.length === 0 ? (
          <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-10 text-center">
            <FileText
              className="mx-auto mb-4 text-slate-500"
              size={36}
            />

            <p className="font-bold text-white">
              هنوز گزارشی ثبت نشده است.
            </p>

            <p className="mt-2 text-xs leading-7 text-slate-500">
              پس از ثبت گزارش توسط بازرس، اطلاعات در این بخش نمایش داده می‌شود.
            </p>
          </section>
        ) : (
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-bold text-white">
              <ClipboardList size={19} className="text-cyan-300" />
              فهرست گزارش‌ها
            </h2>

            {visibleReports.map((report, index) => {
              const project = Array.isArray(report.projects)
                ? report.projects[0]
                : report.projects;

              return (
                <article
                  key={report.id}
                  className="rounded-2xl border border-white/10 bg-[#1B293C] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-bold text-cyan-300">
                      گزارش شماره {visibleReports.length - index}
                    </span>

                    <span className="flex items-center gap-2 text-xs text-slate-500">
                      <Clock3 size={14} />
                      {formatDate(report.created_at)}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl bg-[#101827] p-4">
                    <p className="text-xs text-slate-500">
                      پروژه
                    </p>

                    <p className="mt-2 font-bold text-white">
                      {project?.project_name || "پروژه بدون نام"}
                    </p>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-xs font-bold text-slate-400">
                      متن گزارش
                    </p>

                    <p className="whitespace-pre-wrap text-sm leading-8 text-slate-300">
                      {report.report_text}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-4 text-xs text-slate-500">
                    <span>
                      تاریخ بازرسی: {formatDate(report.inspection_date)}
                    </span>

                    <span>
                      شناسه گزارش: {report.id.slice(0, 8)}
                    </span>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {canViewAll && (
          <section className="space-y-4">
            <div className="border-t border-white/10 pt-6">
              <h2 className="text-lg font-black text-white">
                خلاصه گشت‌های خاتمه‌یافته
              </h2>

              <p className="mt-2 text-xs text-slate-400">
                خلاصه گزارش‌های هر گشت پس از خاتمه توسط بازرس
              </p>
            </div>

            {patrolsError ? (
              <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
                دریافت اطلاعات گشت‌ها با خطا مواجه شد.
              </div>
            ) : patrols.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#1B293C] p-6 text-center text-sm text-slate-400">
                هنوز گشت خاتمه‌یافته‌ای ثبت نشده است.
              </div>
            ) : (
              patrols.map((patrol) => (
                <article
                  key={patrol.id}
                  className="rounded-2xl border border-emerald-400/10 bg-[#1B293C] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold text-emerald-300">
                      گشت خاتمه‌یافته
                    </h3>

                    <span className="text-xs text-slate-500">
                      {formatDate(patrol.ended_at)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-[#101827] p-3">
                      <p className="text-slate-500">
                        زمان شروع
                      </p>

                      <p className="mt-2 text-slate-200">
                        {formatDate(patrol.started_at)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#101827] p-3">
                      <p className="text-slate-500">
                        زمان خاتمه
                      </p>

                      <p className="mt-2 text-slate-200">
                        {formatDate(patrol.ended_at)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-xs font-bold text-slate-400">
                      خلاصه گزارش‌های گشت
                    </p>

                    <p className="whitespace-pre-wrap rounded-xl bg-[#101827] p-4 text-sm leading-8 text-slate-300">
                      {patrol.summary || "خلاصه‌ای ثبت نشده است."}
                    </p>
                  </div>

                  <p className="mt-3 text-xs text-slate-600">
                    شناسه گشت: {patrol.id.slice(0, 8)}
                  </p>
                </article>
              ))
            )}
          </section>
        )}
      </div>
    </main>
  );
}
