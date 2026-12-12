import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";
import TicketsPanel from "./TicketsPanel";


export default async function RepresentativeTicketsPage() {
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
    .select("project_id")
    .eq("linked_profile_id", user.id)
    .eq("is_active", true);

  const projectIds = [
    ...new Set((assignments || []).map((item) => item.project_id)),
  ];

  let projects = [];
  let loadError = Boolean(assignmentsError);

  if (projectIds.length > 0) {
    const { data, error } = await supabase
      .from("projects")
      .select("id, project_name")
      .in("id", projectIds)
      .eq("is_active", true)
      .order("project_name");

    projects = data || [];
    loadError = loadError || Boolean(error);
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] p-4 text-white sm:p-5"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <h1 className="text-xl font-black text-cyan-300">
            سامانه تیکتینگ نماینده
          </h1>
          <p className="mt-3 text-sm text-slate-300">
            خوش آمدید، {profile.full_name || "نماینده محترم"}
          </p>
          <p className="mt-2 text-xs leading-6 text-slate-500">
            ثبت درخواست، گزارش مشکل و پیگیری پاسخ کارشناسان
          </p>
          <Link
            href="/dashboard/project-representative"
            className="mt-4 inline-block rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
          >
            بازگشت به پنل نماینده
          </Link>
        </header>

        {loadError && (
          <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-sm text-amber-300">
            دریافت فهرست پروژه‌ها با خطا مواجه شد.
          </p>
        )}

        <TicketsPanel projects={projects} />
      </div>
    </main>
  );
}

export const instant = false;
