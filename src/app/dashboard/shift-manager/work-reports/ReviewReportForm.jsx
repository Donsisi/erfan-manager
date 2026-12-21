"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { reviewGuardWorkReportAction } from "./actions";

function SubmitButton({ decision, children }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
        decision === "approved"
          ? "bg-green-700 hover:bg-green-800"
          : "bg-amber-700 hover:bg-amber-800"
      }`}
    >
      {pending ? "در حال ثبت..." : children}
    </button>
  );
}

export default function ReviewReportForm({ reportId }) {
  const [decision, setDecision] = useState("approved");

  return (
    <form action={reviewGuardWorkReportAction} className="space-y-3">
      <input type="hidden" name="report_id" value={reportId} />
      <input type="hidden" name="decision" value={decision} />

      <fieldset className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            value="approved"
            checked={decision === "approved"}
            onChange={() => setDecision("approved")}
          />
          تأیید گزارش
        </label>

        <label className="flex items-center gap-2">
          <input
            type="radio"
            value="returned"
            checked={decision === "returned"}
            onChange={() => setDecision("returned")}
          />
          برگشت برای اصلاح
        </label>
      </fieldset>

      <textarea
        name="note"
        rows={3}
        required={decision === "returned"}
        placeholder={
          decision === "returned"
            ? "علت برگشت و موارد موردنیاز برای اصلاح را بنویسید..."
            : "توضیح اختیاری"
        }
        className="w-full rounded-lg border border-gray-300 bg-transparent p-3 text-sm"
      />

      <div className="flex flex-wrap gap-2">
        <SubmitButton decision={decision}>
          {decision === "approved" ? "ثبت تأیید" : "ثبت برگشت"}
        </SubmitButton>
      </div>
    </form>
  );
}
