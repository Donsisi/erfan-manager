"use client";

import { useMemo, useState } from "react";
import {
  toJalaali,
  toGregorian,
  jalaaliMonthLength,
  isValidJalaaliDate,
} from "jalaali-js";
import { ChevronLeft, ChevronRight, CalendarDays, Clock } from "lucide-react";

const monthNames = [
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

const weekDays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

function toPersianDigits(value) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function getLocalDateTimeValue(jy, jm, jd, hour, minute) {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  const date = new Date(gy, gm - 1, gd, hour, minute, 0, 0);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString();
}

export default function DeadlineDatePicker() {
  const [initialDate] = useState(() => toJalaali(new Date()));
  const [today] = useState(initialDate);
  const [viewYear, setViewYear] = useState(initialDate.jy);
  const [viewMonth, setViewMonth] = useState(initialDate.jm);
  const [selectedDate, setSelectedDate] = useState(null);
  const [hour, setHour] = useState("23");
  const [minute, setMinute] = useState("59");

  const daysInMonth = useMemo(() => {
    if (!viewYear || !viewMonth) return 0;
    return jalaaliMonthLength(viewYear, viewMonth);
  }, [viewYear, viewMonth]);

  const firstDayOffset = useMemo(() => {
    if (!viewYear || !viewMonth) return 0;

    const { gy, gm, gd } = toGregorian(viewYear, viewMonth, 1);
    return (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
  }, [viewYear, viewMonth]);

  const hiddenValue = selectedDate
    ? getLocalDateTimeValue(
        selectedDate.jy,
        selectedDate.jm,
        selectedDate.jd,
        Number(hour),
        Number(minute)
      )
    : "";

  function changeMonth(direction) {
    if (!viewYear || !viewMonth) return;

    let nextMonth = viewMonth + direction;
    let nextYear = viewYear;

    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    } else if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    }

    setViewYear(nextYear);
    setViewMonth(nextMonth);
  }

  function selectDay(day) {
    if (!isValidJalaaliDate(viewYear, viewMonth, day)) return;

    setSelectedDate({
      jy: viewYear,
      jm: viewMonth,
      jd: day,
    });
  }

  function clearSelection() {
    setSelectedDate(null);
  }

  const calendarCells = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <div className="w-full sm:max-w-md">
      <input type="hidden" name="due_at" value={hiddenValue} />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between bg-slate-50 px-4 py-3">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            disabled={!viewYear}
            aria-label="ماه قبل"
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-200 disabled:opacity-40"
          >
            <ChevronRight size={20} />
          </button>

          <div className="text-center font-black text-slate-800">
            {viewYear && viewMonth
              ? `${monthNames[viewMonth - 1]} ${toPersianDigits(viewYear)}`
              : "در حال بارگذاری تقویم..."}
          </div>

          <button
            type="button"
            onClick={() => changeMonth(1)}
            disabled={!viewYear}
            aria-label="ماه بعد"
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-200 disabled:opacity-40"
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
          {weekDays.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-[11px] font-bold text-slate-500 sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 p-2 sm:gap-2 sm:p-3">
          {calendarCells.map((day, index) => {
            if (day === null) {
              return <div key={`empty-${index}`} className="aspect-square" />;
            }

            const isSelected =
              selectedDate?.jy === viewYear &&
              selectedDate?.jm === viewMonth &&
              selectedDate?.jd === day;

            const isToday =
              today?.jy === viewYear &&
              today?.jm === viewMonth &&
              today?.jd === day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => selectDay(day)}
                aria-pressed={isSelected}
                className={`flex aspect-square items-center justify-center rounded-xl text-sm font-bold transition ${
                  isSelected
                    ? "bg-blue-700 text-white shadow-sm"
                    : isToday
                      ? "border border-blue-300 bg-blue-50 text-blue-700"
                      : "text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                {toPersianDigits(day)}
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-100 p-3">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
            <Clock size={17} />
            ساعت انجام دستور
          </div>

          <div className="flex items-center gap-3">
            <div className="flex flex-1 items-center gap-2">
              <select
                aria-label="ساعت"
                value={hour}
                onChange={(event) => setHour(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-center font-bold outline-none focus:border-blue-500"
              >
                {Array.from({ length: 24 }, (_, index) => (
                  <option key={index} value={pad(index)}>
                    {toPersianDigits(pad(index))}
                  </option>
                ))}
              </select>

              <span className="font-black text-slate-500">:</span>

              <select
                aria-label="دقیقه"
                value={minute}
                onChange={(event) => setMinute(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-center font-bold outline-none focus:border-blue-500"
              >
                {Array.from({ length: 60 }, (_, index) => (
                  <option key={index} value={pad(index)}>
                    {toPersianDigits(pad(index))}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {selectedDate ? (
          <div className="flex items-center gap-2 text-sm font-bold text-blue-700">
            <CalendarDays size={17} />
            {toPersianDigits(selectedDate.jd)}{" "}
            {monthNames[selectedDate.jm - 1]}{" "}
            {toPersianDigits(selectedDate.jy)}
            <span className="text-slate-400">—</span>
            {toPersianDigits(hour)}:{toPersianDigits(minute)}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            برای تعیین مهلت، یک روز از تقویم انتخاب کنید.
          </p>
        )}

        {selectedDate && (
          <button
            type="button"
            onClick={clearSelection}
            className="text-xs font-bold text-red-600 hover:text-red-700"
          >
            حذف مهلت
          </button>
        )}
      </div>
    </div>
  );
}
