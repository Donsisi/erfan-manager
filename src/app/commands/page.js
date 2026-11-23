export const instant = false;


import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "../../lib/supabase/server";
import {
  ShieldCheck,
  ClipboardList,
  FileText,
  Users,
  History,
  Bell,
  Settings,
  ChevronLeft,
  Building2,
  Sparkles,
  CircleUserRound,
  LockKeyhole,
} from "lucide-react";

const roleNames = {
  ceo: "مدیرعامل",
  inspector: "بازرس",
  administrator: "کارپرداز",
  accountant: "حسابدار",
  shift_manager: "سرپرست شیفت",
  clerk: "دفتردار",
};

const modules = [
  {
    title: "دستورات",
    description: "صدور دستور و ارجاع امور به مسئولان مؤسسه",
    detail: "مدیریت و پیگیری",
    icon: ClipboardList,
    color: "blue",
    number: "01",
  },
  {
    title: "گزارش‌ها",
    description: "دریافت، بررسی و تأیید گزارش‌های کاری",
    detail: "بررسی و تأیید",
    icon: FileText,
    color: "cyan",
    number: "02",
  },
  {
    title: "پرسنل",
    description: "مشاهده و مدیریت کاربران سامانه",
    detail: "مدیریت کاربران",
    icon: Users,
    color: "violet",
    number: "03",
  },
  {
    title: "سوابق فعالیت",
    description: "مشاهده تاریخچه دستورات و اقدامات ثبت‌شده",
    detail: "گزارش فعالیت‌ها",
    icon: History,
    color: "amber",
    number: "04",
  },
];

const colorStyles = {
  blue: {
    icon: "bg-blue-50 text-blue-600",
    line: "bg-blue-500",
    glow: "group-hover:shadow-blue-100",
  },
  cyan: {
    icon: "bg-cyan-50 text-cyan-600",
    line: "bg-cyan-500",
    glow: "group-hover:shadow-cyan-100",
  },
  violet: {
    icon: "bg-violet-50 text-violet-600",
    line: "bg-violet-500",
    glow: "group-hover:shadow-violet-100",
  },
  amber: {
    icon: "bg-amber-50 text-amber-600",
    line: "bg-amber-500",
    glow: "group-hover:shadow-amber-100",
  },
};

export default async function Dashboard() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  console.log("AUTH DEBUG:", {
    userId: user?.id || null,
    authError: authError?.message || null,
  });

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  console.log("PROFILE DEBUG:", {
    userId: user.id,
    profile,
    error: error
      ? {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        }
      : null,
  });

  if (error || !profile || !profile.is_active) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-slate-100 p-5 text-slate-900"
      >
        <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <LockKeyhole size={30} />
          </div>

          <h1 className="mt-6 text-xl font-extrabold">
            دسترسی به داشبورد امکان‌پذیر نیست
          </h1>

          <p className="mt-3 text-sm leading-8 text-slate-500">
            حساب شما هنوز به یک پروفایل سازمانی فعال متصل نشده است.
          </p>
        </section>
      </main>
    );
  }

  if (profile.role !== "ceo") {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-slate-100 p-5 text-slate-900"
      >
        <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ShieldCheck size={30} />
          </div>

          <h1 className="mt-6 text-xl font-extrabold">
            پنل اختصاصی شما
          </h1>

          <p className="mt-3 text-slate-600">
            نقش سازمانی: {roleNames[profile.role] || "نامشخص"}
          </p>
        </section>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#f1f5f9] text-slate-800"
    >
      <header className="bg-[#07172b] text-white shadow-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300">
              <ShieldCheck size={27} />
            </div>

            <div>
              <h1 className="text-lg font-black">
                ERFAN MANAGER
              </h1>

              <p className="mt-1 text-xs text-slate-400">
                سامانه یکپارچه مدیریت خدمات حفاظتی
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="اعلان‌ها"
              className="relative rounded-xl border border-white/10 p-3 text-slate-300 transition hover:bg-white/10"
            >
              <Bell size={20} />
            </button>

            <div className="hidden items-center gap-3 rounded-xl border border-white/10 px-3 py-2 sm:flex">
              <CircleUserRound size={22} className="text-cyan-300" />

              <div>
                <p className="text-xs font-bold">
                  {profile.full_name}
                </p>

                <p className="mt-1 text-[10px] text-slate-400">
                  مدیرعامل
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <section className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-[#0b2946] via-[#07536b] to-[#087e91] p-6 text-white shadow-xl sm:p-9">
          <div className="relative z-10 max-w-2xl">
            <div className="mb-4 flex items-center gap-2 text-cyan-200">
              <Sparkles size={17} />

              <span className="text-xs font-bold">
                مرکز فرماندهی سازمان
              </span>
            </div>

            <h2 className="text-2xl font-black sm:text-3xl">
              خوش آمدید، {profile.full_name}
            </h2>

            <p className="mt-4 text-sm leading-8 text-blue-100/90">
              به سامانه مدیریت یکپارچه مؤسسه خوش آمدید.
              از این بخش می‌توانید دستورات، گزارش‌ها،
              پرسنل و سوابق فعالیت سازمان را مدیریت کنید.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <span className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs">
                دسترسی: مدیرعامل
              </span>

              <span className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs">
                حساب فعال
              </span>
            </div>
          </div>

          <div className="pointer-events-none absolute -left-10 -top-20 h-72 w-72 rounded-full border-[35px] border-white/5" />
          <div className="pointer-events-none absolute -left-2 -top-12 h-52 w-52 rounded-full border border-white/10" />

          <Building2
            size={190}
            className="pointer-events-none absolute bottom-[-25px] left-12 hidden text-white/[0.06] sm:block"
          />
        </section>

        <section className="mb-8">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-800">
                میز کار مدیرعامل
              </h2>

              <p className="mt-2 text-xs text-slate-500">
                دسترسی سریع به بخش‌های اصلی سامانه
              </p>
            </div>

            <Settings size={20} className="text-slate-400" />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {modules.map((module) => {
              const Icon = module.icon;
              const styles = colorStyles[module.color];

              return (
                <article
                  key={module.number}
                  className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl ${styles.glow}`}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${styles.icon}`}
                    >
                      <Icon size={23} />
                    </div>

                    <span className="text-xs font-bold text-slate-300">
                      {module.number}
                    </span>
                  </div>

                  <h3 className="mt-5 text-base font-black text-slate-800">
                    {module.title}
                  </h3>

                  <p className="mt-2 min-h-12 text-xs leading-6 text-slate-500">
                    {module.description}
                  </p>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">
                      {module.detail}
                    </span>

                    <ChevronLeft
                      size={18}
                      className="text-slate-400 transition group-hover:-translate-x-1"
                    />
                  </div>

                  <div
                    className={`absolute bottom-0 right-0 h-1 w-full ${styles.line} opacity-70`}
                  />
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-600">
              <ShieldCheck size={24} />
            </div>

            <div>
              <h3 className="font-extrabold text-slate-800">
                مدیریت هوشمند و یکپارچه
              </h3>

              <p className="mt-2 text-sm leading-7 text-slate-500">
                تمامی فعالیت‌ها و گردش کار سازمان در سامانه
                Erfan Manager به‌صورت متمرکز مدیریت خواهند شد.
                دسترسی کاربران بر اساس نقش سازمانی و سطح مجوز
                آن‌ها کنترل می‌شود.
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">
          ERFAN MANAGER | مدیریت هوشمند خدمات حفاظتی
        </footer>
      </div>
    </main>
  );
}
