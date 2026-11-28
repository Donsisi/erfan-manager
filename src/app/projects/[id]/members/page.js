
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  Building2,
  UserPlus,
  Users,
  UserCheck,
  UserX,
} from "lucide-react";

import { createClient } from "../../../../lib/supabase/server";
import {
  saveProjectMemberAction,
  deactivateProjectMemberAction,
} from "./actions";

export const instant = false;

export const metadata = {
  title: "مدیریت اعضای پروژه | عرفان منیجر",
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#101827] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/50";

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

  const { data: memberships, error: membershipsError } = await supabase
    .from("project_members")
    .select("user_id, member_role, is_active, created_at")
    .eq("project_id", id)
    .order("created_at", { ascending: true });

  const memberIds = (memberships || []).map((item) => item.user_id);

  const { data: memberProfiles } = memberIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, role, is_active")
        .in("id", memberIds)
    : { data: [] };

  const profileMap = new Map(
    (memberProfiles || []).map((item) => [item.id, item])
  );

  // فقط کاربران فعال با نقش مدیر شیفت مجاز به عضویت در پروژه هستند.
  const { data: availableUsers, error: usersError } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("is_active", true)
    .eq("role", "shift_manager")
    .order("full_name", { ascending: true });

  const activeMemberIds = new Set(
    (memberships || [])
      .filter((item) => item.is_active)
      .map((item) => item.user_id)
  );

  const candidates = (availableUsers || []).filter(
    (item) => !activeMemberIds.has(item.id)
  );

  const roleLabels = {
    project_representative: "نماینده پروژه",
    board_member: "عضو هیئت‌مدیره",
  };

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
                اعضای پروژه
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

        <section className="mb-7 rounded-3xl border border-cyan-400/10 bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <UserPlus className="text-cyan-300" size={22} />
            <div>
              <h2 className="font-black text-white">افزودن عضو جدید</h2>
              <p className="mt-1 text-xs text-slate-400">
                فقط کاربران فعال با نقش مدیر شیفت قابل انتخاب هستند.
              </p>
            </div>
          </div>

          {usersError ? (
            <p className="rounded-xl bg-red-400/10 p-4 text-sm text-red-300">
              دریافت فهرست کاربران با خطا مواجه شد.
            </p>
          ) : candidates.length === 0 ? (
            <p className="rounded-xl border border-white/10 p-4 text-sm text-slate-400">
              مدیر شیفت فعال دیگری برای افزودن به این پروژه وجود ندارد.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {candidates.map((candidate) => (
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

                  <p className="font-bold text-white">
                    {candidate.full_name || "بدون نام"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    نقش سامانه: مدیر شیفت
                  </p>

                  <label className="mt-4 block">
                    <span className="mb-2 block text-xs text-slate-400">
                      نقش در این پروژه
                    </span>
                    <select
                      name="member_role"
                      defaultValue="board_member"
                      className={inputClass}
                    >
                      <option value="project_representative">
                        نماینده پروژه
                      </option>
                      <option value="board_member">
                        عضو هیئت‌مدیره
                      </option>
                    </select>
                  </label>

                  <button
                    type="submit"
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-black text-[#071523] hover:bg-cyan-400"
                  >
                    <UserPlus size={17} />
                    افزودن به پروژه
                  </button>
                </form>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-black text-white">اعضای ثبت‌شده</h2>
              <p className="mt-1 text-xs text-slate-500">
                فهرست عضویت‌های این پروژه
              </p>
            </div>
            <span className="rounded-lg bg-cyan-400/10 px-3 py-2 text-xs font-bold text-cyan-300">
              {(memberships || []).filter((item) => item.is_active).length} عضو فعال
            </span>
          </div>

          {membershipsError ? (
            <p className="rounded-xl bg-red-400/10 p-4 text-sm text-red-300">
              دریافت اعضای پروژه با خطا مواجه شد.
            </p>
          ) : !memberships?.length ? (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-400">
              هنوز عضوی برای این پروژه ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {memberships.map((membership) => {
                const member = profileMap.get(membership.user_id);

                return (
                  <div
                    key={membership.user_id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#101827] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                        <UserCheck size={20} />
                      </div>
                      <div>
                        <p className="font-bold text-white">
                          {member?.full_name || "کاربر نامشخص"}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {roleLabels[membership.member_role] || membership.member_role}
                        </p>
                        <span
                          className={`mt-2 inline-block text-[10px] ${
                            membership.is_active
                              ? "text-emerald-300"
                              : "text-slate-500"
                          }`}
                        >
                          {membership.is_active ? "عضویت فعال" : "غیرفعال"}
                        </span>
                      </div>
                    </div>

                    {membership.is_active && (
                      <form action={deactivateProjectMemberAction}>
                        <input
                          type="hidden"
                          name="project_id"
                          value={id}
                        />
                        <input
                          type="hidden"
                          name="user_id"
                          value={membership.user_id}
                        />
                        <button
                          type="submit"
                          className="flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2.5 text-xs font-bold text-red-300 hover:bg-red-400/10"
                        >
                          <UserX size={15} />
                          غیرفعال‌سازی
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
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
