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

function ErrorNotice() {
  return (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-7 text-amber-300">
      دریافت بخشی از اطلاعات با خطا مواجه شد. اطلاعات نمایش‌داده‌شده ممکن است کامل نباشد.
    </div>
  );
}

export default async function GuardSupervisorDashboard() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    profile.role !== "guard_supervisor" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const { data: account, error: accountError } = await supabase
    .from("guard_supervisor_accounts")
    .select("project_id")
    .eq("profile_id", user.id)
    .maybeSingle();

  let project = null;
  let guards = [];
  let activeAssignments = [];
  let assignmentHistory = [];
  let dataError = Boolean(accountError);

  if (account?.project_id) {
    const { data: projectData, error: projectError } = await supabase
      .from("projects")
      .select("id, project_name, address, client_name")
      .eq("id", account.project_id)
      .maybeSingle();

    project = projectData;
    dataError = dataError || Boolean(projectError);

    const [
      guardsResult,
      activeResult,
      historyResult,
    ] = await Promise.all([
      supabase
        .from("guards")
        .select("id, full_name, personnel_code")
        .order("full_name", { ascending: true }),

      supabase
        .from("guard_assignments")
        .select(`
          id,
          guard_id,
          assignment_type,
          start_at,
          guard:guards!guard_assignments_guard_id_fkey (
            id,
            full_name,
            personnel_code
          )
        `)
        .eq("project_id", account.project_id)
        .is("end_at", null)
        .order("start_at", { ascending: false }),

      supabase
        .from("guard_assignments")
        .select(`
          id,
          guard_id,
          assignment_type,
          start_at,
          end_at,
          guard:guards!guard_assignments_guard_id_fkey (
            id,
            full_name,
            personnel_code
          )
        `)
        .eq("project_id", account.project_id)
        .not("end_at", "is", null)
        .order("end_at", { ascending: false })
        .limit(100),
    ]);

    guards = guardsResult.data || [];
    activeAssignments = activeResult.data || [];
    assignmentHistory = historyResult.data || [];

    dataError =
      dataError ||
      Boolean(guardsResult.error) ||
      Boolean(activeResult.error) ||
      Boolean(historyResult.error);
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#101827] p-4 text-white sm:p-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-black text-cyan-300">
                پنل سرپرست نگهبانان
              </h1>
              <p className="mt-3 text-sm text-slate-300">
                خوش آمدید، {profile.full_name || "سرپرست محترم"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                سامانه مدیریت مؤسسه حفاظتی عرفان
              </p>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-400/20"
              >
                خروج
              </button>
            </form>
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <EnableNotifications />
          </div>
        </header>

        {dataError && <ErrorNotice />}

        {!account?.project_id || !project ? (
          <section className="rounded-2xl border border-amber-400/20 bg-[#1B293C] p-5">
            <h2 className="font-bold text-amber-300">
              پروژه‌ای برای این حساب در دسترس نیست
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">
              اتصال حساب سرپرستی به پروژه را از مدیریت سامانه پیگیری کنید.
            </p>
          </section>
        ) : (
          <>
            <section className="rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
              <h2 className="text-lg font-bold text-cyan-300">
                پروژه تحت سرپرستی
              </h2>
              <h3 className="mt-4 text-xl font-black">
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
            </section>

            <a
              href="/dashboard/guard-supervisor/work"
              className="block rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-5 transition hover:bg-emerald-400/20"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-black text-emerald-300">
                    ثبت کارکرد نگهبانان
                  </h2>
                  <p className="mt-2 text-sm text-slate-300">
                    ثبت روزانه و ارسال گزارش ماهانه برای بررسی و تأیید
                  </p>
                </div>
                <span className="text-2xl text-emerald-300">←</span>
              </div>
            </a>

            <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">نگهبانان قابل مشاهده</h2>
                <span className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">
                  {guards.length} نفر
                </span>
              </div>

              {guards.length === 0 ? (
                <p className="mt-4 rounded-xl border border-white/10 bg-[#101827] p-4 text-sm leading-7 text-slate-400">
                  نگهبانی برای نمایش در دسترس نیست.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {guards.map((guard) => (
                    <article
                      key={guard.id}
                      className="rounded-xl border border-white/10 bg-[#101827] p-4"
                    >
                      <h3 className="font-bold text-white">
                        {guard.full_name}
                      </h3>
                      <p className="mt-2 text-xs text-slate-400">
                        کد پرسنلی: {guard.personnel_code || "—"}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-emerald-300">
                  تخصیص‌های جاری
                </h2>
                <span className="text-xs text-slate-400">
                  {activeAssignments.length} مورد
                </span>
              </div>

              {activeAssignments.length === 0 ? (
                <p className="mt-4 rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-slate-400">
                  تخصیص جاری برای نمایش وجود ندارد.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {activeAssignments.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-[#101827] p-4"
                    >
                      <h3 className="font-bold">
                        {item.guard?.full_name || "نگهبان"}
                      </h3>
                      <p className="mt-2 text-xs text-slate-400">
                        کد پرسنلی: {item.guard?.personnel_code || "—"}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        نوع تخصیص: {item.assignment_type || "—"}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        شروع: {formatDate(item.start_at)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">سوابق تخصیص</h2>
                <span className="text-xs text-slate-400">
                  {assignmentHistory.length} مورد
                </span>
              </div>

              {assignmentHistory.length === 0 ? (
                <p className="mt-4 rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-slate-400">
                  سابقه‌ای برای نمایش وجود ندارد.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {assignmentHistory.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-[#101827] p-4"
                    >
                      <h3 className="font-bold">
                        {item.guard?.full_name || "نگهبان"}
                      </h3>
                      <p className="mt-2 text-xs text-slate-400">
                        کد پرسنلی: {item.guard?.personnel_code || "—"}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        نوع تخصیص: {item.assignment_type || "—"}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        شروع: {formatDate(item.start_at)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        پایان: {formatDate(item.end_at)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
