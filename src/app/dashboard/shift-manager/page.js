import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { logoutAction } from "../actions";
import {
  ShieldCheck,
  ClipboardList,
  Send,
  Clock3,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export const instant = false;

async function submitReport(formData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    profile.role !== "shift_manager" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const commandId = formData.get("command_id");
  const reportText = formData.get("report_text");
  const result = formData.get("result");

  if (!commandId || !reportText?.trim()) {
    redirect("/dashboard/shift-manager?error=empty");
  }

  const { data: command } = await supabase
    .from("commands")
    .select("id")
    .eq("id", commandId)
    .eq("assigned_to", user.id)
    .single();

  if (!command) {
    redirect("/dashboard/shift-manager?error=access");
  }

  const { error } = await supabase
    .from("command_reports")
    .insert({
      command_id: commandId,
      submitted_by: user.id,
      report_text: reportText.trim(),
      result: result?.trim() || null,
    });

  if (error) {
    redirect("/dashboard/shift-manager?error=save");
  }

  redirect("/dashboard/shift-manager?sent=1");
}

export default async function ShiftManagerPage({ searchParams }) {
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
    profile.role !== "shift_manager" ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const { data: commands = [] } = await supabase
    .from("commands")
    .select("id, title, description, priority, status, due_at, created_at")
    .eq("assigned_to", user.id)
    .order("created_at", { ascending: false });

  const { data: reports = [] } = await supabase
    .from("command_reports")
    .select("id, command_id, report_text, result, created_at")
    .eq("submitted_by", user.id)
    .order("created_at", { ascending: false });

  const params = await searchParams;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] text-slate-200"
    >
      <header className="border-b border-white/10 bg-[#111d2e] px-4 py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
              <ShieldCheck size={25} />
            </div>
            <div>
              <h1 className="font-black text-white">ERFAN MANAGER</h1>
              <p className="mt-1 text-xs text-slate-400">
                پنل سرپرست شیفت
              </p>
            </div>
          </div>

          <form action={logoutAction}>
            <button className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-xs font-bold text-red-300">
              خروج
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-7">
        <section className="rounded-3xl border border-cyan-400/10 bg-gradient-to-l from-[#17344d] to-[#1B293C] p-6">
          <p className="text-sm text-cyan-300">میز کار عملیاتی</p>
          <h2 className="mt-3 text-2xl font-black text-white">
            خوش آمدید، {profile.full_name}
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-400">
            دستورات مدیرعامل را مشاهده کنید و نتیجه اقدامات
            خود را به‌صورت گزارش کاری ارسال کنید.
          </p>
        </section>

        {params?.sent && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 size={19} />
            گزارش کاری با موفقیت ارسال شد.
          </div>
        )}

        {params?.error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
            <AlertCircle size={19} />
            ارسال گزارش انجام نشد. اطلاعات دسترسی و سیاست‌های دیتابیس باید بررسی شوند.
          </div>
        )}

        <section>
          <div className="mb-4 flex items-center gap-2">
            <ClipboardList className="text-cyan-400" />
            <h2 className="text-lg font-black text-white">
              دستورات ارجاع‌شده
            </h2>
            <span className="mr-auto rounded-lg bg-white/5 px-3 py-1 text-xs">
              {commands.length} دستور
            </span>
          </div>

          {commands.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#1B293C] p-8 text-center">
              <ClipboardList className="mx-auto text-slate-500" size={35} />
              <p className="mt-4 font-bold text-white">
                هنوز دستوری به شما ارجاع نشده است.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                دستورات جدید مدیرعامل در این قسمت نمایش داده می‌شوند.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {commands.map((command) => (
                <article
                  key={command.id}
                  className="rounded-2xl border border-white/10 bg-[#1B293C] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-black text-white">
                      {command.title}
                    </h3>
                    <span className="rounded-lg bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">
                      {command.priority || "عادی"}
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-8 text-slate-400">
                    {command.description}
                  </p>

                  {command.due_at && (
                    <p className="mt-3 flex items-center gap-2 text-xs text-amber-300">
                      <Clock3 size={15} />
                      مهلت انجام:{" "}
                      {new Date(command.due_at).toLocaleDateString("fa-IR")}
                    </p>
                  )}

                  <div className="my-5 border-t border-white/10" />

                  <form action={submitReport} className="space-y-4">
                    <input
                      type="hidden"
                      name="command_id"
                      value={command.id}
                    />

                    <div>
                      <label className="mb-2 block text-sm font-bold text-white">
                        گزارش اقدامات انجام‌شده
                      </label>
                      <textarea
                        name="report_text"
                        required
                        rows={4}
                        placeholder="شرح اقدامات انجام‌شده را بنویسید..."
                        className="w-full rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-white outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-bold text-white">
                        نتیجه کار
                      </label>
                      <textarea
                        name="result"
                        rows={2}
                        placeholder="نتیجه نهایی یا موارد باقی‌مانده..."
                        className="w-full rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-white outline-none focus:border-cyan-400"
                      />
                    </div>

                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 font-bold text-[#071525] transition hover:bg-cyan-400"
                    >
                      <Send size={17} />
                      ارسال گزارش به مدیرعامل
                    </button>
                  </form>
                </article>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-lg font-black text-white">
            گزارش‌های ارسال‌شده
          </h2>

          {reports.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-[#1B293C] p-5 text-sm text-slate-400">
              هنوز گزارشی ارسال نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="rounded-xl border border-white/10 bg-[#1B293C] p-4"
                >
                  <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                    {report.report_text}
                  </p>
                  {report.result && (
                    <p className="mt-3 text-sm leading-7 text-emerald-300">
                      نتیجه: {report.result}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-slate-500">
                    {new Date(report.created_at).toLocaleString("fa-IR")}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="border-t border-white/10 py-5 text-center text-xs text-slate-500">
          ERFAN MANAGER · پنل سرپرست شیفت
        </footer>
      </div>
    </main>
  );
}
