
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../lib/supabase/server";
import {
  Activity,
  ArrowRight,
  Clock3,
  UserRound,
  ShieldCheck,
  ClipboardList,
  FolderKanban,
  FileCheck,
  LogIn,
  LogOut,
  RefreshCw,
} from "lucide-react";

export const instant = false;

const actionLabels = {
  attendance_check_in: "ثبت ورود",
  attendance_check_out: "ثبت خروج",
  command_create: "ایجاد دستور سازمانی",
  project_create: "ایجاد پروژه",
  report_approve: "تأیید گزارش",
  report_return: "عودت گزارش",
};

const actionStyles = {
  attendance_check_in: "bg-emerald-400/10 text-emerald-300",
  attendance_check_out: "bg-orange-400/10 text-orange-300",
  command_create: "bg-blue-400/10 text-blue-300",
  project_create: "bg-violet-400/10 text-violet-300",
  report_approve: "bg-emerald-400/10 text-emerald-300",
  report_return: "bg-amber-400/10 text-amber-300",
};

function ActionIcon({ action }) {
  const iconClass = "h-5 w-5";

  if (action === "attendance_check_in") {
    return <LogIn className={iconClass} />;
  }

  if (action === "attendance_check_out") {
    return <LogOut className={iconClass} />;
  }

  if (action === "command_create") {
    return <ClipboardList className={iconClass} />;
  }

  if (action === "project_create") {
    return <FolderKanban className={iconClass} />;
  }

  if (action === "report_approve" || action === "report_return") {
    return <FileCheck className={iconClass} />;
  }

  return <Activity className={iconClass} />;
}

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

export default async function ActivityPage() {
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
    profile.role !== "ceo"
  ) {
    redirect("/dashboard");
  }

  const { data: logs, error: logsError } = await supabase
    .from("activity_logs")
    .select(`
      id,
      user_id,
      action,
      description,
      entity_type,
      entity_id,
      created_at,
      profiles:user_id (
        full_name,
        role
      )
    `)
    .order("created_at", { ascending: false })
    .limit(200);

  const roleNames = {
    ceo: "مدیرعامل",
    administrator: "کارپرداز",
    accountant: "حسابدار",
    clerk: "دفتردار",
    shift_manager: "سرپرست شیفت",
    inspector: "بازرس",
  };

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] px-4 py-6 text-slate-200 sm:px-7 sm:py-9"
    >
      <div className="mx-auto max-w-5xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10 text-amber-300">
              <Activity size={25} />
            </div>

            <div>
              <h1 className="text-xl font-black text-white">
                سوابق فعالیت سازمان
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                تاریخچه اقدامات ثبت‌شده در سامانه
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs font-bold text-slate-300 transition hover:bg-white/[0.08]"
          >
            <ArrowRight size={16} />
            بازگشت به داشبورد
          </Link>
        </header>

        <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                تعداد رویدادهای دریافت‌شده
              </span>
              <Activity className="text-amber-300" size={20} />
            </div>

            <p className="mt-3 text-2xl font-black text-white">
              {logsError
                ? "—"
                : (logs || []).length.toLocaleString("fa-IR")}
            </p>

            <p className="mt-2 text-[10px] text-slate-500">
              حداکثر ۲۰۰ رویداد اخیر
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#1B293C] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                حساب مدیرعامل
              </span>
              <ShieldCheck className="text-cyan-300" size={20} />
            </div>

            <p className="mt-3 text-base font-black text-white">
              {profile.full_name}
            </p>

            <p className="mt-2 text-[10px] text-emerald-300">
              دسترسی مجاز به سوابق سازمان
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1B293C]">
          <div className="flex items-center justify-between border-b border-white/[0.07] p-5">
            <div>
              <h2 className="text-sm font-black text-white">
                فهرست رویدادها
              </h2>
              <p className="mt-1 text-[10px] text-slate-500">
                مرتب‌شده بر اساس زمان ثبت
              </p>
            </div>

            <Clock3 size={20} className="text-slate-500" />
          </div>

          {logsError ? (
            <div className="p-8 text-center">
              <RefreshCw className="mx-auto text-red-400" size={28} />
              <p className="mt-4 text-sm font-bold text-red-300">
                دریافت سوابق فعالیت با خطا مواجه شد.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                دسترسی پایگاه داده یا ساختار جدول را بررسی کنید.
              </p>
            </div>
          ) : !logs || logs.length === 0 ? (
            <div className="p-10 text-center">
              <Activity className="mx-auto text-slate-600" size={35} />
              <p className="mt-4 text-sm font-bold text-slate-300">
                هنوز فعالیتی ثبت نشده است.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                رویدادهای جدید پس از انجام عملیات در این بخش نمایش داده می‌شوند.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {logs.map((log) => {
                const actionName =
                  actionLabels[log.action] ||
                  log.action ||
                  "فعالیت نامشخص";

                const style =
                  actionStyles[log.action] ||
                  "bg-slate-400/10 text-slate-300";

                const actor = Array.isArray(log.profiles)
                  ? log.profiles[0]
                  : log.profiles;

                return (
                  <article
                    key={log.id}
                    className="flex gap-3 p-4 transition hover:bg-white/[0.02] sm:gap-4 sm:p-5"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style}`}
                    >
                      <ActionIcon action={log.action} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs font-black text-white sm:text-sm">
                          {actionName}
                        </h3>

                        <span className="rounded-md bg-white/[0.05] px-2 py-1 text-[9px] text-slate-500">
                          {roleNames[actor?.role] || "کاربر"}
                        </span>
                      </div>

                      <p className="mt-2 break-words text-xs leading-7 text-slate-300">
                        {log.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <UserRound size={13} />
                          {actor?.full_name || "کاربر حذف‌شده"}
                        </span>

                        <span className="flex items-center gap-1.5">
                          <Clock3 size={13} />
                          {formatDate(log.created_at)}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="py-6 text-center text-[10px] text-slate-600">
          ERFAN MANAGER · سامانه مدیریت خدمات حفاظتی
        </footer>
      </div>
    </main>
  );
}
