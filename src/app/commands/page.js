export const instant = false;

import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "../../lib/supabase/server";
import { createCommand } from "./actions";
import {
  ClipboardList,
  Plus,
  ShieldCheck,
  Clock,
  User,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

const roleNames = {
  ceo: "مدیرعامل",
  admin: "ادمین",
  inspector: "بازرس",
  administrator: "کارپرداز",
  accountant: "حسابدار",
  shift_manager: "سرپرست شیفت",
  clerk: "دفتردار",
};

const priorityNames = {
  low: "کم",
  normal: "عادی",
  high: "زیاد",
  urgent: "فوری",
};

const statusNames = {
  new: "جدید",
  referred: "ارجاع‌شده",
  in_progress: "در حال انجام",
  submitted: "ارسال گزارش",
  approved: "تأییدشده",
  returned: "عودت‌شده",
  stopped: "متوقف‌شده",
  expired: "منقضی‌شده",
};

const statusColors = {
  new: "bg-blue-50 text-blue-700",
  referred: "bg-indigo-50 text-indigo-700",
  in_progress: "bg-amber-50 text-amber-700",
  submitted: "bg-cyan-50 text-cyan-700",
  approved: "bg-green-50 text-green-700",
  returned: "bg-red-50 text-red-700",
  stopped: "bg-slate-100 text-slate-700",
  expired: "bg-rose-50 text-rose-700",
};

const priorityColors = {
  low: "text-slate-500",
  normal: "text-blue-600",
  high: "text-orange-600",
  urgent: "text-red-600",
};

export default async function CommandsPage({ searchParams }) {
  await connection();

  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    return (
      <main dir="rtl" className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow">
          دسترسی به این بخش امکان‌پذیر نیست.
        </div>
      </main>
    );
  }

  if (!["ceo", "admin"].includes(profile.role)) {
    return (
      <main dir="rtl" className="min-h-screen bg-slate-100 p-6">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow">
          <ShieldCheck className="mx-auto mb-4 text-blue-600" size={36} />
          <h1 className="text-xl font-black">دسترسی محدود</h1>
          <p className="mt-3 text-slate-500">
            نقش سازمانی شما: {roleNames[profile.role] || "نامشخص"}
          </p>
        </div>
      </main>
    );
  }

  const backHref =
    profile.role === "admin" ? "/dashboard/admin" : "/dashboard";

  const [
    { data: employees, error: employeesError },
    { data: commands, error: commandsError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("is_active", true)
      .order("full_name"),

    supabase
      .from("commands")
      .select(`
        id,
        title,
        description,
        priority,
        status,
        due_at,
        created_at,
        assigned_to,
        assignee:profiles!commands_assigned_to_fkey(full_name, role)
      `)
      .order("created_at", { ascending: false }),
  ]);

  const errorMessages = {
    unauthorized: "اجازه ثبت دستور برای این حساب وجود ندارد.",
    invalid: "لطفاً تمام فیلدهای ضروری را درست تکمیل کنید.",
    assignee: "مسئول انتخاب‌شده معتبر یا فعال نیست.",
    date: "تاریخ مهلت انجام معتبر نیست.",
    database:
      "ثبت دستور انجام نشد. مجوزهای امنیتی دیتابیس را بررسی کنید.",
  };

  const errorMessage = errorMessages[params?.error] || null;

  return (
    <main dir="rtl" className="min-h-screen bg-[#f1f5f9] text-slate-800">
      <header className="bg-[#07172b] text-white shadow-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
              <ClipboardList size={25} />
            </div>
            <div>
              <h1 className="font-black">مدیریت دستورات</h1>
              <p className="mt-1 text-xs text-slate-400">
                ERFAN MANAGER
              </p>
            </div>
          </div>

          <Link
            href={backHref}
            className="flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-sm hover:bg-white/10"
          >
            <ArrowRight size={17} />
            داشبورد
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-7">
        {params?.success === "1" && (
          <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={20} />
            دستور با موفقیت ثبت شد.
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} />
            {errorMessage}
          </div>
        )}

        {employeesError && (
          <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            دریافت فهرست کارکنان با خطا مواجه شد. مجوز مشاهده پروفایل‌ها را بررسی کنید.
          </div>
        )}

        {commandsError && (
          <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            دریافت دستورات با خطا مواجه شد. مجوز مشاهده جدول دستورات را بررسی کنید.
          </div>
        )}

        <section className="rounded-2xl bg-gradient-to-l from-[#0b2946] to-[#087e91] p-6 text-white shadow-lg">
          <p className="text-sm text-cyan-100">مرکز فرماندهی سازمان</p>
          <h2 className="mt-3 text-2xl font-black">
            صدور و پیگیری دستورات
          </h2>
          <p className="mt-2 text-sm leading-7 text-blue-100">
            ثبت مأموریت، تعیین مسئول، اولویت و مهلت انجام و پیگیری وضعیت اجرا.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Plus size={22} />
            </div>
            <div>
              <h2 className="font-black">ثبت دستور جدید</h2>
              <p className="mt-1 text-xs text-slate-500">
                اطلاعات دستور را وارد و مسئول اجرا را انتخاب کنید.
              </p>
            </div>
          </div>

          <form action={createCommand} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-bold">
                عنوان دستور *
              </label>
              <input
                name="title"
                required
                maxLength={200}
                placeholder="عنوان کوتاه و روشن دستور"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                شرح دستور *
              </label>
              <textarea
                name="description"
                required
                rows={4}
                placeholder="شرح کامل مأموریت، اقدامات مورد انتظار و توضیحات لازم..."
                className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-bold">
                  مسئول اجرا *
                </label>
                <select
                  name="assigned_to"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="" disabled>
                    انتخاب مسئول
                  </option>

                  {(employees || [])
                    .filter((employee) => employee.id !== user.id)
                    .map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.full_name} —{" "}
                        {roleNames[employee.role] || employee.role}
                      </option>
                    ))}
                </select>

                {!employeesError &&
                  (employees || []).filter(
                    (employee) => employee.id !== user.id
                  ).length === 0 && (
                    <p className="mt-2 text-xs text-amber-700">
                      کاربر فعال دیگری برای انتخاب وجود ندارد.
                    </p>
                  )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold">
                  اولویت دستور
                </label>
                <select
                  name="priority"
                  defaultValue="normal"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="low">کم</option>
                  <option value="normal">عادی</option>
                  <option value="high">زیاد</option>
                  <option value="urgent">فوری</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                مهلت انجام
              </label>
              <input
                name="due_at"
                type="datetime-local"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500 sm:max-w-md"
              />
            </div>

            <button
              type="submit"
              disabled={
                employeesError ||
                !employees ||
                employees.filter((employee) => employee.id !== user.id)
                  .length === 0
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-4 font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <Plus size={19} />
              ثبت و صدور دستور
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-black">فهرست دستورات</h2>
              <p className="mt-1 text-xs text-slate-500">
                دستورات قابل مشاهده برای حساب شما
              </p>
            </div>
            <span className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">
              {(commands || []).length} دستور
            </span>
          </div>

          {!commandsError && (!commands || commands.length === 0) && (
            <div className="p-10 text-center text-sm text-slate-400">
              هنوز دستوری برای نمایش وجود ندارد.
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {(commands || []).map((command) => (
              <article
                key={command.id}
                className="p-5 transition hover:bg-slate-50"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-slate-800">
                      {command.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                      {command.description}
                    </p>
                  </div>

                  <span
                    className={`rounded-lg px-3 py-2 text-xs font-bold ${
                      statusColors[command.status] ||
                      "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {statusNames[command.status] || command.status}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <User size={15} />
                    {command.assignee?.full_name || "مسئول نامشخص"}
                  </span>

                  <span
                    className={`font-bold ${
                      priorityColors[command.priority] || ""
                    }`}
                  >
                    اولویت: {priorityNames[command.priority] || command.priority}
                  </span>

                  <span className="flex items-center gap-1">
                    <Clock size={15} />
                    ثبت: {new Date(command.created_at).toLocaleString("fa-IR")}
                  </span>

                  {command.due_at && (
                    <span>
                      مهلت: {new Date(command.due_at).toLocaleString("fa-IR")}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <footer className="pb-5 text-center text-xs text-slate-400">
          ERFAN MANAGER | سامانه مدیریت یکپارچه مؤسسه
        </footer>
      </div>
    </main>
  );
}
