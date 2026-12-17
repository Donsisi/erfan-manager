"use client";

import { useEffect, useMemo, useState } from "react";
import {
  toJalaali,
  toGregorian,
  jalaaliMonthLength,
} from "jalaali-js";

const WEEK_DAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];

const MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

function parseGregorian(value) {
  const [gy, gm, gd] = value.split("-").map(Number);
  return toJalaali(gy, gm, gd);
}

function toGregorianString(jy, jm, jd) {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);

  return `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;
}

function getWeekDay(jy, jm, jd) {
  const date = toGregorian(jy, jm, jd);
  const day = new Date(
    Date.UTC(date.gy, date.gm - 1, date.gd)
  ).getUTCDay();

  return (day + 1) % 7;
}

export default function JalaliDatePicker({
  name = "work_date",
  value,
  onChange,
  min,
  max,
  required = false,
}) {
  const initial = parseGregorian(
    value || min || max || "2026-03-20"
  );

  const [selected, setSelected] = useState(value || "");
  const [month, setMonth] = useState({
    jy: initial.jy,
    jm: initial.jm,
  });

  // همگام‌سازی با تغییر مقدار دریافتی از کامپوننت والد
  useEffect(() => {
    if (value) {
      setSelected(value);
      setMonth(parseGregorian(value));
    } else {
      setSelected("");
    }
  }, [value]);

  const days = useMemo(() => {
    const firstDay = getWeekDay(month.jy, month.jm, 1);
    const count = jalaaliMonthLength(month.jy, month.jm);

    return [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: count }, (_, i) => i + 1),
    ];
  }, [month]);

  function changeMonth(amount) {
    setMonth((current) => {
      let jy = current.jy;
      let jm = current.jm + amount;

      if (jm > 12) {
        jm = 1;
        jy += 1;
      } else if (jm < 1) {
        jm = 12;
        jy -= 1;
      }

      return { jy, jm };
    });
  }

  function selectDay(day) {
    if (!day) return;

    const gregorian = toGregorianString(
      month.jy,
      month.jm,
      day
    );

    if (min && gregorian < min) return;
    if (max && gregorian > max) return;

    setSelected(gregorian);
    onChange?.(gregorian);
  }

  const selectedJalali = selected
    ? parseGregorian(selected)
    : null;

  return (
    <div className="space-y-3">
      <input
        type="hidden"
        name={name}
        value={selected}
      />

      <div className="rounded-xl border border-gray-200 bg-white p-3">
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            className="rounded-lg bg-gray-100 px-4 py-2 hover:bg-gray-200"
            aria-label="ماه قبل"
          >
            →
          </button>

          <div className="text-center font-bold">
            {MONTHS[month.jm - 1]}{" "}
            {month.jy.toLocaleString("fa-IR")}
          </div>

          <button
            type="button"
            onClick={() => changeMonth(1)}
            className="rounded-lg bg-gray-100 px-4 py-2 hover:bg-gray-200"
            aria-label="ماه بعد"
          >
            ←
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-xs font-medium text-gray-500"
            >
              {day.slice(0, 2)}
            </div>
          ))}

          {days.map((day, index) => {
            const gregorian = day
              ? toGregorianString(month.jy, month.jm, day)
              : "";

            const disabled =
              !day ||
              (min && gregorian < min) ||
              (max && gregorian > max);

            const active =
              day &&
              selectedJalali &&
              selectedJalali.jy === month.jy &&
              selectedJalali.jm === month.jm &&
              selectedJalali.jd === day;

            return (
              <button
                key={`${month.jy}-${month.jm}-${index}`}
                type="button"
                disabled={disabled}
                onClick={() => selectDay(day)}
                aria-pressed={Boolean(active)}
                className={`min-h-10 rounded-lg text-sm transition ${
                  active
                    ? "bg-blue-700 font-bold text-white"
                    : disabled
                      ? "cursor-not-allowed text-gray-300"
                      : "text-gray-700 hover:bg-blue-50"
                }`}
              >
                {day ? day.toLocaleString("fa-IR") : ""}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-sm text-gray-600">
        تاریخ انتخاب‌شده:{" "}
        <strong>
          {selectedJalali
            ? `${selectedJalali.jd.toLocaleString("fa-IR")} ${
                MONTHS[selectedJalali.jm - 1]
              } ${selectedJalali.jy.toLocaleString("fa-IR")}`
            : "هنوز انتخاب نشده"}
        </strong>
      </p>
    </div>
  );
}
