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
} from "lucide-react";

import { createClient } from "../../../../lib/supabase/server";
import {
  saveProjectMemberAction,
  saveProjectGuardSupervisorAction,
} from "./actions";

export const instant = false;

export const metadata = {
  title: "مدیریت نماینده و سرپرست پروژه | عرفان منیجر",
};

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
    .select("id, project_name, client_name")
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

  const representativeCandidates = (representativeProfiles || []).filter(
    (item) =>
      !linkedToOtherProjects.has(item.id) &&
      item.id !== projectRepresentative?.linked_profile_id
  );

  const currentRepresentativeProfile = projectRepresentative?.linked_profile_id
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("id", projectRepresentative.linked_profile_id)
        .maybeSingle()
    : { data: null };

  // فهرست تمام نگهبانان فعال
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
                مدیریت نماینده و سرپرست پروژه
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
                  <input
                    type="hidden"
                    name="user_id"
                    value={candidate.id}
                  />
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
        <section className="rounded-3xl border border-violet-400/10 bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <ShieldCheck className="text-violet-300" size={23} />

            <div>
              <h2 className="font-black text-white">
                سرپرست نگهبان پروژه
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                انتخاب سرپرست از میان نگهبانان ثبت‌شده و فعال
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
                    {currentSupervisor.guard?.full_name || "نام ثبت نشده"}
                  </p>

                  {currentSupervisor.guard?.personnel_code && (
                    <p className="mt-2 text-xs text-slate-400">
                      کد پرسنلی:{" "}
                      {currentSupervisor.guard.personnel_code}
                    </p>
                  )}

                  <p className="mt-2 text-[11px] text-slate-500">
                    تاریخ شروع مسئولیت:{" "}
                    {new Date(currentSupervisor.start_at).toLocaleDateString(
                      "fa-IR"
                    )}
                  </p>
                </div>
              ) : (
                <div className="mb-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4">
                  <p className="text-sm text-amber-200">
                    هنوز سرپرست نگهبانی برای این پروژه تعیین نشده است.
                  </p>
                </div>
              )}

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
                    htmlFor="guard_id"
                    className="mb-3 block text-sm font-bold text-slate-200"
                  >
                    انتخاب نگهبان
                  </label>

                  <select
                    id="guard_id"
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
                        {guard.full_name || "بدون نام"}
                        {guard.personnel_code
                          ? ` — کد ${guard.personnel_code}`
                          : ""}
                      </option>
                    ))}
                  </select>

                  <p className="mt-3 text-xs leading-6 text-slate-500">
                    با ثبت انتخاب جدید، مسئولیت سرپرست قبلی خاتمه می‌یابد
                    و سابقه آن حفظ می‌شود. در هر پروژه فقط یک سرپرست فعال
                    خواهد بود.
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
        </section>

        <footer className="mt-8 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600">
          <Building2 size={14} />
          ERFAN MANAGER · {project.project_name}
        </footer>
      </div>
    </main>
  );
}
