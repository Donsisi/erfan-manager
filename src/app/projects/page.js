import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  Building2,
  MapPin,
  Plus,
  ShieldCheck,
  Users,
  Pencil,
} from "lucide-react";
import { createClient } from "../../lib/supabase/server";
import {
  createProjectAction,
  updateProjectAction,
} from "./actions";

export const instant = false;

export const metadata = {
  title: "مدیریت پروژه‌ها | عرفان منیجر",
};

export default async function ProjectsPage() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    !["ceo", "admin"].includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  const isAdmin = profile.role === "admin";
  const backHref = isAdmin ? "/dashboard/admin" : "/dashboard";

  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select(
      "id, project_name, client_name, address, notes, is_active, created_at"
    )
    .order("created_at", { ascending: false });

  const inputClass =
    "w-full min-w-0 rounded-xl border border-white/10 bg-[#101827] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/50";

  const labelClass = "block text-xs font-bold text-slate-300";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] px-4 py-6 text-slate-200 sm:px-7 sm:py-9"
    >
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <Building2 size={26} />
            </div>

            <div>
              <h1 className="text-xl font-black text-white">
                مدیریت پروژه‌ها
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                تعریف و مدیریت پروژه‌های مؤسسه
              </p>
            </div>
          </div>

          <Link
            href={backHref}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-slate-300 transition hover:bg-white/10"
          >
            <ArrowRight size={16} />
            بازگشت به داشبورد
          </Link>
        </header>

        <section className="mb-8 rounded-3xl border border-cyan-400/10 bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <Plus size={21} />
            </div>

            <div>
              <h2 className="font-black text-white">تعریف پروژه جدید</h2>
              <p className="mt-1 text-xs text-slate-500">
                اطلاعات اولیه پروژه را وارد کنید.
              </p>
            </div>
          </div>

          <form
            action={createProjectAction}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label className={labelClass}>
              <span className="mb-2 block">نام پروژه *</span>
              <input
                name="project_name"
                required
                maxLength={150}
                placeholder="مثلاً مجتمع مسکونی سپهر"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              <span className="mb-2 block">نام کارفرما</span>
              <input
                name="client_name"
                maxLength={150}
                placeholder="نام شخص یا مجموعه کارفرما"
                className={inputClass}
              />
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span className="mb-2 block">نشانی پروژه</span>
              <input
                name="address"
                maxLength={500}
                placeholder="نشانی کامل محل پروژه"
                className={inputClass}
              />
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span className="mb-2 block">توضیحات</span>
              <textarea
                name="notes"
                rows={3}
                maxLength={2000}
                placeholder="توضیحات تکمیلی درباره پروژه..."
                className={`${inputClass} resize-y leading-7`}
              />
            </label>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3.5 text-sm font-black text-[#071523] transition hover:bg-cyan-400 sm:w-auto"
              >
                <Plus size={18} />
                ثبت پروژه
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-white">فهرست پروژه‌ها</h2>
              <p className="mt-1 text-xs text-slate-500">
                پروژه‌های ثبت‌شده در سامانه
              </p>
            </div>

            <span className="shrink-0 rounded-lg border border-cyan-400/15 bg-cyan-400/5 px-3 py-2 text-xs font-bold text-cyan-300">
              {projects?.length || 0} پروژه
            </span>
          </div>

          {projectsError ? (
            <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm leading-7 text-red-300">
              دریافت فهرست پروژه‌ها با خطا مواجه شد.
            </div>
          ) : !projects?.length ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center">
              <Building2 className="mx-auto text-slate-600" size={34} />

              <p className="mt-4 text-sm font-bold text-slate-300">
                هنوز پروژه‌ای ثبت نشده است.
              </p>

              <p className="mt-2 text-xs text-slate-500">
                از فرم بالا اولین پروژه را تعریف کنید.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#101827] p-4 sm:p-5"
                >
                  <div className="flex min-w-0 flex-col gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                        <Building2 size={22} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="break-words font-black text-white">
                          {project.project_name}
                        </h3>

                        <p className="mt-1 break-words text-xs text-slate-500">
                          {project.client_name || "کارفرما ثبت نشده"}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`w-fit max-w-full rounded-lg px-3 py-1.5 text-xs font-bold ${
                        project.is_active
                          ? "bg-emerald-400/10 text-emerald-300"
                          : "bg-slate-500/10 text-slate-400"
                      }`}
                    >
                      {project.is_active ? "فعال" : "غیرفعال"}
                    </span>
                  </div>

                  {project.address && (
                    <p className="mt-4 flex min-w-0 items-start gap-2 break-words text-xs leading-6 text-slate-400">
                      <MapPin
                        size={15}
                        className="mt-1 shrink-0 text-slate-500"
                      />
                      <span className="min-w-0">{project.address}</span>
                    </p>
                  )}

                  {project.notes && (
                    <p className="mt-2 break-words text-xs leading-6 text-slate-500">
                      {project.notes}
                    </p>
                  )}

                  <details className="mt-4 overflow-hidden rounded-xl border border-amber-400/20 bg-amber-400/[0.03]">
                    <summary className="flex cursor-pointer list-none items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-amber-300 transition hover:bg-amber-400/5">
                      <Pencil size={15} />
                      ویرایش اطلاعات پروژه
                    </summary>

                    <form
                      action={updateProjectAction}
                      className="grid gap-4 border-t border-white/10 p-4"
                    >
                      <input
                        type="hidden"
                        name="project_id"
                        value={project.id}
                      />

                      <label className={labelClass}>
                        <span className="mb-2 block">نام پروژه *</span>
                        <input
                          name="project_name"
                          required
                          maxLength={150}
                          defaultValue={project.project_name}
                          className={inputClass}
                        />
                      </label>

                      <label className={labelClass}>
                        <span className="mb-2 block">نام کارفرما</span>
                        <input
                          name="client_name"
                          maxLength={150}
                          defaultValue={project.client_name || ""}
                          className={inputClass}
                        />
                      </label>

                      <label className={labelClass}>
                        <span className="mb-2 block">نشانی پروژه</span>
                        <textarea
                          name="address"
                          rows={2}
                          maxLength={500}
                          defaultValue={project.address || ""}
                          className={`${inputClass} resize-y leading-7`}
                        />
                      </label>

                      <label className={labelClass}>
                        <span className="mb-2 block">توضیحات</span>
                        <textarea
                          name="notes"
                          rows={3}
                          maxLength={2000}
                          defaultValue={project.notes || ""}
                          className={`${inputClass} resize-y leading-7`}
                        />
                      </label>

                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#1B293C] p-3 text-xs font-bold text-slate-300">
                        <input
                          type="checkbox"
                          name="is_active"
                          defaultChecked={project.is_active}
                          className="h-4 w-4 accent-cyan-400"
                        />
                        پروژه فعال باشد
                      </label>

                      <button
                        type="submit"
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-[#1B1608] transition hover:bg-amber-300"
                      >
                        <Pencil size={16} />
                        ذخیره تغییرات
                      </button>
                    </form>
                  </details>

                  {!isAdmin && (
                    <Link
                      href={`/projects/${project.id}/members`}
                      className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-4 py-3 text-xs font-bold text-cyan-300 transition hover:bg-cyan-400/10"
                    >
                      <Users size={15} />
                      مدیریت اعضای پروژه
                    </Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-8 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600">
          <ShieldCheck size={14} />
          ERFAN MANAGER · مدیریت پروژه‌ها
        </footer>
      </div>
    </main>
  );
}
