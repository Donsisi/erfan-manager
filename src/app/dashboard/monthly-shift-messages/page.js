import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import MonthlyShiftExcelButton from "../guard-supervisor/work/MonthlyShiftExcelButton";

export const instant = false;

export default async function MonthlyShiftMessagesPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile?.is_active ||
    !["ceo", "admin", "shift_manager"].includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  const isAdmin = profile.role === "admin";

  const { data: messages, error } = await supabase
    .from("guard_monthly_shift_messages")
    .select("id, project_id, submitted_by, created_at")
    .order("created_at", { ascending: false });

  const messageIds = (messages || []).map((item) => item.id);
  const projectIds = [...new Set((messages || []).map((item) => item.project_id))];
  const submitterIds = [...new Set((messages || []).map((item) => item.submitted_by))];

  const [rowResult, projectResult, profileResult] = await Promise.all([
    messageIds.length
      ? supabase
          .from("guard_monthly_shift_message_rows")
          .select("id, message_id, guard_name_snapshot, month_label, shift_count, row_order")
          .in("message_id", messageIds)
          .order("row_order")
      : Promise.resolve({ data: [] }),

    projectIds.length
      ? supabase
          .from("projects")
          .select("id, project_name")
          .in("id", projectIds)
      : Promise.resolve({ data: [] }),

    submitterIds.length
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", submitterIds)
      : Promise.resolve({ data: [] }),
  ]);

  const projects = new Map(
    (projectResult.data || []).map((item) => [item.id, item.project_name])
  );

  const submitters = new Map(
    (profileResult.data || []).map((item) => [item.id, item.full_name])
  );

  const groupedRows = new Map();

  for (const row of rowResult.data || []) {
    if (!groupedRows.has(row.message_id)) {
      groupedRows.set(row.message_id, []);
    }

    groupedRows.get(row.message_id).push(row);
  }

  const backHref =
    profile.role === "ceo"
      ? "/dashboard"
      : isAdmin
        ? "/dashboard/admin"
        : "/dashboard/shift-manager";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-slate-100 p-4 text-slate-800 sm:p-7"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">
              پیام‌های لیست شیفت ماهانه
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              پیام‌های ثبت‌شده توسط سرپرستان نگهبانی
            </p>
          </div>

          <Link
            href={backHref}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm"
          >
            بازگشت به پنل
          </Link>
        </header>

        {error ? (
          <p className="rounded-xl bg-red-50 p-4 text-red-700">
            دریافت پیام‌ها با خطا مواجه شد.
          </p>
        ) : !messages?.length ? (
          <p className="rounded-xl border bg-white p-8 text-center text-slate-500">
            هنوز لیست شیفتی ارسال نشده است.
          </p>
        ) : (
          <div className="space-y-5">
            {messages.map((message) => {
              const rows = groupedRows.get(message.id) || [];

              const exportRows = rows.map((row) => ({
                guard_name: row.guard_name_snapshot,
                month_label: row.month_label,
                shift_count: row.shift_count,
              }));

              return (
                <article
                  key={message.id}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-bold">
                        {projects.get(message.project_id) || "پروژه"}
                      </h2>

                      <p className="mt-1 text-xs text-slate-500">
                        ارسال‌کننده: {submitters.get(message.submitted_by) || "سرپرست پروژه"} ·{" "}
                        {new Date(message.created_at).toLocaleString("fa-IR", {
                          timeZone: "Asia/Tehran",
                        })}
                      </p>
                    </div>

                    <MonthlyShiftExcelButton
                      rows={exportRows}
                      filename={`لیست-شیفت-${message.id.slice(0, 8)}.xls`}
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[500px] border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-100 text-right">
                          <th className="p-3">نام نگهبان</th>
                          <th className="p-3">ماه</th>
                          <th className="p-3">تعداد شیفت</th>
                        </tr>
                      </thead>

                      <tbody>
                        {rows.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-slate-100"
                          >
                            <td className="p-3">
                              {row.guard_name_snapshot}
                            </td>
                            <td className="p-3">{row.month_label}</td>
                            <td className="p-3">{row.shift_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
