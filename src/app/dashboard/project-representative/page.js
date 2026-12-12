import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { logoutAction } from "../actions";
import EnableNotifications from "../../../components/EnableNotifications";

export const instant = false;

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

export default async function ProjectRepresentativeDashboard() {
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
    profile.role !== "project_representative" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const { data: assignments, error: assignmentsError } = await supabase
    .from("project_representatives")
    .select("id, project_id, full_name, position, company_name, phone, email")
    .eq("linked_profile_id", user.id)
    .eq("is_active", true);

  const projectIds = [
    ...new Set((assignments || []).map((item) => item.project_id)),
  ];

  let projects = [];
  let reports = [];
  let dataError = Boolean(assignmentsError);

  if (projectIds.length > 0) {
    const { data: projectData, error: projectError } = await supabase
      .from("projects")
      .select(
        "id, project_name, address, client_name, is_active, notes, representative_name"
      )
      .in("id", projectIds)
      .eq("is_active", true)
      .order("project_name");

    projects = projectData || [];
    dataError = dataError || Boolean(projectError);

    const activeProjectIds = projects.map((project) => project.id);

    if (activeProjectIds.length > 0) {
      const { data: reportData, error: reportsError } = await supabase
        .from("inspection_reports")
        .select(
          "id, project_id, title, report_text, findings, recommendations, inspection_date, created_at, projects(project_name)"
        )
        .in("project_id", activeProjectIds)
        .order("created_at", { ascending: false })
        .limit(20);

      reports = reportData || [];
      dataError = dataError || Boolean(reportsError);
    }
  }

  const activeAssignments = (assignments || []).filter((assignment) =>
    projects.some((project) => project.id === assignment.project_id)
  );

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] p-4 text-white sm:p-5"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <h1 className="text-xl font-black">پنل نماینده پروژه</h1>

          <p className="mt-3 text-slate-300">
            خوش آمدید، {profile.full_name || "نماینده محترم"}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            سامانه مدیریت مؤسسه حفاظتی عرفان
          </p>

          <div className="mt-5 border-t border-white/10 pt-4">
            <EnableNotifications />
          </div>

          <Link
            href="/dashboard/project-representative/tickets"
            className="mt-4 block rounded-xl bg-cyan-600 p-3 text-center font-bold text-white hover:bg-cyan-700"
          >
            ورود به سامانه تیکتینگ و پیگیری درخواست‌ها
          </Link>
        </header>

        {dataError && (
          <section className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-7 text-amber-300">
            دریافت بخشی از اطلاعات با خطا مواجه شد. ممکن است اطلاعات نمایش‌داده‌شده کامل نباشد؛ لطفاً صفحه را دوباره بارگذاری کنید.
          </section>
        )}

        <section className="rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">پروژه‌های تحت نمایندگی</h2>
            <span className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">
              {projects.length} پروژه فعال
            </span>
          </div>

          {projects.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/10 bg-[#101827] p-4 text-sm leading-7 text-slate-400">
              در حال حاضر هیچ پروژه فعال و تخصیص‌یافته‌ای برای حساب شما ثبت نشده است. برای فعال‌سازی دسترسی با مدیریت سامانه تماس بگیرید.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {projects.map((project) => {
                const assignment = activeAssignments.find(
                  (item) => item.project_id === project.id
                );

                return (
                  <article
                    key={project.id}
                    className="rounded-xl border border-white/10 bg-[#101827] p-4"
                  >
                    <h3 className="font-bold text-cyan-300">
                      {project.project_name}
                    </h3>

                    {project.client_name && (
                      <p className="mt-3 text-sm text-slate-300">
                        کارفرما: {project.client_name}
                      </p>
                    )}

                    {project.address && (
                      <p className="mt-2 text-sm leading-7 text-slate-400">
                        نشانی: {project.address}
                      </p>
                    )}

                    {assignment?.position && (
                      <p className="mt-2 text-sm text-slate-400">
                        سمت نماینده: {assignment.position}
                      </p>
                    )}

                    {assignment?.company_name && (
                      <p className="mt-2 text-sm text-slate-400">
                        شرکت: {assignment.company_name}
                      </p>
                    )}

                    {project.notes && (
                      <div className="mt-3 border-t border-white/10 pt-3">
                        <p className="text-xs text-slate-500">توضیحات پروژه</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                          {project.notes}
                        </p>
                      </div>
                    )}

                    <Link
                      href="/inspection-reports"
                      className="mt-4 block rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-3 text-center text-sm font-bold text-cyan-300 hover:bg-cyan-400/20"
                    >
                      مشاهده گزارش‌های بازرسی
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">آخرین گزارش‌های بازرسی</h2>
            <span className="text-xs text-slate-400">
              {reports.length} گزارش اخیر
            </span>
          </div>

          {reports.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/10 bg-[#101827] p-4 text-sm leading-7 text-slate-400">
              هنوز گزارشی برای پروژه‌های شما ثبت نشده است.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="rounded-xl border border-white/10 bg-[#101827] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-emerald-300">
                      {report.title || "گزارش بازرسی"}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatDate(report.created_at)}
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-bold text-slate-300">
                    {report.projects?.project_name || "پروژه"}
                  </p>

                  {report.inspection_date && (
                    <p className="mt-2 text-xs text-slate-500">
                      تاریخ بازرسی: {report.inspection_date}
                    </p>
                  )}

                  {report.report_text && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-slate-400">
                      {report.report_text}
                    </p>
                  )}

                  {report.findings && (
                    <div className="mt-3 border-t border-white/10 pt-3">
                      <p className="text-xs font-bold text-amber-300">
                        موارد مشاهده‌شده
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                        {report.findings}
                      </p>
                    </div>
                  )}

                  {report.recommendations && (
                    <div className="mt-3 border-t border-white/10 pt-3">
                      <p className="text-xs font-bold text-cyan-300">
                        پیشنهادها
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                        {report.recommendations}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          <Link
            href="/inspection-reports"
            className="mt-4 block rounded-xl bg-emerald-600 p-3 text-center font-bold hover:bg-emerald-700"
          >
            مشاهده همه گزارش‌ها
          </Link>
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
