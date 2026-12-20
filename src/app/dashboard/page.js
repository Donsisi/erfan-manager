
import { logoutAction } from "./actions";
import EnableNotifications from "../../components/EnableNotifications";
export const instant = false;
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "../../lib/supabase/server";

import {
  ShieldCheck,
  ClipboardList,
  FileText,
  Users,
  History,
  Search,
  CircleUserRound,
  LockKeyhole,
  Activity,
  Building2,
  FolderKanban,
  ContactRound,
  ArrowUpLeft,
  Command,
  Clock3,
  MessageSquareText,
} from "lucide-react";

const roleNames = {
  admin: "ادمین سامانه",
  ceo: "مدیرعامل",
  inspector: "بازرس",
  administrator: "کارپرداز",
  accountant: "حسابدار",
  shift_manager: "سرپرست شیفت",
  clerk: "دفتردار",
};

function AccessDenied({ inactive = false, role }) {
  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-[#101827] p-5 text-white"
    >
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1B293C] p-8 text-center">
        {inactive ? (
          <LockKeyhole className="mx-auto text-amber-400" size={38} />
        ) : (
          <ShieldCheck className="mx-auto text-cyan-400" size={40} />
        )}

        <h1 className="mt-6 text-xl font-black">
          {inactive ? "دسترسی به داشبورد امکان‌پذیر نیست" : "پنل سازمانی"}
        </h1>

        <p className="mt-3 text-sm leading-8 text-slate-400">
          {inactive
            ? "حساب شما به یک پروفایل سازمانی فعال متصل نیست."
            : `نقش سازمانی شما: ${roleNames[role] || "نامشخص"}`}
        </p>
      </section>
    </main>
  );
}

export default async function Dashboard() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (error || !profile || !profile.is_active) {
    return <AccessDenied inactive />;
  }

  // مسیر اختصاصی هر نقش سازمانی
  if (profile.role === "admin") {
    redirect("/dashboard/admin");
  }

  if (profile.role === "administrator") {
    redirect("/dashboard/administrator");
  }

  if (profile.role === "shift_manager") {
    redirect("/dashboard/shift-manager");
  }

  if (profile.role === "accountant") {
    redirect("/dashboard/accountant");
  }

  if (profile.role === "clerk") {
    redirect("/dashboard/clerk");
  }

  if (profile.role === "inspector") {
    redirect("/dashboard/inspector");
  }

  if (profile.role === "guard_supervisor") {
    redirect("/dashboard/guard-supervisor");
  }

  if (profile.role === "project_representative") {
  redirect("/dashboard/project-representative");

  }

  if (profile.role !== "ceo") {
    return <AccessDenied role={profile.role} />;
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#101827] text-slate-200"
    >
      {/* سربرگ اصلی */}
      <header className="border-b border-white/[0.07] bg-[#111d2e]">
        <div className="mx-auto flex min-h-[82px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <ShieldCheck size={27} />
            </div>

            <div>
              <h1 className="text-base font-black tracking-wide text-white">
                ERFAN MANAGER
              </h1>
              <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">
                سامانه یکپارچه مدیریت خدمات حفاظتی
              </p>
            </div>
          </div>

          <div className="hidden w-full max-w-xs items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 md:flex">
            <Search size={17} className="text-slate-500" />
            <span className="text-xs text-slate-500">
              جست‌وجو در سامانه...
            </span>
          </div>

          <div className="flex items-center gap-3">
            <EnableNotifications />

            <div className="hidden text-left sm:block">
              <p className="text-xs font-bold text-white">
                {profile.full_name}
              </p>
              <p className="mt-1 text-[10px] text-cyan-400">
                مدیرعامل
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <CircleUserRound size={23} />
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-400/20"
              >
                خروج
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-7 sm:py-9">

        {/* معرفی مدیرعامل */}
        <section className="relative mb-8 overflow-hidden rounded-3xl border border-cyan-400/10 bg-gradient-to-l from-[#17344d] via-[#142b40] to-[#1B293C] p-6 sm:p-9">
          <div className="pointer-events-none absolute -left-16 -top-24 h-72 w-72 rounded-full border border-cyan-300/[0.08]" />
          <div className="pointer-events-none absolute -left-5 -top-14 h-52 w-52 rounded-full border border-cyan-300/[0.08]" />

          <Building2
            size={210}
            className="pointer-events-none absolute bottom-[-40px] left-8 hidden text-white/[0.04] sm:block"
          />

          <div className="relative z-10 max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[0.07] px-3 py-2 text-[11px] font-bold text-cyan-300">
              <Activity size={14} />
              مرکز فرماندهی سازمان
            </div>

            <h2 className="text-2xl font-black leading-relaxed text-white sm:text-3xl">
              خوش آمدید خانم شیراوند
            </h2>

            <p className="mt-3 max-w-2xl text-xs leading-8 text-slate-400 sm:text-sm">
              به مرکز مدیریت یکپارچه مؤسسه خوش آمدید.
              از این بخش می‌توانید دستورات سازمانی، گزارش‌های کاری،
              پرسنل و سوابق فعالیت را مدیریت و نظارت کنید.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/10 px-4 py-2.5 text-[11px] text-slate-300">
                <ShieldCheck size={15} className="text-cyan-300" />
                سطح دسترسی: مدیرعامل
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] px-4 py-2.5 text-[11px] text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                حساب سازمانی فعال
              </div>
            </div>
          </div>
        </section>

        <Link href="/dashboard/monthly-shift-messages" className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5 transition hover:border-emerald-300/50">
          <div>
            <h2 className="font-black text-white">لیست‌های شیفت ماهانه نگهبانان</h2>
            <p className="mt-2 text-xs text-slate-400">مشاهده پیام‌های ارسالی سرپرستان و دریافت خروجی Excel</p>
          </div>
          <span className="text-sm font-bold text-emerald-300">مشاهده ←</span>
        </Link>

        {/* مرکز رسیدگی به درخواست‌ها */}
        <Link
          href="/tickets"
          className="group relative mb-9 block overflow-hidden rounded-3xl border border-cyan-400/30 bg-gradient-to-l from-[#16445a] via-[#18364f] to-[#1B293C] p-6 shadow-xl shadow-cyan-950/20 transition duration-300 hover:-translate-y-1 hover:border-cyan-300/60 hover:shadow-cyan-900/30 sm:p-8"
        >
          <div className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-cyan-200/[0.08]" />
          <div className="pointer-events-none absolute -left-4 -top-12 h-44 w-44 rounded-full border border-cyan-200/[0.08]" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200 shadow-lg shadow-cyan-950/20 sm:h-16 sm:w-16">
                <MessageSquareText size={30} />
              </div>

              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[10px] font-bold text-cyan-200">
                    مرکز عملیات سازمان
                  </span>
                  <span className="text-[10px] text-slate-400">
                    میز رسیدگی مدیرعامل
                  </span>
                </div>

                <h2 className="text-xl font-black leading-relaxed text-white sm:text-2xl">
                  درخواست‌ها و پیگیری مسائل پروژه‌ها
                </h2>
                <p className="mt-2 max-w-2xl text-xs leading-7 text-slate-300 sm:text-sm">
                  درخواست‌های نمایندگان پروژه را مشاهده کنید، پاسخ دهید و روند رسیدگی و وضعیت هر درخواست را مدیریت کنید.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-4 rounded-xl border border-cyan-200/20 bg-[#102b40]/70 px-5 py-3 text-sm font-bold text-white transition group-hover:bg-[#123b52] sm:justify-center">
              <span>ورود به سامانه تیکتینگ</span>
              <ArrowUpLeft size={19} className="text-cyan-200 transition group-hover:-translate-x-1" />
            </div>
          </div>
        </Link>

        {/* پنج ماژول اصلی */}
        <section className="mb-8">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-5 w-1 rounded-full bg-cyan-400" />
                <h2 className="text-lg font-black text-white">
                  میز کار مدیرعامل
                </h2>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                دسترسی به بخش‌های اصلی مدیریت سازمان
              </p>
            </div>

            <span className="hidden rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[10px] text-slate-500 sm:block">
              ۷ ماژول مدیریتی
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            {/* ماژول اول: دستورات سازمانی */}
            <Link
              href="/commands"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-blue-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
                  <ClipboardList size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۱</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                دستورات سازمانی
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                صدور، ارجاع و نظارت بر اجرای دستورات
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-blue-300">
                  ورود به مرکز دستورات
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-blue-300" />
              </div>
            </Link>

            {/* ماژول دوم: گزارش‌های کاری */}
            <Link
              href="/reports"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-400">
                  <FileText size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۲</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                گزارش‌های کاری
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                دریافت، بررسی و تأیید گزارش مسئولان
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-cyan-300">
                  مرکز بررسی گزارش‌ها
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-cyan-300" />
              </div>
            </Link>

            {/* ماژول سوم: گزارش‌های بازرسی */}
            <Link
              href="/inspection-reports"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-emerald-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
                  <ClipboardList size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۳</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                گزارش‌های بازرسی
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                مشاهده گزارش‌های گشت و خلاصه بازرسی‌های انجام‌شده
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-emerald-300">
                  مشاهده گزارش‌های بازرسی
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-emerald-300" />
              </div>
            </Link>

            {/* ماژول چهارم: مدیریت پرسنل */}
            <Link
              href="/personnel"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-violet-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400">
                  <Users size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۴</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                مدیریت پرسنل
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                مدیریت کاربران و ساختار سازمانی
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-violet-300">
                  مدیریت کاربران
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-violet-300" />
              </div>
            </Link>

            {/* ماژول پنجم: سوابق فعالیت */}
            <Link
              href="/activity"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-amber-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400">
                  <History size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۵</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                سوابق فعالیت
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                ردیابی اقدامات و گردش کار سازمان
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-amber-300">
                  مشاهده سوابق
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-amber-300" />
              </div>
            </Link>

            {/* ماژول هفتم: بانک اطلاعات نگهبانان */}
            <Link
              href="/guards"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-teal-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-400">
                  <ContactRound size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۷</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                بانک اطلاعات نگهبانان
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                ثبت، ویرایش و مدیریت اطلاعات هویتی و وضعیت نگهبانان
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-teal-300">
                  ورود به بانک نگهبانان
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-teal-300" />
              </div>
            </Link>

            {/* ماژول ششم: مدیریت پروژه‌ها */}
            <Link
              href="/projects"
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 transition duration-300 hover:-translate-y-1 hover:border-indigo-400/40 hover:bg-[#20334b] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-400">
                  <FolderKanban size={24} />
                </div>
                <span className="font-mono text-xs text-slate-600">۰۶</span>
              </div>

              <h3 className="mt-6 text-base font-black text-white">
                مدیریت پروژه‌ها
              </h3>
              <p className="mt-3 text-xs leading-7 text-slate-400">
                ثبت، مشاهده و مدیریت پروژه‌های مؤسسه
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
                <span className="text-[11px] font-bold text-slate-400 group-hover:text-indigo-300">
                  ورود به مدیریت پروژه‌ها
                </span>
                <ArrowUpLeft size={17} className="text-slate-500 group-hover:text-indigo-300" />
              </div>
            </Link>

          </div>
        </section>

{/* گردش کار سازمان */}
        <section className="mb-8 rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5 sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-black text-white">
                <Command size={19} className="text-cyan-400" />
                گردش کار سازمانی
              </h2>

              <p className="mt-2 text-xs text-slate-500">
                مسیر رسیدگی به دستورات و گزارش‌های سازمان
              </p>
            </div>

            <span className="rounded-lg border border-cyan-400/10 bg-cyan-400/[0.05] px-3 py-2 text-[10px] text-cyan-300">
              فرآیند مدیریتی
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">

            <div className="rounded-xl border border-white/[0.06] bg-[#101827] p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <ClipboardList size={19} />
                </div>
                <span className="text-xs text-slate-600">مرحله ۱</span>
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-200">صدور دستور</h3>
              <p className="mt-2 text-[10px] leading-6 text-slate-500">
                ثبت دستور توسط مدیرعامل
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#101827] p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <Users size={19} />
                </div>
                <span className="text-xs text-slate-600">مرحله ۲</span>
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-200">ارجاع به مسئول</h3>
              <p className="mt-2 text-[10px] leading-6 text-slate-500">
                تعیین مسئول و مهلت اجرا
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#101827] p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <FileText size={19} />
                </div>
                <span className="text-xs text-slate-600">مرحله ۳</span>
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-200">ارسال گزارش</h3>
              <p className="mt-2 text-[10px] leading-6 text-slate-500">
                ثبت نتیجه اقدامات
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#101827] p-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <ShieldCheck size={19} />
                </div>
                <span className="text-xs text-slate-600">مرحله ۴</span>
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-200">بررسی و تأیید</h3>
              <p className="mt-2 text-[10px] leading-6 text-slate-500">
                تصمیم‌گیری نهایی مدیرعامل
              </p>
            </div>

          </div>
        </section>

        {/* پانوشت */}
        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.07] py-5 text-[10px] text-slate-600 sm:flex-row">
          <span>ERFAN MANAGER · سامانه مدیریت خدمات حفاظتی</span>
          <span className="flex items-center gap-2">
            <Clock3 size={13} />
            پنل مدیریت سازمان
          </span>
        </footer>

      </div>
    </main>
  );
}
