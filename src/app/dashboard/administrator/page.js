import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { logActivity } from "../../../lib/activity-log";
import { logoutAction } from "../actions";
import EnableNotifications from "../../../components/EnableNotifications";
import StaffCommandReportForm from "../../../components/StaffCommandReportForm";
import Link from "next/link";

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
async function createPurchaseRequest(formData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const priority = String(formData.get("priority") || "normal");

  if (!title) {
    redirect("/dashboard/administrator?error=title");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    !profile.is_active ||
    profile.role !== "administrator"
  ) {
    redirect("/dashboard");
  }

  const { data: request, error } = await supabase
    .from("purchase_requests")
    .insert({
      title,
      description,
      requested_by: user.id,
      status: "pending",
      priority,
    })
    .select("id")
    .single();

  if (error) {
    redirect("/dashboard/administrator?error=save");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "purchase_request_created",
    description: `درخواست خرید «${title}» ثبت شد`,
    entityType: "purchase_request",
    entityId: request.id,
  });

  redirect("/dashboard/administrator?success=created");
}

async function createExpense(formData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const title = String(formData.get("title") || "").trim();
  const amount = Number(formData.get("amount"));
  const invoiceNumber = String(formData.get("invoice_number") || "").trim();
  const vendorName = String(formData.get("vendor_name") || "").trim();

  if (!title || !Number.isFinite(amount) || amount <= 0) {
    redirect("/dashboard/administrator?error=expense");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    !profile.is_active ||
    profile.role !== "administrator"
  ) {
    redirect("/dashboard");
  }

  const { data: expense, error } = await supabase
    .from("expenses")
    .insert({
      recorded_by: user.id,
      title,
      amount,
      invoice_number: invoiceNumber || null,
      vendor_name: vendorName || null,
    })
    .select("id")
    .single();

  if (error) {
    redirect("/dashboard/administrator?error=expense-save");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "expense_created",
    description: `هزینه «${title}» به مبلغ ${amount} ثبت شد`,
    entityType: "expense",
    entityId: expense.id,
  });

  redirect("/dashboard/administrator?success=expense");
}

async function createDelivery(formData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const itemName = String(formData.get("item_name") || "").trim();
  const quantity = Number(formData.get("quantity"));
  const recipient = String(formData.get("recipient") || "").trim();

  if (
    !itemName ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    redirect("/dashboard/administrator?error=delivery");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    !profile.is_active ||
    profile.role !== "administrator"
  ) {
    redirect("/dashboard");
  }

  const { data: delivery, error } = await supabase
    .from("inventory_deliveries")
    .insert({
      recorded_by: user.id,
      item_name: itemName,
      quantity,
      recipient: recipient || null,
    })
    .select("id")
    .single();

  if (error) {
    redirect("/dashboard/administrator?error=delivery-save");
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "inventory_delivery_created",
    description: `تحویل ${quantity} واحد «${itemName}» ثبت شد`,
    entityType: "inventory_delivery",
    entityId: delivery.id,
  });

  redirect("/dashboard/administrator?success=delivery");
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("fa-IR");
}

function statusLabel(status) {
  const labels = {
    pending: "در انتظار بررسی",
    approved: "تأیید شده",
    rejected: "رد شده",
    completed: "تکمیل شده",
    in_progress: "در حال انجام",
  };

  return labels[status] || status || "نامشخص";
}

export default async function AdministratorDashboard({ searchParams }) {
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

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.role !== "administrator"
  ) {
    redirect("/dashboard");
  }

  const [
    { data: requests },
    { data: expenses },
    { data: deliveries },
  ] = await Promise.all([
    supabase
      .from("purchase_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),

    supabase
      .from("expenses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),

    supabase
      .from("inventory_deliveries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const { data: commands, error: commandsError } = await supabase
    .from("commands")
    .select("id, title, description, priority, status, due_at, created_at")
    .eq("assigned_to", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const { data: commandReports, error: commandReportsError } = await supabase
    .from("command_reports")
    .select("id, command_id, report_text, result, review_status, review_note, created_at")
    .eq("submitted_by", user.id)
    .order("created_at", { ascending: false });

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
      description: "ثبت تحویل تجهیزات و اقلام",
      icon: PackageCheck,
    },
    {
      title: "گزارش عملکرد",
      description: "مشاهده سوابق عملیات کارپردازی",
      icon: FileText,
    },
  ];

  return (
    <main dir="rtl" className="min-h-screen bg-[#101827] text-slate-200">
      <header className="border-b border-white/10 bg-[#111d2e]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
              <ShieldCheck size={27} />
            </div>

            <div>
              <h1 className="font-black text-white">ERFAN MANAGER</h1>
              <p className="mt-1 text-xs text-slate-400">پنل کارپردازی</p>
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

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
        <section className="rounded-3xl border border-cyan-400/10 bg-gradient-to-l from-[#17344d] to-[#1B293C] p-7">
          <p className="mb-3 text-sm text-cyan-300">میز کار سازمانی</p>

          <h2 className="text-2xl font-black text-white">
            خوش آمدید، {profile.full_name}
          </h2>

          <p className="mt-3 text-sm leading-8 text-slate-400">
            مدیریت درخواست‌های خرید، دستورات ارجاع‌شده، هزینه‌ها و تحویل تجهیزات.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
            <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-400/10 px-4 py-2 text-xs text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              حساب سازمانی فعال
            </div>
            <EnableNotifications />
          </div>
        </section>

        {params?.success && (
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            عملیات با موفقیت ثبت شد.
          </div>
        )}

        {params?.error && (
          <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
            ثبت اطلاعات انجام نشد. ورودی‌ها و دسترسی دیتابیس را بررسی کنید.
          </div>
        )}
<section className="rounded-2xl border border-emerald-400/20 bg-[#1B293C] p-5">
  <Link
    href="/attendance"
    className="flex items-center justify-between gap-4"
  >
    <div className="flex items-center gap-3">
      <div className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300">
        <Clock size={25} />
      </div>
      <div>
        <h2 className="font-black text-white">حضور و غیاب</h2>
        <p className="mt-1 text-xs text-slate-400">
          ثبت ورود، ثبت خروج و مشاهده سوابق حضور
        </p>
      </div>
    </div>
    <span className="text-sm font-bold text-emerald-300">ورود ←</span>
  </Link>
</section>

        <section>
          <h2 className="mb-5 text-lg font-black text-white">
            امکانات کارپردازی
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-[#1B293C] p-5"
                >
                  <div className="mb-4 inline-flex rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
                    <Icon size={24} />
                  </div>

                  <h3 className="font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-7 text-slate-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-6">
          <h2 className="mb-5 flex items-center gap-2 font-black text-white">
            <ShoppingCart className="text-cyan-300" />
            ثبت درخواست خرید
          </h2>

          <form action={createPurchaseRequest} className="grid gap-4">
            <input
              name="title"
              required
              placeholder="عنوان درخواست خرید"
              className="rounded-xl border border-white/10 bg-[#101827] p-4 text-white outline-none"
            />

            <textarea
              name="description"
              rows={3}
              placeholder="شرح درخواست، تعداد و مشخصات کالا..."
              className="rounded-xl border border-white/10 bg-[#101827] p-4 text-white outline-none"
            />

            <select
              name="priority"
              defaultValue="normal"
              className="rounded-xl border border-white/10 bg-[#101827] p-4 text-white"
            >
              <option value="low">عادی</option>
              <option value="normal">متوسط</option>
              <option value="high">فوری</option>
            </select>

            <button className="rounded-xl bg-cyan-500 px-5 py-3 font-bold text-white">
              ثبت درخواست
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-6">
          <h2 className="mb-5 font-black text-white">درخواست‌های خرید</h2>

          {requests?.length ? (
            <div className="space-y-3">
              {requests.map((request) => (
                <div key={request.id} className="rounded-xl bg-[#101827] p-4">
                  <div className="flex flex-wrap justify-between gap-3">
                    <h3 className="font-bold text-white">{request.title}</h3>
                    <span className="text-xs text-cyan-300">
                      {statusLabel(request.status)}
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-7 text-slate-400">
                    {request.description || "بدون توضیحات"}
                  </p>

                  <p className="mt-3 text-xs text-slate-500">
                    ثبت: {formatDate(request.created_at)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">درخواستی ثبت نشده است.</p>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-6">
          <h2 className="mb-5 flex items-center gap-2 font-black text-white">
            <ClipboardList className="text-cyan-300" />
            دستورات ارجاع‌شده
          </h2>

          {commandsError || commandReportsError ? (
            <p className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm leading-7 text-red-300">
              دریافت دستورات با خطا مواجه شد. لطفاً موضوع را به مدیر سامانه اطلاع دهید.
            </p>
          ) : commands?.length ? (
            <div className="space-y-3">
              {commands.map((command) => {
                const report = (commandReports || []).find(
                  (item) => item.command_id === command.id
                );

                const reportStatusLabels = {
                  pending: "در انتظار بررسی مدیرعامل",
                  approved: "تأییدشده توسط مدیرعامل",
                  returned: "برگشت برای اصلاح",
                };

                const canSubmit =
                  ["new", "referred", "in_progress", "returned"].includes(
                    command.status
                  ) && (!report || report.review_status === "returned");

                return (
                  <div
                    key={command.id}
                    className="space-y-4 rounded-xl bg-[#101827] p-4"
                  >
                    <h3 className="font-bold text-white">{command.title}</h3>

                    <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                      {command.description || "بدون توضیحات"}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                      <span>وضعیت: {statusLabel(command.status)}</span>
                      <span>اولویت: {command.priority}</span>
                      <span>مهلت: {formatDate(command.due_at)}</span>
                    </div>

                    {report && (
                      <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                        <p className="text-sm font-bold text-white">
                          آخرین گزارش ارسالی
                        </p>
                        <p className="text-xs text-amber-300">
                          {reportStatusLabels[report.review_status] ||
                            report.review_status}
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                          {report.report_text}
                        </p>
                        {report.result && (
                          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                            نتیجه: {report.result}
                          </p>
                        )}
                        {report.review_note && (
                          <p className="rounded-lg bg-red-400/5 p-3 text-sm leading-7 text-red-300">
                            توضیح مدیرعامل: {report.review_note}
                          </p>
                        )}
                        <p className="text-xs text-slate-500">
                          تاریخ ارسال: {formatDate(report.created_at)}
                        </p>
                      </div>
                    )}

                    {canSubmit ? (
                      <StaffCommandReportForm
                        commandId={command.id}
                        report={
                          report?.review_status === "returned" ? report : null
                        }
                      />
                    ) : !report ? (
                      <p className="rounded-lg bg-white/5 p-3 text-xs leading-6 text-slate-400">
                        در وضعیت فعلی امکان ارسال گزارش وجود ندارد.
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              دستور ارجاع‌شده‌ای وجود ندارد.
            </p>
          )}
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#1B293C] p-6">
            <h2 className="mb-5 flex items-center gap-2 font-black text-white">
              <Receipt className="text-cyan-300" />
              ثبت هزینه و فاکتور
            </h2>

            <form action={createExpense} className="grid gap-3">
              <input
                name="title"
                required
                placeholder="شرح هزینه"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <input
                name="amount"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="مبلغ"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <input
                name="invoice_number"
                placeholder="شماره فاکتور"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <input
                name="vendor_name"
                placeholder="نام فروشنده"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <button className="rounded-xl bg-cyan-600 p-3 font-bold text-white">
                ثبت هزینه
              </button>
            </form>

            <div className="mt-5 space-y-2">
              {expenses?.map((expense) => (
                <div key={expense.id} className="rounded-lg bg-[#101827] p-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-white">{expense.title}</span>
                    <span className="text-cyan-300">
                      {Number(expense.amount).toLocaleString("fa-IR")}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {formatDate(expense.expense_date)}
                  </p>
                </div>
              ))}

              {!expenses?.length && (
                <p className="text-xs text-slate-500">هزینه‌ای ثبت نشده است.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#1B293C] p-6">
            <h2 className="mb-5 flex items-center gap-2 font-black text-white">
              <PackageCheck className="text-cyan-300" />
              ثبت تحویل کالا
            </h2>

            <form action={createDelivery} className="grid gap-3">
              <input
                name="item_name"
                required
                placeholder="نام کالا یا تجهیزات"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <input
                name="quantity"
                type="number"
                min="0.01"
                step="0.01"
                defaultValue="1"
                required
                placeholder="تعداد"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <input
                name="recipient"
                placeholder="تحویل‌گیرنده یا محل تحویل"
                className="rounded-xl border border-white/10 bg-[#101827] p-3 text-white"
              />

              <button className="rounded-xl bg-cyan-600 p-3 font-bold text-white">
                ثبت تحویل
              </button>
            </form>

            <div className="mt-5 space-y-2">
              {deliveries?.map((delivery) => (
                <div key={delivery.id} className="rounded-lg bg-[#101827] p-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-white">{delivery.item_name}</span>
                    <span className="text-cyan-300">
                      {Number(delivery.quantity).toLocaleString("fa-IR")}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    تحویل‌گیرنده: {delivery.recipient || "ثبت نشده"}
                  </p>
                </div>
              ))}

              {!deliveries?.length && (
                <p className="text-xs text-slate-500">تحویلی ثبت نشده است.</p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-6">
          <h2 className="mb-4 flex items-center gap-2 font-black text-white">
            <Clock className="text-cyan-300" />
            گزارش عملکرد
          </h2>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["درخواست خرید", requests?.length || 0],
              ["دستورات ارجاعی", commands?.length || 0],
              ["هزینه‌های ثبت‌شده", expenses?.length || 0],
              ["تحویل‌ها", deliveries?.length || 0],
            ].map(([label, count]) => (
              <div key={label} className="rounded-xl bg-[#101827] p-4">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="mt-2 text-2xl font-black text-cyan-300">
                  {Number(count).toLocaleString("fa-IR")}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

