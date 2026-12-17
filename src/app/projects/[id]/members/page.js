import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  Building2,
  Users,
  UserCheck,
  ShieldCheck,
  UserRound,
  UserPlus,
  History,
  CalendarDays,
  UserMinus,
} from "lucide-react";

import { createClient } from "../../../../lib/supabase/server";
import {
  saveProjectMemberAction,
  saveProjectGuardSupervisorAction,
  ensureProjectGuardSupervisorAccountAction,
  endProjectGuardSupervisorAction,
  assignProjectGuardAction,
  endProjectGuardAssignmentAction,
} from "./actions";

export const instant = false;

export const metadata = {
  title: "مدیریت اعضا و نگهبانان پروژه | عرفان منیجر",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("fa-IR");
}

function guardName(guard) {
  return guard?.full_name || "نام ثبت نشده";
}

function assignmentTypeLabel(type) {
  return type === "primary" ? "اصلی" : "موقت";
}

export default async function ProjectMembersPage({ params }) {
  await connection();

  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile?.is_active || profile.role !== "ceo") {
    redirect("/dashboard");
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, project_name, client_name, project_slug")
    .eq("id", id)
    .single();

  if (projectError || !project) notFound();

  // اطلاعات نماینده پروژه
  const {
    data: projectRepresentative,
    error: representativeError,
  } = await supabase
    .from("project_representatives")
    .select(
      "id, full_name, position, company_name, phone, email, linked_profile_id"
    )
    .eq("project_id", id)
    .eq("is_active", true)
    .maybeSingle();

  const {
    data: representativeProfiles,
    error: representativeProfilesError,
  } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("is_active", true)
    .eq("role", "project_representative")
    .order("full_name", { ascending: true });

  const { data: linkedRepresentatives } = await supabase
    .from("project_representatives")
    .select("project_id, linked_profile_id")
    .eq("is_active", true)
    .not("linked_profile_id", "is", null);

  const linkedToOtherProjects = new Set(
    (linkedRepresentatives || [])
      .filter((item) => item.project_id !== id)
      .map((item) => item.linked_profile_id)
  );

  const representativeCandidates = (
    representativeProfiles || []
  ).filter(
    (item) =>
      !linkedToOtherProjects.has(item.id) &&
      item.id !== projectRepresentative?.linked_profile_id
  );

  const currentRepresentativeProfile =
    projectRepresentative?.linked_profile_id
      ? await supabase
          .from("profiles")
          .select("id, full_name")
          .eq("id", projectRepresentative.linked_profile_id)
          .maybeSingle()
      : { data: null };

  // فهرست نگهبانان فعال
  const {
    data: activeGuards,
    error: guardsError,
  } = await supabase
    .from("guards")
    .select("id, full_name, personnel_code")
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  // سرپرست فعال فعلی پروژه
  const {
    data: currentSupervisor,
    error: supervisorError,
  } = await supabase
    .from("project_guard_supervisors")
    .select(`
      id,
      guard_id,
      start_at,
      guard:guards!project_guard_supervisors_guard_id_fkey (
        id,
        full_name,
        personnel_code
      )
    `)
    .eq("project_id", id)
    .is("end_at", null)
    .maybeSingle();

  // وضعیت حساب مستقل سرپرستی پروژه
  const {
    data: supervisorAccount,
    error: supervisorAccountError,
  } = await supabase
    .from("guard_supervisor_accounts")
    .select("profile_id, guard_id")
    .eq("project_id", id)
    .maybeSingle();


  // تخصیص‌های فعال نگهبانان پروژه
  const {
    data: activeAssignments,
    error: activeAssignmentsError,
  } = await supabase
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
    .eq("project_id", id)
    .is("end_at", null)
    .order("start_at", { ascending: false });

  // سوابق خاتمه‌یافته تخصیص نگهبانان
  const {
    data: assignmentHistory,
    error: assignmentHistoryError,
  } = await supabase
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
    .eq("project_id", id)
    .not("end_at", "is", null)
    .order("end_at", { ascending: false })
    .limit(100);

  const assignmentsError =
    activeAssignmentsError || assignmentHistoryError;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] px-4 py-6 text-slate-200 sm:px-7 sm:py-9"
    >
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <Users size={25} />
            </div>

            <div>
              <h1 className="text-xl font-black text-white">
                مدیریت اعضا و نگهبانان پروژه
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                {project.project_name}
              </p>
            </div>
          </div>

          <Link
            href="/projects"
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-slate-300 hover:bg-white/10"
          >
            <ArrowRight size={16} />
            بازگشت به پروژه‌ها
          </Link>
        </header>

        {/* بخش نماینده پروژه */}
        <section className="mb-6 rounded-3xl border border-cyan-400/10 bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <UserCheck className="text-cyan-300" size={22} />
            <div>
              <h2 className="font-black text-white">
                نماینده پروژه
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                اتصال حساب اختصاصی نماینده به این پروژه
              </p>
            </div>
          </div>

          {representativeError || representativeProfilesError ? (
            <p className="rounded-xl bg-red-400/10 p-4 text-sm text-red-300">
              دریافت اطلاعات نمایندگان با خطا مواجه شد.
            </p>
          ) : !projectRepresentative ? (
            <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">
              برای این پروژه رکورد نماینده فعال پیدا نشد.
            </p>
          ) : projectRepresentative.linked_profile_id ? (
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">
              <p className="text-xs text-emerald-300">
                نماینده به این پروژه متصل است
              </p>

              <p className="mt-2 font-bold text-white">
                {currentRepresentativeProfile.data?.full_name ||
                  projectRepresentative.full_name ||
                  "حساب نماینده"}
              </p>

              {projectRepresentative.position && (
                <p className="mt-1 text-xs text-slate-400">
                  {projectRepresentative.position}
                </p>
              )}
            </div>
          ) : representativeCandidates.length === 0 ? (
            <p className="rounded-xl border border-white/10 p-4 text-sm text-slate-400">
              حساب مستقل فعال و قابل تخصیصی برای این پروژه وجود ندارد.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {representativeCandidates.map((candidate) => (
                <form
                  key={candidate.id}
                  action={saveProjectMemberAction}
                  className="rounded-2xl border border-white/[0.07] bg-[#101827] p-4"
                >
                  <input type="hidden" name="project_id" value={id} />
                  <input type="hidden" name="user_id" value={candidate.id} />
                  <input
                    type="hidden"
                    name="member_role"
                    value="project_representative"
                  />

                  <p className="font-bold text-white">
                    {candidate.full_name || "بدون نام"}
                  </p>

                  <p className="mt-1 text-xs text-cyan-300">
                    نقش سامانه: نماینده پروژه
                  </p>

                  <button
                    type="submit"
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-black text-[#071523] hover:bg-cyan-400"
                  >
                    <UserCheck size={17} />
                    اتصال به این پروژه
                  </button>
                </form>
              ))}
            </div>
          )}
        </section>

        {/* بخش سرپرست نگهبان پروژه */}
        <section className="mb-6 rounded-3xl border border-violet-400/10 bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <ShieldCheck className="text-violet-300" size={23} />
            <div>
              <h2 className="font-black text-white">
                سرپرست نگهبان پروژه
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                انتخاب سرپرست و مدیریت حساب اختصاصی پروژه
              </p>
            </div>
          </div>

          {guardsError || supervisorError ? (
            <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
              دریافت اطلاعات سرپرست یا فهرست نگهبانان با خطا مواجه شد.
            </p>
          ) : (
            <>
              {currentSupervisor ? (
                <div className="mb-6 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5">
                  <div className="flex items-center gap-2 text-xs text-emerald-300">
                    <UserCheck size={17} />
                    سرپرست فعلی پروژه
                  </div>

                  <p className="mt-3 font-black text-white">
                    {guardName(currentSupervisor.guard)}
                  </p>

                  {currentSupervisor.guard?.personnel_code && (
                    <p className="mt-2 text-xs text-slate-400">
                      کد پرسنلی: {currentSupervisor.guard.personnel_code}
                    </p>
                  )}

                  <p className="mt-2 text-[11px] text-slate-500">
                    تاریخ شروع مسئولیت: {formatDate(currentSupervisor.start_at)}
                  </p>
                </div>
              ) : (
                <div className="mb-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4">
                  <p className="text-sm text-amber-200">
                    هنوز سرپرست نگهبانی برای این پروژه تعیین نشده است.
                  </p>
                </div>
              )}

              <div className="mb-6 rounded-2xl border border-violet-400/20 bg-[#101827] p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-white">
                      حساب مستقل سرپرستی پروژه
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      شناسه پروژه: {project.project_slug || "ثبت نشده"}
                    </p>
                    {project.project_slug && (
                      <p className="mt-1 text-xs text-slate-500" dir="ltr">
                        sup.{project.project_slug}
                      </p>
                    )}
                  </div>

                  {supervisorAccountError ? (
                    <p className="text-sm text-red-300">
                      خطا در دریافت وضعیت حساب سرپرستی
                    </p>
                  ) : !currentSupervisor ? (
                    <span className="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-300">
                      بدون سرپرست فعال
                    </span>
                  ) : !project.project_slug ? (
                    <span className="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-300">
                      شناسه پروژه ثبت نشده
                    </span>
                  ) : supervisorAccount?.guard_id === currentSupervisor.guard_id ? (
                    <span className="rounded-lg bg-emerald-400/10 px-3 py-2 text-sm font-bold text-emerald-300">
                      حساب سرپرست فعال و متصل است
                    </span>
                  ) : (
                    <form action={ensureProjectGuardSupervisorAccountAction}>
                      <input type="hidden" name="project_id" value={id} />
                      <button
                        type="submit"
                        className="rounded-xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400"
                      >
                        ایجاد یا بازیابی حساب
                      </button>
                    </form>
                  )}
                </div>

                {!project.project_slug && (
                  <p className="mt-3 text-xs leading-6 text-amber-300">
                    برای ساخت حساب، ابتدا باید شناسه لاتین یکتای پروژه ثبت شود.
                  </p>
                )}

                {currentSupervisor &&
                  supervisorAccount &&
                  supervisorAccount.guard_id !== currentSupervisor.guard_id && (
                    <p className="mt-3 text-xs leading-6 text-amber-300">
                      حساب موجود با سرپرست فعلی مطابقت ندارد. برای اصلاح اتصال،
                      عملیات بازیابی حساب را اجرا کنید.
                    </p>
                  )}

                {currentSupervisor &&
                  supervisorAccount?.guard_id === currentSupervisor.guard_id && (
                    <p className="mt-3 text-xs text-slate-400">
                      نام کاربری این حساب با شناسه ثابت پروژه ساخته می‌شود و
                      هنگام تغییر سرپرست، حساب به نگهبان جدید منتقل خواهد شد.
                    </p>
                  )}
              </div>

              {!activeGuards || activeGuards.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#101827] p-5 text-center">
                  <UserRound
                    size={28}
                    className="mx-auto mb-3 text-slate-500"
                  />
                  <p className="font-bold text-slate-300">
                    نگهبان فعالی برای انتخاب وجود ندارد.
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    ابتدا باید اطلاعات نگهبانان در سامانه ثبت و فعال شود.
                  </p>
                </div>
              ) : (
                <form
                  action={saveProjectGuardSupervisorAction}
                  className="rounded-2xl border border-white/[0.07] bg-[#101827] p-4 sm:p-5"
                >
                  <input type="hidden" name="project_id" value={id} />

                  <label
                    htmlFor="supervisor_guard_id"
                    className="mb-3 block text-sm font-bold text-slate-200"
                  >
                    انتخاب نگهبان
                  </label>

                  <select
                    id="supervisor_guard_id"
                    name="guard_id"
                    required
                    defaultValue={currentSupervisor?.guard_id || ""}
                    className="w-full rounded-xl border border-white/10 bg-[#1B293C] px-4 py-3 text-sm text-white outline-none transition focus:border-violet-400"
                  >
                    <option value="" disabled>
                      یک نگهبان را انتخاب کنید
                    </option>

                    {activeGuards.map((guard) => (
                      <option key={guard.id} value={guard.id}>
                        {guardName(guard)}
                        {guard.personnel_code
                          ? ` — کد ${guard.personnel_code}`
                          : ""}
                      </option>
                    ))}
                  </select>

                  <p className="mt-3 text-xs leading-6 text-slate-500">
                    با ثبت انتخاب جدید، مسئولیت سرپرست قبلی خاتمه می‌یابد،
                    سابقه آن حفظ می‌شود و حساب اختصاصی پروژه به سرپرست جدید
                    منتقل خواهد شد.
                  </p>

                  <button
                    type="submit"
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400"
                  >
                    <ShieldCheck size={18} />
                    ثبت سرپرست پروژه
                  </button>
                </form>
              )}
            </>
          )}
              {currentSupervisor && (
                <form
                  action={endProjectGuardSupervisorAction}
                  className="mt-5 rounded-2xl border border-red-400/20 bg-red-400/5 p-4"
                >
                  <input type="hidden" name="project_id" value={id} />
                  <p className="text-sm leading-6 text-red-200">
                    با خاتمه مسئولیت، دسترسی حساب سرپرست فعلی نیز غیرفعال و
                    اطلاعات حساب آن آرشیو می‌شود. سوابق مسئولیت حفظ خواهند شد.
                  </p>
                  <button
                    type="submit"
                    className="mt-4 w-full rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-black text-red-200 transition hover:bg-red-500/20"
                  >
                    خاتمه مسئولیت سرپرست فعلی
                  </button>
                </form>
              )}

        </section>

        {/* بخش تخصیص نگهبانان عادی پروژه */}
        <section className="mb-6 rounded-3xl border border-emerald-400/10 bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <UserPlus className="text-emerald-300" size={23} />
            <div>
              <h2 className="font-black text-white">
                تخصیص نگهبانان پروژه
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                افزودن نیروی اصلی یا موقت به پروژه
              </p>
            </div>
          </div>

          {guardsError || assignmentsError ? (
            <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
              دریافت اطلاعات نگهبانان یا سوابق تخصیص با خطا مواجه شد.
              عملیات تخصیص تا رفع خطا در دسترس نیست.
            </div>
          ) : (
            <>
              {!activeGuards || activeGuards.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#101827] p-5 text-center">
                  <UserRound
                    size={28}
                    className="mx-auto mb-3 text-slate-500"
                  />
                  <p className="font-bold text-slate-300">
                    نگهبان فعالی برای تخصیص وجود ندارد.
                  </p>
                </div>
              ) : (
                <form
                  action={assignProjectGuardAction}
                  className="mb-7 rounded-2xl border border-white/[0.07] bg-[#101827] p-4 sm:p-5"
                >
                  <input type="hidden" name="project_id" value={id} />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="assignment_guard_id"
                        className="mb-2 block text-sm font-bold text-slate-200"
                      >
                        انتخاب نگهبان
                      </label>

                      <select
                        id="assignment_guard_id"
                        name="guard_id"
                        required
                        defaultValue=""
                        className="w-full rounded-xl border border-white/10 bg-[#1B293C] px-3 py-3 text-sm text-white outline-none focus:border-emerald-400"
                      >
                        <option value="" disabled>
                          نام یا کد پرسنلی را انتخاب کنید
                        </option>

                        {activeGuards.map((guard) => (
                          <option key={guard.id} value={guard.id}>
                            {guardName(guard)}
                            {guard.personnel_code
                              ? ` — کد ${guard.personnel_code}`
                              : ""}
                          </option>
                        ))}
                      </select>

                      <p className="mt-2 text-[11px] text-slate-500">
                        برای جست‌وجو، فهرست را باز کنید و نام یا کد را تایپ کنید.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="assignment_type"
                        className="mb-2 block text-sm font-bold text-slate-200"
                      >
                        نوع تخصیص
                      </label>

                      <select
                        id="assignment_type"
                        name="assignment_type"
                        required
                        defaultValue="primary"
                        className="w-full rounded-xl border border-white/10 bg-[#1B293C] px-3 py-3 text-sm text-white outline-none focus:border-emerald-400"
                      >
                        <option value="primary">
                          نیروی اصلی
                        </option>
                        <option value="temporary">
                          نیروی موقت
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-amber-400/10 bg-amber-400/5 p-3 text-xs leading-6 text-amber-200">
                    هر نگهبان فقط می‌تواند یک تخصیص اصلی فعال داشته باشد.
                    تخصیص موقت مستقل است؛ اما تخصیص‌های موقت هم‌زمان
                    برای یک نگهبان مجاز نیستند.
                  </div>

                  <button
                    type="submit"
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-black text-[#071523] transition hover:bg-emerald-400"
                  >
                    <UserPlus size={18} />
                    ثبت تخصیص نگهبان
                  </button>
                </form>
              )}

              {/* تخصیص‌های فعال */}
              <div className="mb-7">
                <div className="mb-4 flex items-center gap-2">
                  <UserCheck className="text-emerald-300" size={19} />
                  <h3 className="font-black text-white">
                    نگهبانان فعال این پروژه
                  </h3>
                  <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-xs text-emerald-300">
                    {activeAssignments?.length || 0}
                  </span>
                </div>

                {!activeAssignments || activeAssignments.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#101827] p-5 text-center text-sm text-slate-400">
                    هنوز نگهبانی به این پروژه تخصیص داده نشده است.
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {activeAssignments.map((assignment) => (
                      <div
                        key={assignment.id}
                        className="rounded-2xl border border-white/[0.07] bg-[#101827] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-white">
                              {guardName(assignment.guard)}
                            </p>

                            {assignment.guard?.personnel_code && (
                              <p className="mt-1 text-xs text-slate-400">
                                کد پرسنلی:{" "}
                                {assignment.guard.personnel_code}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                              <span
                                className={`rounded-lg px-2 py-1 ${
                                  assignment.assignment_type === "primary"
                                    ? "bg-cyan-400/10 text-cyan-300"
                                    : "bg-amber-400/10 text-amber-300"
                                }`}
                              >
                                نیروی {assignmentTypeLabel(assignment.assignment_type)}
                              </span>

                              <span className="flex items-center gap-1">
                                <CalendarDays size={13} />
                                شروع: {formatDate(assignment.start_at)}
                              </span>
                            </div>
                          </div>

                          <form action={endProjectGuardAssignmentAction}>
                            <input
                              type="hidden"
                              name="project_id"
                              value={id}
                            />
                            <input
                              type="hidden"
                              name="assignment_id"
                              value={assignment.id}
                            />

                            <button
                              type="submit"
                              className="flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-400/20"
                            >
                              <UserMinus size={15} />
                              خاتمه تخصیص
                            </button>
                          </form>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* تاریخچه تخصیص‌ها */}
              <div>
                <div className="mb-4 flex items-center gap-2">
                  <History className="text-slate-300" size={19} />
                  <h3 className="font-black text-white">
                    سوابق تخصیص نگهبانان
                  </h3>
                  <span className="rounded-full bg-white/10 px-2 py-1 text-xs text-slate-300">
                    {assignmentHistory?.length || 0}
                  </span>
                </div>

                {!assignmentHistory || assignmentHistory.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#101827] p-5 text-center text-sm text-slate-500">
                    سابقه خاتمه‌یافته‌ای برای این پروژه ثبت نشده است.
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {assignmentHistory.map((assignment) => (
                      <div
                        key={assignment.id}
                        className="rounded-2xl border border-white/[0.07] bg-[#101827] p-4"
                      >
                        <p className="font-bold text-slate-200">
                          {guardName(assignment.guard)}
                        </p>

                        {assignment.guard?.personnel_code && (
                          <p className="mt-1 text-xs text-slate-500">
                            کد پرسنلی: {assignment.guard.personnel_code}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-400">
                          <span>
                            نوع: {assignmentTypeLabel(assignment.assignment_type)}
                          </span>
                          <span>
                            شروع: {formatDate(assignment.start_at)}
                          </span>
                          <span>
                            پایان: {formatDate(assignment.end_at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        <footer className="mt-8 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600">
          <Building2 size={14} />
          ERFAN MANAGER · {project.project_name}
        </footer>
      </div>
    </main>
  );
}
