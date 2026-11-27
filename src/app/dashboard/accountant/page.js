import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { redirect } from "next/navigation";
import { logoutAction } from "../actions";

export const instant = false;

export default async function AccountantDashboard() {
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
    profile.role !== "accountant" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-5">
      <div className="max-w-xl mx-auto space-y-6">

        <header className="rounded-2xl bg-slate-900 border border-slate-800 p-5">
          <h1 className="text-xl font-bold">پنل حسابداری</h1>
          <p className="text-slate-400 mt-2">
            {profile.full_name}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            سامانه مدیریت مؤسسه رهبران
          </p>
        </header>

        <section className="rounded-2xl border border-emerald-800 bg-emerald-950/40 p-5">
          <h2 className="font-bold text-lg">حضور و غیاب</h2>
          <p className="text-sm text-slate-400 mt-2">
            ثبت ورود، خروج و مشاهده سوابق حضور
          </p>

          <Link
            href="/attendance"
            className="block text-center mt-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 p-3 font-bold"
          >
            ورود به سامانه حضور و غیاب
          </Link>
        </section>

        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5">
          <h2 className="font-bold">امکانات حسابداری</h2>
          <p className="text-sm text-slate-400 mt-3">
            بخش مدیریت امور مالی و حسابداری مؤسسه
            در مراحل بعدی توسعه خواهد یافت.
          </p>
        </section>

        <form action={logoutAction}>
          <button
            className="w-full rounded-xl border border-red-800 text-red-400 p-3"
          >
            خروج از حساب
          </button>
        </form>

      </div>
    </main>
  );
}
