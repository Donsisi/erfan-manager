import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  Activity,
  ArrowLeft,
  ArrowUpLeft,
  Building2,
  ClipboardList,
  Clock3,
  ContactRound,
  FileText,
  FolderKanban,
  History,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";

import { createClient } from "../../../lib/supabase/server";
import { logoutAction } from "../actions";

export const instant = false;

export const metadata = {
  title: "پنل سازمانی مدیریت پروژه | Erfan Manager",
};

function StatCard({ title, value, icon: Icon, color, error }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#1B293C] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-400">{title}</p>
          <p className="mt-3 text-2xl font-black text-white">
            {error ? "—" : Number(value || 0).toLocaleString("fa-IR")}
          </p>
          {error && (
            <p className="mt-2 text-[10px] text-amber-400">
              دریافت آمار ناموفق بود
            </p>
          )}
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

function ModuleCard({ href, title, description, icon: Icon, color }) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition hover:-translate-y-1 hover:border-cyan-400/30 hover:bg-[#20334b]"
    >
      <div className="flex items-start justify-between">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}
        >
          <Icon size={23} />
        </div>
        <ArrowUpLeft
          size={18}
          className="text-slate-600 transition group-hover:-translate-y-1 group-hover:text-cyan-300"
        />
      </div>
      <h3 className="mt-5 font-black text-white">{title}</h3>
      <p className="mt-2 text-xs leading-7 text-slate-400">{description}</p>
    </Link>
  );
}

function AccessDenied() {
  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-[#101827] p-5 text-white"
    >
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1B293C] p-8 text-center">
        <LockKeyhole className="mx-auto text-amber-400" size={42} />
        <h1 className="mt-5 text-xl font-black">
          دسترسی به پنل سازمانی مجاز نیست
        </h1>
        <p className="mt-3 text-sm leading-8 text-slate-400">
          این بخش فقط برای حساب فعال ادمین در دسترس است.
        </p>
        <Link
          href="/dashboard/admin"
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300 hover:bg-white/5"
        >
          <ArrowLeft size={16} />
          بازگشت
        </Link>
      </section>
    </main>
  );
}

export default async function AdminDashboardPage() {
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
    profile.role !== "admin" ||
    !profile.is_active
  ) {
    return <AccessDenied />;
  }

  const countQuery = async (table, configure) => {
    let query = supabase.from(table).select("id", {
      count: "exact",
      head: true,
    });

    if (configure) query = configure(query);

    const { count, error } = await query;

    return {
      value: count ?? 0,
      error: Boolean(error),
    };
  };

  const [
    projects,
    guards,
    personnel,
    commands,
    tickets,
    activities,
  ] = await Promise.all([
    countQuery("projects"),
    countQuery("guards"),
    countQuery("profiles", (query) => query.eq("is_active", true)),
    countQuery("commands"),
    countQuery("project_tickets"),
    countQuery("activity_logs"),
  ]);

  const stats = [
    {
      title: "پروژه‌های ثبت‌شده",
      ...projects,
      icon: Building2,
      color: "bg-indigo-400/10 text-indigo-300",
    },
    {
      title: "نگهبانان",
      ...guards,
      icon: ContactRound,
      color: "bg-teal-400/10 text-teal-300",
    },
    {
      title: "حساب‌های سازمانی فعال",
      ...personnel,
      icon: Users,
      color: "bg-violet-400/10 text-violet-300",
    },
    {
      title: "دستورات سازمانی",
      ...commands,
      icon: ClipboardList,
      color: "bg-blue-400/10 text-blue-300",
    },
    {
      title: "درخواست‌های ثبت‌شده",
      ...tickets,
      icon: MessageSquareText,
      color: "bg-cyan-400/10 text-cyan-300",
    },
    {
      title: "سوابق فعالیت",
      ...activities,
      icon: History,
      color: "bg-amber-400/10 text-amber-300",
    },
  ];

  const modules = [
    {
      href: "/commands",
      title: "دستورات سازمانی",
      description: "صدور و مشاهده دستورات و ارجاع به مسئولان",
      icon: ClipboardList,
      color: "bg-blue-400/10 text-blue-300",
    },
    {
      href: "/reports",
      title: "گزارش‌های کاری",
      description: "مشاهده گزارش‌های ارسالی مسئولان",
      icon: FileText,
      color: "bg-cyan-400/10 text-cyan-300",
    },
    {
      href: "/inspection-reports",
      title: "گزارش‌های بازرسی",
      description: "مشاهده گزارش‌های بازرسی و گشت‌های خاتمه‌یافته",
      icon: ShieldCheck,
      color: "bg-emerald-400/10 text-emerald-300",
    },
    {
      href: "/personnel",
      title: "مدیریت پرسنل",
      description: "مدیریت حساب‌ها و مشاهده سوابق حضور و غیاب",
      icon: Users,
      color: "bg-violet-400/10 text-violet-300",
    },
    {
      href: "/activity",
      title: "سوابق فعالیت",
      description: "مشاهده اقدامات و گردش کار سازمان",
      icon: History,
      color: "bg-amber-400/10 text-amber-300",
    },
    {
      href: "/projects",
      title: "مدیریت پروژه‌ها",
      description: "تعریف و ویرایش پروژه‌های مؤسسه",
      icon: FolderKanban,
      color: "bg-indigo-400/10 text-indigo-300",
    },
    {
      href: "/guards",
      title: "بانک اطلاعات نگهبانان",
      description: "ثبت، جست‌وجو و مدیریت اطلاعات عمومی نگهبانان",
      icon: ContactRound,
      color: "bg-teal-400/10 text-teal-300",
    },
    {
      href: "/tickets",
      title: "درخواست‌ها و تیکت‌ها",
      description: "مشاهده، پاسخ و پیگیری درخواست‌های پروژه‌ها",
      icon: MessageSquareText,
      color: "bg-sky-400/10 text-sky-300",
    },
    {
      href: "/dashboard/monthly-shift-messages",
      title: "پیام‌های شیفت ماهانه",
      description: "مشاهده پیام‌ها و دریافت خروجی Excel",
      icon: Clock3,
      color: "bg-emerald-400/10 text-emerald-300",
    },
  ];

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#101827] text-slate-200"
    >
      <header className="border-b border-white/[0.07] bg-[#111d2e]">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <ShieldCheck size={27} />
            </div>
            <div>
              <h1 className="font-black tracking-wide text-white">
                ERFAN MANAGER
              </h1>
              <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">
                پنل سازمانی مدیریت پروژه/sotnexdevs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-left sm:block">
              <p className="text-xs font-bold text-white">
                {profile.full_name || "ادمین"}
              </p>
              <p className="mt-1 text-[10px] text-cyan-400">ادمین</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <Users size={21} />
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-400/20"
              >
                خروج
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-7 sm:py-9">
        <section className="relative overflow-hidden rounded-3xl border border-cyan-400/10 bg-gradient-to-l from-[#173b53] via-[#142b40] to-[#1B293C] p-6 sm:p-9">
          <Building2
            size={210}
            className="pointer-events-none absolute bottom-[-40px] left-8 hidden text-white/[0.04] sm:block"
          />
          <div className="relative z-10 max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[0.07] px-3 py-2 text-[11px] font-bold text-cyan-300">
              <Activity size={14} />
              پنل سازمانی مدیریت پروژه/sotnexdevs
            </div>

            <h2 className="text-2xl font-black leading-relaxed text-white sm:text-3xl">
              خوش آمدید، {profile.full_name || "ادمین"}
            </h2>

            <p className="mt-3 text-xs leading-8 text-slate-400 sm:text-sm">
              نمای کلی عملیات، منابع انسانی، پروژه‌ها و گردش کار مؤسسه را از
              این بخش مدیریت و پیگیری کنید.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <span className="rounded-xl border border-white/10 bg-black/10 px-4 py-2.5 text-[11px] text-slate-300">
                سطح دسترسی: ادمین
              </span>
              <span className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] px-4 py-2.5 text-[11px] text-emerald-300">
                حساب سازمانی فعال
              </span>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-black text-white">
                <Activity size={19} className="text-cyan-400" />
                نمای کلی سامانه
              </h2>
              <p className="mt-2 text-xs text-slate-500">
                آمار دریافت‌شده از پایگاه داده
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {stats.map((stat) => (
              <StatCard key={stat.title} {...stat} />
            ))}
          </div>
        </section>

        <section>
          <div className="mb-5">
            <h2 className="font-black text-white">میز کار ادمین</h2>
            <p className="mt-2 text-xs text-slate-500">
              دسترسی به ماژول‌های عملیاتی و مدیریتی سازمان
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <ModuleCard key={module.href} {...module} />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-2">
            <Wallet size={20} className="text-cyan-300" />
            <h2 className="font-black text-white">گردش کار سازمانی</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["مرحله ۱", "صدور دستور", "ثبت دستور توسط ادمین یا مدیرعامل"],
              ["مرحله ۲", "ارجاع به مسئول", "تعیین مسئول و مهلت اجرا"],
              ["مرحله ۳", "ارسال گزارش", "ثبت نتیجه اقدامات توسط مسئول اجرا"],
              [
                "مرحله ۴",
                "بررسی و تأیید",
                "بررسی و تأیید نهایی توسط مدیرعامل",
              ],
            ].map(([step, title, description]) => (
              <div
                key={step}
                className="rounded-xl border border-white/[0.06] bg-[#101827] p-4"
              >
                <span className="text-xs text-cyan-400">{step}</span>
                <h3 className="mt-3 text-sm font-bold text-slate-200">
                  {title}
                </h3>
                <p className="mt-2 text-[10px] leading-6 text-slate-500">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.07] py-5 text-[10px] text-slate-600 sm:flex-row">
          <span>ERFAN MANAGER · سامانه مدیریت خدمات حفاظتی</span>
          <span className="flex items-center gap-2">
            <Clock3 size={13} />
            پنل سازمانی ادمین
          </span>
        </footer>
      </div>
    </main>
  );
}
