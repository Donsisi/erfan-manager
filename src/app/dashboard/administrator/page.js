
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { logoutAction } from "../actions";
import {
  ShoppingCart,
  ClipboardList,
  Receipt,
  PackageCheck,
  FileText,
  ShieldCheck,
  LogOut,
  Clock,
} from "lucide-react";

export const instant = false;

const modules = [
  {
    title: "درخواست خرید",
    description: "ثبت و پیگیری درخواست کالا و تجهیزات",
    icon: ShoppingCart,
  },
  {
    title: "درخواست‌های ارجاع‌شده",
    description: "مشاهده دستورات و درخواست‌های مدیرعامل",
    icon: ClipboardList,
  },
  {
    title: "ثبت هزینه و فاکتور",
    description: "ثبت اطلاعات خرید و هزینه‌های انجام‌شده",
    icon: Receipt,
  },
  {
    title: "تحویل و تأمین کالا",
    description: "پیگیری وضعیت تهیه و تحویل تجهیزات",
    icon: PackageCheck,
  },
  {
    title: "گزارش عملکرد",
    description: "تهیه گزارش فعالیت‌های کارپردازی",
    icon: FileText,
  },
];

export default async function AdministratorDashboard() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile ||
    !profile.is_active ||
    profile.role !== "administrator"
  ) {
    redirect("/dashboard");
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] text-slate-200"
    >
      <header className="border-b border-white/10 bg-[#111d2e]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
              <ShieldCheck size={27} />
            </div>

            <div>
              <h1 className="font-black text-white">
                ERFAN MANAGER
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                پنل کارپردازی
              </p>
            </div>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-sm text-red-300"
            >
              <LogOut size={16} />
              خروج
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8">
        <section className="mb-8 rounded-3xl border border-cyan-400/10 bg-gradient-to-l from-[#17344d] to-[#1B293C] p-7">
          <p className="mb-3 text-sm text-cyan-300">
            میز کار سازمانی
          </p>

          <h2 className="text-2xl font-black text-white">
            خوش آمدید، {profile.full_name}
          </h2>

          <p className="mt-3 text-sm leading-8 text-slate-400">
            از این بخش می‌توانید درخواست‌های خرید، تأمین تجهیزات،
            هزینه‌ها و گزارش‌های کارپردازی را مدیریت کنید.
          </p>

          <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-400/10 px-4 py-2 text-xs text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            حساب سازمانی فعال
          </div>
        </section>

        <div className="mb-5">
          <h2 className="text-lg font-black text-white">
            امکانات کارپردازی
          </h2>

          <p className="mt-2 text-xs text-slate-500">
            دسترسی به عملیات و وظایف واحد کارپردازی
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-[#1B293C] p-6"
              >
                <div className="mb-5 inline-flex rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
                  <Icon size={25} />
                </div>

                <h3 className="font-bold text-white">
                  {item.title}
                </h3>

                <p className="mt-3 text-xs leading-7 text-slate-400">
                  {item.description}
                </p>

                <div className="mt-5 flex items-center gap-2 text-xs text-amber-300">
                  <Clock size={15} />
                  در انتظار فعال‌سازی عملیات
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
}

