import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

export const instant = false;

const OFFICE_ROLES = {
  administrator: "کارپرداز",
  accountant: "حسابدار",
  clerk: "دفتردار",
  shift_manager: "سرپرست شیفت",
};

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

export default async function PersonnelPage() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: currentProfile } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !currentProfile ||
    !["ceo", "admin"].includes(currentProfile.role) ||
    !currentProfile.is_active
  ) {
    redirect("/dashboard");
  }

  const isAdmin = currentProfile.role === "admin";
  const backHref = isAdmin ? "/dashboard/admin" : "/dashboard";

  const { data: personnel, error: personnelError } = await supabase
    .from("profiles")
    .select("id, username, full_name, role, is_active, created_at")
    .in("role", Object.keys(OFFICE_ROLES))
    .order("full_name", { ascending: true });

  const staffIds = (personnel || []).map((person) => person.id);

  let attendance = [];
  let attendanceError = null;

  if (staffIds.length > 0) {
    const result = await supabase
      .from("attendance_records")
      .select("id, employee_id, check_in_at, check_out_at")
      .in("employee_id", staffIds)
      .order("check_in_at", { ascending: false })
      .limit(200);

    attendance = result.data || [];
    attendanceError = result.error;
  }

  const latestAttendance = new Map();

  for (const record of attendance) {
    if (!latestAttendance.has(record.employee_id)) {
      latestAttendance.set(record.employee_id, record);
    }
  }

  const activeCount = (personnel || []).filter(
    (person) => person.is_active
  ).length;

  const inactiveCount = (personnel || []).length - activeCount;

  const checkedInCount = [...latestAttendance.values()].filter(
    (record) => !record.check_out_at
  ).length;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-slate-950 p-4 text-slate-100 sm:p-6"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-400">
              {isAdmin ? "پنل مدیریت سازمانی" : "پنل مدیریت مدیرعامل"}
            </p>
            <h1 className="mt-1 text-2xl font-bold">مدیریت پرسنل</h1>
            <p className="mt-2 text-sm text-slate-400">
              فهرست کارکنان دفتر و آخرین وضعیت حضور و غیاب
            </p>
          </div>

          <a
            href={backHref}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
          >
            بازگشت به پنل
          </a>
        </header>

        {personnelError && (
          <section className="rounded-2xl border border-red-800 bg-red-950/40 p-4 text-sm text-red-300">
            دریافت فهرست پرسنل با خطا مواجه شد:{" "}
            {personnelError.message}
          </section>
        )}

        {attendanceError && (
          <section className="rounded-2xl border border-amber-800 bg-amber-950/30 p-4 text-sm text-amber-300">
            دریافت سوابق حضور و غیاب با خطا مواجه شد:{" "}
            {attendanceError.message}
          </section>
        )}

        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard title="کل کارکنان دفتر" value={(personnel || []).length} />
          <StatCard title="پرسنل فعال" value={activeCount} />
          <StatCard title="پرسنل غیرفعال" value={inactiveCount} />
          <StatCard title="آخرین وضعیت ورود باز" value={checkedInCount} />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="border-b border-slate-800 p-4">
            <h2 className="text-lg font-bold">فهرست کارکنان دفتر</h2>
            <p className="mt-1 text-xs text-slate-400">
              اطلاعات حساب‌های سازمانی
            </p>
          </div>

          {!personnelError && (!personnel || personnel.length === 0) ? (
            <p className="p-6 text-center text-sm text-slate-400">
              هنوز کارمند دفتری ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-right text-sm">
                <thead className="bg-slate-800/70 text-slate-300">
                  <tr>
                    <th className="p-4">نام و نام خانوادگی</th>
                    <th className="p-4">نام کاربری</th>
                    <th className="p-4">سمت</th>
                    <th className="p-4">وضعیت حساب</th>
                    <th className="p-4">آخرین ورود</th>
                  </tr>
                </thead>

                <tbody>
                  {(personnel || []).map((person) => {
                    const lastRecord = latestAttendance.get(person.id);

                    return (
                      <tr
                        key={person.id}
                        className="border-t border-slate-800"
                      >
                        <td className="p-4 font-medium">
                          {person.full_name}
                        </td>
                        <td className="p-4 text-slate-400">
                          {person.username}
                        </td>
                        <td className="p-4">
                          {OFFICE_ROLES[person.role]}
                        </td>
                        <td className="p-4">
                          <span
                            className={
                              person.is_active
                                ? "rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400"
                                : "rounded-full bg-red-500/10 px-3 py-1 text-xs text-red-400"
                            }
                          >
                            {person.is_active ? "فعال" : "غیرفعال"}
                          </span>
                        </td>
                        <td className="p-4 text-slate-400">
                          {lastRecord
                            ? formatDate(lastRecord.check_in_at)
                            : "بدون سابقه"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="border-b border-slate-800 p-4">
            <h2 className="text-lg font-bold">
              آخرین سوابق حضور و غیاب کارکنان دفتر
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              حداکثر ۲۰۰ رکورد آخر
            </p>
          </div>

          {attendance.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">
              هنوز سابقه حضور و غیابی برای کارکنان دفتر ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-right text-sm">
                <thead className="bg-slate-800/70 text-slate-300">
                  <tr>
                    <th className="p-4">کارمند</th>
                    <th className="p-4">تاریخ و ساعت ورود</th>
                    <th className="p-4">تاریخ و ساعت خروج</th>
                    <th className="p-4">وضعیت</th>
                  </tr>
                </thead>

                <tbody>
                  {attendance.map((record) => {
                    const person = (personnel || []).find(
                      (item) => item.id === record.employee_id
                    );

                    return (
                      <tr
                        key={record.id}
                        className="border-t border-slate-800"
                      >
                        <td className="p-4">
                          {person?.full_name || "کارمند"}
                        </td>
                        <td className="p-4 text-slate-300">
                          {formatDate(record.check_in_at)}
                        </td>
                        <td className="p-4 text-slate-300">
                          {formatDate(record.check_out_at)}
                        </td>
                        <td className="p-4">
                          {record.check_out_at ? (
                            <span className="text-slate-400">
                              خروج ثبت شده
                            </span>
                          ) : (
                            <span className="text-emerald-400">
                              ورود ثبت شده؛ خروج نامشخص
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-slate-500">
          اطلاعات بر اساس سوابق ثبت‌شده در سامانه نمایش داده می‌شود.
        </p>
      </div>
    </main>
  );
}

function StatCard({ title, value }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <p className="text-xs text-slate-400">{title}</p>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}
