"use client";

import { useFormStatus } from "react-dom";
import { submitStaffCommandReport } from "../app/command-reports/actions";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "در حال ارسال گزارش..." : "ارسال گزارش برای مدیرعامل"}
    </button>
  );
}

export default function StaffCommandReportForm({
  commandId,
  report = null,
}) {
  return (
    <form
      action={submitStaffCommandReport}
      className="space-y-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4"
    >
      <input type="hidden" name="command_id" value={commandId} />

      <h4 className="font-bold text-emerald-300">
        {report ? "اصلاح و ارسال مجدد گزارش" : "ارسال نتیجه انجام دستور"}
      </h4>

      <div>
        <label className="mb-2 block text-sm text-slate-300">
          شرح اقدامات انجام‌شده
        </label>

        <textarea
          name="report_text"
          required
          maxLength={10000}
          rows={4}
          defaultValue={report?.report_text || ""}
          placeholder="اقدامات انجام‌شده را شرح دهید..."
          className="w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-sm leading-7 text-white outline-none focus:border-emerald-400"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm text-slate-300">
          نتیجه نهایی (اختیاری)
        </label>

        <textarea
          name="result"
          maxLength={10000}
          rows={2}
          defaultValue={report?.result || ""}
          placeholder="نتیجه یا توضیحات تکمیلی..."
          className="w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-sm leading-7 text-white outline-none focus:border-emerald-400"
        />
      </div>

      <SubmitButton />
    </form>
  );
}
