import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { redirect } from "next/navigation";
import { logoutAction } from "../actions";
import StaffCommandReportInbox from "../../../components/StaffCommandReportInbox";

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
    <main dir="rtl" className="min-h-screen bg-slate-950 p-5 text-white">
      <div className="mx-auto max-w-xl space-y-6">
        <StaffCommandReportInbox userId={user.id} />

        <header className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h1 className="text-xl font-bold">پنل حسابداری</h1>
          <p className="mt-2 text-slate-400">
            {profile.full_name}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            سامانه مدیریت مؤسسه عرفان
          </p>
        </header>

        <section className="rounded-2xl border border-emerald-800 bg-emerald-950/40 p-5">
          <h2 className="text-lg font-bold">حضور و غیاب</h2>
          <p className="mt-2 text-sm text-slate-400">
            ثبت ورود، خروج و مشاهده سوابق حضور
          </p>

          <Link
            href="/attendance"
            className="mt-4 block rounded-xl bg-emerald-600 p-3 text-center font-bold hover:bg-emerald-700"
          >
            ورود به سامانه حضور و غیاب
          </Link>
        </section>

        <section className="rounded-2xl border border-sky-800 bg-sky-950/30 p-5">
          <h2 className="text-lg font-bold">گزارش کارکرد نگهبانان</h2>
          <p className="mt-2 text-sm text-slate-400">
            مشاهده گزارش‌های کارکرد تأییدشده توسط مدیر شیفت یا مدیرعامل،
            همراه با جزئیات حضور و اضافه‌کاری نگهبانان
          </p>

          <Link
            href="/dashboard/accountant/work-reports"
            className="mt-4 block rounded-xl bg-sky-600 p-3 text-center font-bold hover:bg-sky-700"
          >
            مشاهده گزارش‌های تأییدشده
          </Link>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="font-bold">امکانات حسابداری</h2>
          <p className="mt-3 text-sm text-slate-400">
            بخش مدیریت امور مالی و حسابداری مؤسسه
            در مراحل بعدی توسعه خواهد یافت.
          </p>
        </section>

        <form action={logoutAction}>
          <button
            className="w-full rounded-xl border border-red-800 p-3 text-red-400"
          >
            خروج از حساب
          </button>
        </form>

      </div>
    </main>
  );
}
