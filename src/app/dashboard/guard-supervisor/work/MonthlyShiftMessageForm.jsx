
"use client";

import { useState } from "react";
import { submitMonthlyShiftMessageAction } from "./actions-monthly";
import MonthlyShiftExcelButton from "./MonthlyShiftExcelButton";

const months = [
  { value: "01", label: "فروردین" },
  { value: "02", label: "اردیبهشت" },
  { value: "03", label: "خرداد" },
  { value: "04", label: "تیر" },
  { value: "05", label: "مرداد" },
  { value: "06", label: "شهریور" },
  { value: "07", label: "مهر" },
  { value: "08", label: "آبان" },
  { value: "09", label: "آذر" },
  { value: "10", label: "دی" },
  { value: "11", label: "بهمن" },
  { value: "12", label: "اسفند" },
];

const years = Array.from({ length: 11 }, (_, i) =>
  String(1400 + i)
);

const emptyRow = () => ({
  id: `${Date.now()}-${Math.random()}`,
  guard_id: "",
  month: "",
  year: "۱۴۰۵",
  shift_count: "",
});

export default function MonthlyShiftMessageForm({ guards, status }) {
  const [rows, setRows] = useState([emptyRow()]);

  function updateRow(id, key, value) {
    setRows((current) =>
      current.map((row) =>
        row.id === id ? { ...row, [key]: value } : row
      )
    );
  }

  function addRow() {
    setRows((current) => [...current, emptyRow()]);
  }

  function removeRow(id) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  const exportRows = rows.map((row) => ({
    guard_name:
      guards.find((guard) => guard.id === row.guard_id)?.full_name || "",
    month_label:
      row.month && row.year
        ? `${row.year}/${row.month}`
        : "",
    shift_count:
      row.shift_count === "" ? "" : Number(row.shift_count),
  }));

  const submittedRows = rows.map(
    ({ guard_id, month, year, shift_count }) => ({
      guard_id,
      month_label: month && year ? `${year}/${month}` : "",
      shift_count,
    })
  );

  return (
    <section className="space-y-4 rounded-xl border border-cyan-200 bg-white p-4 shadow-sm">
      {status === "sent" && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          لیست شیفت با موفقیت ارسال شد.
        </p>
      )}

      {status === "invalid" && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          اطلاعات جدول معتبر نیست؛ نام نگهبان، ماه و تعداد شیفت را بررسی کنید.
        </p>
      )}

      {status === "failed" && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          ارسال پیام انجام نشد. ارتباط پایگاه داده یا تخصیص نگهبان را بررسی کنید.
        </p>
      )}

      <div>
        <h2 className="text-lg font-bold">
          ارسال لیست شیفت ماهانه
        </h2>
        <p className="mt-2 text-sm leading-7 text-gray-600">
          اطلاعات هر ردیف را دستی وارد کنید. هیچ محاسبه‌ای از سوابق حضور و غیاب انجام نمی‌شود.
        </p>
      </div>

      {guards.length === 0 ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          فهرست نگهبانان فعال این پروژه در دسترس نیست.
        </p>
      ) : (
        <form action={submitMonthlyShiftMessageAction} className="space-y-4">
          <input
            type="hidden"
            name="rows_json"
            value={JSON.stringify(submittedRows)}
          />

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-right">
                  <th className="p-3">نام نگهبان</th>
                  <th className="p-3">ماه</th>
                  <th className="p-3">سال</th>
                  <th className="p-3">تعداد شیفت</th>
                  <th className="p-3">حذف</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-slate-100">
                    <td className="p-2">
                      <select
                        required
                        value={row.guard_id}
                        onChange={(event) =>
                          updateRow(row.id, "guard_id", event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white p-3"
                      >
                        <option value="">انتخاب نگهبان</option>
                        {guards.map((guard) => (
                          <option key={guard.id} value={guard.id}>
                            {guard.full_name}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-2">
                      <select
                        required
                        value={row.month}
                        onChange={(event) =>
                          updateRow(row.id, "month", event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white p-3"
                      >
                        <option value="">انتخاب ماه</option>
                        {months.map((month) => (
                          <option key={month.value} value={month.value}>
                            {month.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-2">
                      <select
                        required
                        value={row.year}
                        onChange={(event) =>
                          updateRow(row.id, "year", event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white p-3"
                      >
                        {years.map((year) => (
                          <option key={year} value={year}>
                            {year}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-2">
                      <input
                        required
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        inputMode="numeric"
                        value={row.shift_count}
                        onChange={(event) =>
                          updateRow(row.id, "shift_count", event.target.value)
                        }
                        placeholder="مثلاً ۲۴"
                        className="w-full rounded-lg border border-slate-300 p-3"
                      />
                    </td>

                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        className="rounded-lg bg-red-50 px-3 py-2 font-bold text-red-700"
                        aria-label="حذف ردیف"
                      >
                        حذف
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={addRow}
              className="rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-800"
            >
              افزودن ردیف +
            </button>

            <MonthlyShiftExcelButton rows={exportRows} />
          </div>

          <button
            type="submit"
            disabled={rows.length === 0 || guards.length === 0}
            className="w-full rounded-lg bg-cyan-700 px-5 py-3 font-bold text-white hover:bg-cyan-800 disabled:opacity-50"
          >
            ارسال جدول به‌صورت پیام
          </button>
        </form>
      )}
    </section>
  );
}
