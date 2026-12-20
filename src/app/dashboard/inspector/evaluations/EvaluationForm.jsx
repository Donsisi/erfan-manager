"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { submitGuardEvaluationAction } from "./actions";

// هیچ‌کدام از معیارها به‌صورت پیش‌فرض انتخاب نشده است.
const CRITERIA = [
  {
    name: "appearance_ok",
    title: "وضعیت ظاهری",
    options: [
      { value: "yes", label: "مناسب" },
      { value: "no", label: "نامناسب" },
    ],
  },
  {
    name: "on_post",
    title: "حضور در محل خدمت",
    options: [
      { value: "yes", label: "سر پست بود" },
      { value: "no", label: "سر پست نبود" },
    ],
  },
  {
    name: "was_asleep",
    title: "وضعیت خواب",
    options: [
      { value: "yes", label: "خواب بود" },
      { value: "no", label: "خواب نبود" },
    ],
  },
  {
    name: "report_written",
    title: "گزارش‌نویسی",
    options: [
      { value: "yes", label: "گزارش‌نویسی انجام شده" },
      { value: "no", label: "گزارش‌نویسی انجام نشده" },
    ],
  },
];

const RATING_LABELS = ["بسیار ضعیف", "ضعیف", "متوسط", "خوب", "عالی"];

function SubmitButton({ disabled }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="w-full rounded-xl bg-cyan-600 p-3 font-bold hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {pending ? "در حال ثبت..." : "ثبت ارزیابی"}
    </button>
  );
}

export default function EvaluationForm({ projectId, guardId }) {
  const [rating, setRating] = useState(0);
  const [ratingError, setRatingError] = useState(false);

  function handleSubmit(event) {
    if (rating < 1) {
      event.preventDefault();
      setRatingError(true);
    }
  }

  return (
    <form
      action={submitGuardEvaluationAction}
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="guard_id" value={guardId} />
      <input type="hidden" name="star_rating" value={rating || ""} />

      {CRITERIA.map((criterion) => (
        <fieldset
          key={criterion.name}
          className="rounded-xl border border-white/10 bg-[#101827] p-4"
        >
          <legend className="px-1 text-sm font-bold text-slate-300">
            {criterion.title}
          </legend>

          <div className="mt-2 grid grid-cols-2 gap-3">
            {criterion.options.map((option) => (
              <label
                key={option.value}
                className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#1B293C] p-3 text-center text-sm has-[:checked]:border-cyan-400 has-[:checked]:bg-cyan-500/10 has-[:checked]:font-bold has-[:checked]:text-cyan-300"
              >
                <input
                  type="radio"
                  name={criterion.name}
                  value={option.value}
                  required
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="rounded-xl border border-white/10 bg-[#101827] p-4">
        <p className="text-sm font-bold text-slate-300">امتیاز کلی</p>

        <div
          className="mt-3 flex items-center justify-center gap-1"
          role="radiogroup"
          aria-label="امتیاز کلی از ۱ تا ۵ ستاره"
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} ستاره`}
              onClick={() => {
                setRating(value);
                setRatingError(false);
              }}
              className={`h-12 w-12 text-4xl leading-none transition ${
                value <= rating ? "text-amber-400" : "text-slate-600"
              }`}
            >
              ★
            </button>
          ))}
        </div>

        <p className="mt-2 text-center text-xs text-slate-400">
          {rating > 0
            ? `${rating} از ۵ — ${RATING_LABELS[rating - 1]}`
            : "یک امتیاز انتخاب کنید"}
        </p>

        {ratingError && (
          <p className="mt-2 text-center text-xs text-amber-300">
            برای ثبت ارزیابی، امتیاز کلی را انتخاب کنید.
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="notes"
          className="mb-2 block text-sm text-slate-300"
        >
          توضیحات تکمیلی (اختیاری)
        </label>

        <textarea
          id="notes"
          name="notes"
          rows={4}
          maxLength={2000}
          placeholder="در صورت نیاز توضیحات بازرس..."
          className="w-full resize-y rounded-xl border border-white/10 bg-[#101827] p-3 text-sm leading-7 text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
        />
      </div>

      <SubmitButton />
    </form>
  );
}
