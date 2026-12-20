import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import EvaluationForm from "./EvaluationForm";

export const instant = false;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RESULT_MESSAGES = {
  saved: {
    tone: "border-emerald-400/20 bg-emerald-400/5 text-emerald-300",
    text: "ارزیابی با موفقیت ثبت شد.",
  },
  invalid: {
    tone: "border-amber-400/20 bg-amber-400/5 text-amber-300",
    text: "اطلاعات فرم کامل نبود. همه معیارها و امتیاز کلی را انتخاب کنید.",
  },
  failed: {
    tone: "border-red-400/20 bg-red-400/5 text-red-300",
    text:
      "ثبت ارزیابی انجام نشد. فعال بودن گشت و اتصال نگهبان به پروژه را بررسی کنید.",
  },
};

function pickParam(value) {
  return typeof value === "string" ? value : "";
}

function guardDisplayName(guard) {
  return [guard.full_name, guard.family_name].filter(Boolean).join(" ");
}

function formatTime(value) {
  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

function Shell({ children }) {
  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] p-4 text-white sm:p-5"
    >
      <div className="mx-auto max-w-2xl space-y-5">{children}</div>
    </main>
  );
}

export default async function InspectorEvaluationsPage({ searchParams }) {
  await connection();

  const params = await searchParams;

  const requestedProject = pickParam(params?.project);
  const requestedGuard = pickParam(params?.guard);
  const result = pickParam(params?.result);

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

  if (!profile || profile.role !== "inspector" || !profile.is_active) {
    redirect("/dashboard");
  }

  const { data: patrol } = await supabase
    .from("inspection_patrols")
    .select("id, started_at")
    .eq("inspector_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!patrol) {
    return (
      <Shell>
        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <h1 className="text-xl font-black">ارزیابی نگهبانان</h1>

          <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-7 text-amber-300">
            برای ارزیابی نگهبانان ابتدا باید گشت بازرسی را آغاز کنید.
          </p>

          <Link
            href="/dashboard/inspector"
            className="mt-4 block rounded-xl bg-emerald-600 p-3 text-center font-bold hover:bg-emerald-700"
          >
            بازگشت به پنل بازرسی
          </Link>
        </header>
      </Shell>
    );
  }

  const { data: projects } = await supabase
    .from("projects")
    .select("id, project_name")
    .eq("is_active", true)
    .order("project_name");

  const projectList = projects || [];

  const selectedProject = UUID_RE.test(requestedProject)
    ? projectList.find((project) => project.id === requestedProject) || null
    : null;

  let roster = [];
  let rosterFailed = false;
  let patrolEvaluations = [];

  if (selectedProject) {
    const { data, error } = await supabase.rpc(
      "get_inspector_project_roster",
      { p_project_id: selectedProject.id }
    );

    if (error) {
      console.error("INSPECTOR ROSTER ERROR:", error);
      rosterFailed = true;
    } else {
      roster = data || [];
    }

    const { data: evaluations } = await supabase
      .from("guard_evaluations")
      .select("id, guard_id, star_rating, evaluated_at")
      .eq("patrol_id", patrol.id)
      .eq("project_id", selectedProject.id)
      .order("evaluated_at", { ascending: false });

    patrolEvaluations = evaluations || [];
  }

  const selectedGuard =
    selectedProject && UUID_RE.test(requestedGuard)
      ? roster.find((guard) => guard.guard_id === requestedGuard) || null
      : null;

  const evaluationsByGuard = new Map();

  for (const evaluation of patrolEvaluations) {
    const list = evaluationsByGuard.get(evaluation.guard_id) || [];
    list.push(evaluation);
    evaluationsByGuard.set(evaluation.guard_id, list);
  }

  const banner = RESULT_MESSAGES[result] || null;

  return (
    <Shell>
      <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-black">ارزیابی نگهبانان</h1>

          <Link
            href="/dashboard/inspector"
            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
          >
            پنل بازرسی
          </Link>
        </div>

        <p className="mt-3 text-xs text-slate-400">
          گشت فعال از {formatTime(patrol.started_at)}
        </p>
      </header>

      {banner && (
        <p
          className={`rounded-xl border p-4 text-sm leading-7 ${banner.tone}`}
        >
          {banner.text}
        </p>
      )}

      {!selectedProject && (
        <section className="space-y-3 rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <h2 className="text-lg font-bold">انتخاب پروژه</h2>

          {projectList.length === 0 ? (
            <p className="rounded-xl bg-amber-400/5 p-3 text-sm leading-7 text-amber-300">
              در حال حاضر پروژه فعالی برای ارزیابی وجود ندارد.
            </p>
          ) : (
            <ul className="space-y-2">
              {projectList.map((project) => (
                <li key={project.id}>
                  <Link
                    href={`/dashboard/inspector/evaluations?project=${project.id}`}
                    className="block rounded-xl border border-white/10 bg-[#101827] p-4 font-bold hover:border-cyan-400"
                  >
                    {project.project_name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {selectedProject && !selectedGuard && (
        <section className="space-y-3 rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400">پروژه</p>
              <h2 className="text-lg font-bold">
                {selectedProject.project_name}
              </h2>
            </div>

            <Link
              href="/dashboard/inspector/evaluations"
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
            >
              تغییر پروژه
            </Link>
          </div>

          {rosterFailed ? (
            <p className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm leading-7 text-red-300">
              دریافت فهرست نگهبانان انجام نشد. دوباره تلاش کنید.
            </p>
          ) : roster.length === 0 ? (
            <p className="rounded-xl border border-white/10 p-4 text-sm leading-7 text-slate-400">
              نگهبان فعالی به این پروژه متصل نیست.
            </p>
          ) : (
            <ul className="space-y-2">
              {roster.map((guard) => {
                const done = evaluationsByGuard.get(guard.guard_id) || [];

                return (
                  <li key={guard.guard_id}>
                    <Link
                      href={`/dashboard/inspector/evaluations?project=${selectedProject.id}&guard=${guard.guard_id}`}
                      className="block rounded-xl border border-white/10 bg-[#101827] p-4 hover:border-cyan-400"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold">
                            {guardDisplayName(guard) || "نگهبان بدون نام"}
                          </p>

                          {guard.personnel_code && (
                            <p className="mt-1 text-xs text-slate-400">
                              کد پرسنلی: {guard.personnel_code}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          {guard.is_project_supervisor && (
                            <span className="rounded-full bg-cyan-500/10 px-3 py-1 text-xs text-cyan-300">
                              سرپرست
                            </span>
                          )}

                          {guard.assignment_type === "temporary" && (
                            <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
                              موقت
                            </span>
                          )}

                          {done.length > 0 && (
                            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                              {done.length} ارزیابی در این گشت
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {selectedProject && selectedGuard && (
        <section className="space-y-4 rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400">
                {selectedProject.project_name}
              </p>

              <h2 className="mt-1 text-lg font-bold">
                {guardDisplayName(selectedGuard) || "نگهبان بدون نام"}
              </h2>

              {selectedGuard.personnel_code && (
                <p className="mt-1 text-xs text-slate-400">
                  کد پرسنلی: {selectedGuard.personnel_code}
                </p>
              )}
            </div>

            <Link
              href={`/dashboard/inspector/evaluations?project=${selectedProject.id}`}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
            >
              فهرست نگهبانان
            </Link>
          </div>

          {(evaluationsByGuard.get(selectedGuard.guard_id) || []).length >
            0 && (
            <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-6 text-amber-300">
              برای این نگهبان در همین گشت قبلاً ارزیابی ثبت کرده‌اید
              (آخرین: {formatTime(
                evaluationsByGuard.get(selectedGuard.guard_id)[0]
                  .evaluated_at
              )}). ارزیابی جدید به‌عنوان رکورد مستقل ذخیره می‌شود.
            </p>
          )}

          <EvaluationForm
            key={`${selectedProject.id}-${selectedGuard.guard_id}-${result}`}
            projectId={selectedProject.id}
            guardId={selectedGuard.guard_id}
          />
        </section>
      )}
    </Shell>
  );
}
