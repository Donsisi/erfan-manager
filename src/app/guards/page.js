import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../lib/supabase/server";
import { createAdminClient } from "../../lib/supabase/admin";
import {
  createGuard,
  updateGuard,
  setGuardStatus,
} from "./actions";

export const instant = false;

export default async function GuardsPage({ searchParams }) {
  await connection();

  const params = await searchParams;
  const query = String(params?.q || "").trim().toLowerCase();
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
    !["ceo", "admin"].includes(profile.role) ||
    !profile.is_active
  ) {
    redirect("/dashboard");
  }

  const isCEO = profile.role === "ceo";
  const admin = createAdminClient();

  const { data: guards, error } = await admin
    .from("guards")
    .select(
      "id, full_name, personnel_code, father_name, phone, phone2, workplace, branch, notes, is_active, created_at"
    )
    .order("full_name", { ascending: true });

  let privateMap = new Map();

  // اطلاعات خصوصی فقط برای مدیرعامل دریافت می‌شود.
  if (isCEO) {
    const guardIds = (guards || []).map((guard) => guard.id);

    if (guardIds.length) {
      const { data: privateDetails } = await admin
        .from("guard_private_details")
        .select("guard_id, national_id")
        .in("guard_id", guardIds);

      privateMap = new Map(
        (privateDetails || []).map((item) => [
          item.guard_id,
          item.national_id,
        ])
      );
    }
  }

  const allGuards = (guards || []).map((guard) => ({
    ...guard,
    ...(isCEO
      ? { national_id: privateMap.get(guard.id) || "" }
      : {}),
  }));

  const filteredGuards = query
    ? allGuards.filter((guard) => {
        const searchableFields = [
          guard.full_name,
          guard.personnel_code,
          guard.father_name,
          guard.phone,
          guard.phone2,
          guard.workplace,
          guard.branch,
        ];

        if (isCEO) {
          searchableFields.push(guard.national_id);
        }

        return searchableFields
          .join(" ")
          .toLowerCase()
          .includes(query);
      })
    : allGuards;

  const activeCount = allGuards.filter(
    (guard) => guard.is_active
  ).length;

  const inactiveCount = allGuards.length - activeCount;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-slate-950 p-4 text-slate-100 sm:p-6"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-400">
              {isCEO ? "پنل مدیریت مدیرعامل" : "پنل مدیریت سازمانی"}
            </p>
            <h1 className="mt-1 text-2xl font-black">
              بانک اطلاعات نگهبانان
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              ثبت، جست‌وجو و مدیریت اطلاعات عمومی و وضعیت نگهبانان
            </p>
          </div>

          <Link
            href={isCEO ? "/dashboard" : "/dashboard/admin"}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
          >
            بازگشت به پنل
          </Link>
        </header>

        {!isCEO && (
          <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-300">
            اطلاعات خصوصی و کد ملی نگهبانان در دسترس حساب ادمین نیست.
          </p>
        )}

        <section className="grid grid-cols-3 gap-3">
          <Stat title="کل نگهبانان" value={allGuards.length} />
          <Stat title="فعال" value={activeCount} />
          <Stat title="غیرفعال" value={inactiveCount} />
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
          <h2 className="mb-5 text-lg font-bold">ثبت نگهبان جدید</h2>

          <form
            action={createGuard}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <Field
              name="full_name"
              label="نام و نام خانوادگی"
              required
            />
            <Field name="personnel_code" label="کد پرسنلی" />
            <Field name="father_name" label="نام پدر" />

            {isCEO && (
              <Field
                name="national_id"
                label="کد ملی"
                maxLength={20}
              />
            )}

            <Field name="phone" label="تلفن همراه" />
            <Field name="phone2" label="تلفن دوم" />
            <Field name="workplace" label="محل خدمت" />
            <Field name="branch" label="فرعی" />
            <Field name="notes" label="توضیحات" />

            <div className="flex items-end sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                className="w-full rounded-xl bg-cyan-600 px-5 py-3 font-bold text-white transition hover:bg-cyan-500 sm:w-auto"
              >
                ثبت اطلاعات نگهبان
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
            <div>
              <h2 className="text-lg font-bold">فهرست نگهبانان</h2>
              <p className="mt-1 text-xs text-slate-400">
                {filteredGuards.length} مورد از {allGuards.length} نگهبان
              </p>
            </div>

            <form method="GET" className="flex w-full gap-2 sm:w-auto">
              <input
                type="search"
                name="q"
                defaultValue={params?.q || ""}
                placeholder="جست‌وجوی نام، کد، تلفن..."
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-500 sm:w-72"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-700 px-4 py-2 text-sm hover:bg-slate-600"
              >
                جست‌وجو
              </button>

              {query && (
                <Link
                  href="/guards"
                  className="rounded-xl border border-slate-700 px-3 py-2 text-sm"
                >
                  پاک
                </Link>
              )}
            </form>
          </div>

          {error ? (
            <p className="p-6 text-center text-red-400">
              خطا در دریافت اطلاعات: {error.message}
            </p>
          ) : filteredGuards.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">
              {query
                ? "موردی با مشخصات جست‌وجوشده پیدا نشد."
                : "هنوز نگهبانی ثبت نشده است. از فرم بالا استفاده کنید."}
            </p>
          ) : (
            <div className="divide-y divide-slate-800">
              {filteredGuards.map((guard) => (
                <details key={guard.id} className="group">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4 transition hover:bg-slate-800/50">
                    <div className="min-w-0">
                      <p className="font-bold text-white">
                        {guard.full_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        کد پرسنلی: {guard.personnel_code || "—"}
                        {" · "}
                        {guard.phone || "بدون تلفن"}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={
                          guard.is_active
                            ? "rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400"
                            : "rounded-full bg-red-500/10 px-3 py-1 text-xs text-red-400"
                        }
                      >
                        {guard.is_active ? "فعال" : "غیرفعال"}
                      </span>
                      <span className="text-xs text-cyan-400">
                        جزئیات و ویرایش
                      </span>
                    </div>
                  </summary>

                  <div className="border-t border-slate-800 bg-slate-950/50 p-4 sm:p-6">
                    <Link
                      href={`/guards/${guard.id}/evaluations`}
                      className="mb-4 inline-block rounded-xl border border-cyan-400/30 bg-cyan-400/5 px-4 py-2 text-sm font-bold text-cyan-300 hover:bg-cyan-400/10"
                    >
                      آرشیو ارزیابی عملکرد
                    </Link>

                    <form
                      action={updateGuard}
                      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      <input
                        type="hidden"
                        name="id"
                        value={guard.id}
                      />

                      <Field
                        name="full_name"
                        label="نام و نام خانوادگی"
                        defaultValue={guard.full_name}
                        required
                      />
                      <Field
                        name="personnel_code"
                        label="کد پرسنلی"
                        defaultValue={guard.personnel_code}
                      />
                      <Field
                        name="father_name"
                        label="نام پدر"
                        defaultValue={guard.father_name}
                      />

                      {isCEO && (
                        <Field
                          name="national_id"
                          label="کد ملی"
                          defaultValue={guard.national_id}
                          maxLength={20}
                        />
                      )}

                      <Field
                        name="phone"
                        label="تلفن همراه"
                        defaultValue={guard.phone}
                      />
                      <Field
                        name="phone2"
                        label="تلفن دوم"
                        defaultValue={guard.phone2}
                      />
                      <Field
                        name="workplace"
                        label="محل خدمت"
                        defaultValue={guard.workplace}
                      />
                      <Field
                        name="branch"
                        label="فرعی"
                        defaultValue={guard.branch}
                      />
                      <Field
                        name="notes"
                        label="توضیحات"
                        defaultValue={guard.notes}
                      />

                      <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-3">
                        <button
                          type="submit"
                          className="rounded-xl bg-cyan-600 px-5 py-3 text-sm font-bold hover:bg-cyan-500"
                        >
                          ذخیره ویرایش‌ها
                        </button>
                      </div>
                    </form>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                      <p className="text-xs text-slate-500">
                        شناسه:{" "}
                        <span dir="ltr">{guard.id}</span>
                      </p>

                      <form action={setGuardStatus}>
                        <input
                          type="hidden"
                          name="id"
                          value={guard.id}
                        />
                        <input
                          type="hidden"
                          name="is_active"
                          value={guard.is_active ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className={
                            guard.is_active
                              ? "rounded-xl border border-red-500/30 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10"
                              : "rounded-xl border border-emerald-500/30 px-4 py-2 text-sm text-emerald-400 hover:bg-emerald-500/10"
                          }
                        >
                          {guard.is_active
                            ? "غیرفعال‌سازی نگهبان"
                            : "فعال‌سازی نگهبان"}
                        </button>
                      </form>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>

        <p className="text-center text-xs text-slate-500">
          {isCEO
            ? "اطلاعات خصوصی فقط برای مدیرعامل نمایش داده می‌شود."
            : "حساب ادمین به اطلاعات خصوصی و کد ملی نگهبانان دسترسی ندارد."}
          {" "}
          حذف فیزیکی نگهبان انجام نمی‌شود تا سوابق حفظ شوند.
        </p>
      </div>
    </main>
  );
}

function Field({
  name,
  label,
  defaultValue = "",
  required = false,
  maxLength = 200,
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-slate-300">
        {label}
      </span>
      <input
        name={name}
        type="text"
        defaultValue={defaultValue || ""}
        required={required}
        maxLength={maxLength}
        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none transition focus:border-cyan-500"
      />
    </label>
  );
}

function Stat({ title, value }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <p className="text-xs text-slate-400">{title}</p>
      <p className="mt-3 text-2xl font-black text-white">{value}</p>
    </div>
  );
}
