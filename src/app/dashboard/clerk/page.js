import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { redirect } from "next/navigation";
import { logoutAction } from "../actions";
import StaffCommandReportInbox from "../../../components/StaffCommandReportInbox";
export const instant = false;

export default async function ClerkDashboard() {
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
    profile.role !== "clerk" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] p-5 text-white"
    >
      <div className="mx-auto max-w-2xl p-4">
        <StaffCommandReportInbox userId={user.id} />
      </div>

      <div className="mx-auto max-w-xl space-y-6">

        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <h1 className="text-xl font-black">
            پنل دفترداری
          </h1>

          <p className="mt-3 text-slate-300">
            خوش آمدید، {profile.full_name}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            سامانه مدیریت مؤسسه عرفان
          </p>
        </header>

        <section className="rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5">
          <h2 className="text-lg font-bold">
            حضور و غیاب
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            ثبت ورود، ثبت خروج و مشاهده سوابق حضور
          </p>

          <Link
            href="/attendance"
            className="mt-4 block rounded-xl bg-emerald-600 p-3 text-center font-bold hover:bg-emerald-700"
          >
            ورود به سامانه حضور و غیاب
          </Link>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <h2 className="font-bold">
            امکانات دفترداری
          </h2>

          <p className="mt-3 text-sm leading-8 text-slate-400">
            بخش ثبت و پیگیری امور دفتری، مکاتبات و
            بایگانی اسناد در مراحل بعدی توسعه خواهد یافت.
          </p>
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
