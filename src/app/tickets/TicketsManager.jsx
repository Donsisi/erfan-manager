"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getCEOTicketsAction,
  updateCEOTicketAction,
  addCEOTicketMessageAction,
} from "./actions";

const statusLabels = {
  open: "باز",
  in_progress: "در حال رسیدگی",
  waiting: "در انتظار",
  closed: "بسته‌شده",
};

const priorityLabels = {
  low: "کم",
  normal: "عادی",
  high: "زیاد",
  urgent: "فوری",
};

const departmentLabels = {
  hr_operations: "منابع انسانی و عملیات",
  technical_equipment: "فنی و تجهیزات",
  finance_billing: "مالی و حسابداری",
  legal_contracts: "حقوقی و قراردادها",
  quality_control: "کنترل کیفیت",
  executive_office: "دفتر مدیرعامل",
};

const typeLabels = {
  incident_report: "گزارش حادثه",
  service_request: "درخواست خدمات",
  complaint: "شکایت",
  inquiry: "استعلام",
  suggestion: "پیشنهاد",
};

const sentimentLabels = {
  positive: "مثبت",
  neutral: "خنثی",
  negative: "منفی",
  severely_negative: "بسیار منفی",
};

export default function TicketsManager() {
  const [tickets, setTickets] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    const result = await getCEOTicketsAction();

    if (result.success) {
      setTickets(result.tickets || []);
      setSelectedId((current) => {
        if (current && result.tickets.some((ticket) => ticket.id === current)) {
          return current;
        }
        return result.tickets[0]?.id || null;
      });
      setMessage("");
    } else {
      setMessage(result.message || "خطا در دریافت تیکت‌ها");
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) return loadTickets();
    });

    return () => {
      cancelled = true;
    };
  }, [loadTickets]);

  const selectedTicket = tickets.find((ticket) => ticket.id === selectedId);

  const visibleTickets = tickets.filter(
    (ticket) => filter === "all" || ticket.status === filter
  );

  async function saveChanges() {
    if (!selectedTicket) return;

    setBusy(true);
    setMessage("");

    const result = await updateCEOTicketAction({
      ticketId: selectedTicket.id,
      status: selectedTicket.status,
      priority: selectedTicket.priority,
    });

    setMessage(result.message || "");
    if (result.success) await loadTickets();
    setBusy(false);
  }

  async function sendReply(event) {
    event.preventDefault();
    if (!selectedTicket || !reply.trim()) return;

    setBusy(true);
    const result = await addCEOTicketMessageAction({
      ticketId: selectedTicket.id,
      message: reply,
    });

    setMessage(result.message || "");
    if (result.success) {
      setReply("");
      await loadTickets();
    }
    setBusy(false);
  }

  function changeSelected(field, value) {
    setTickets((current) =>
      current.map((ticket) =>
        ticket.id === selectedId ? { ...ticket, [field]: value } : ticket
      )
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#101827] p-4 text-slate-200 sm:p-7">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white">مرکز مدیریت تیکت‌ها</h1>
            <p className="mt-2 text-sm text-slate-400">
              بررسی درخواست‌ها و ارتباط با نمایندگان پروژه‌ها
            </p>
          </div>
          <button
            onClick={loadTickets}
            disabled={loading}
            className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2.5 text-sm font-bold text-cyan-300 disabled:opacity-50"
          >
            {loading ? "در حال دریافت..." : "به‌روزرسانی"}
          </button>
        </header>

        {message && (
          <div className="mb-5 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200">
            {message}
          </div>
        )}

        <div className="mb-5 flex flex-wrap gap-2">
          {[
            ["all", "همه تیکت‌ها"],
            ["open", "باز"],
            ["in_progress", "در حال رسیدگی"],
            ["waiting", "در انتظار"],
            ["closed", "بسته‌شده"],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                filter === value
                  ? "bg-cyan-500 text-white"
                  : "border border-white/10 bg-[#1B293C] text-slate-400"
              }`}
            >
              {label}
              {value === "all"
                ? ` (${tickets.length})`
                : ` (${tickets.filter((ticket) => ticket.status === value).length})`}
            </button>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-[350px_minmax(0,1fr)]">
          <section className="space-y-3">
            <h2 className="mb-3 text-sm font-black text-white">فهرست درخواست‌ها</h2>

            {loading && tickets.length === 0 ? (
              <p className="rounded-xl bg-[#1B293C] p-5 text-sm text-slate-400">
                در حال دریافت تیکت‌ها...
              </p>
            ) : visibleTickets.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-[#1B293C] p-5 text-sm text-slate-400">
                تیکتی در این بخش وجود ندارد.
              </p>
            ) : (
              visibleTickets.map((ticket) => (
                <button
                  key={ticket.id}
                  onClick={() => setSelectedId(ticket.id)}
                  className={`w-full rounded-2xl border p-4 text-right transition ${
                    selectedId === ticket.id
                      ? "border-cyan-400/50 bg-cyan-400/10"
                      : "border-white/[0.08] bg-[#1B293C] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-white">
                      {ticket.title}
                    </span>
                    <span className="shrink-0 rounded-lg bg-white/5 px-2 py-1 text-[10px] text-cyan-300">
                      {statusLabels[ticket.status] || ticket.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    پروژه: {ticket.project?.project_name || ticket.project?.name || "نامشخص"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    ثبت‌کننده: {ticket.creator?.full_name || "نامشخص"}
                  </p>
                  <p className="mt-2 text-[10px] text-slate-500">
                    {new Date(ticket.created_at).toLocaleString("fa-IR")}
                  </p>
                </button>
              ))
            )}
          </section>

          <section className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#1B293C] p-4 sm:p-6">
            {!selectedTicket ? (
              <div className="py-16 text-center text-sm text-slate-500">
                برای مشاهده جزئیات، یک تیکت را انتخاب کنید.
              </div>
            ) : (
              <>
                <div className="border-b border-white/10 pb-5">
                  <h2 className="text-lg font-black text-white">
                    {selectedTicket.title}
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-8 text-slate-300">
                    {selectedTicket.description}
                  </p>
                  <div className="mt-4 grid gap-2 text-xs text-slate-400 sm:grid-cols-2">
                    <p>پروژه: {selectedTicket.project?.project_name || selectedTicket.project?.name || "نامشخص"}</p>
                    <p>نماینده: {selectedTicket.creator?.full_name || "نامشخص"}</p>
                    <p>واحد پیشنهادی: {departmentLabels[selectedTicket.ai_department] || "تحلیل نشده"}</p>
                    <p>نوع درخواست: {typeLabels[selectedTicket.ai_request_type] || "تحلیل نشده"}</p>
                    <p>احساسات: {sentimentLabels[selectedTicket.ai_sentiment] || "تحلیل نشده"}</p>
                    <p>اولویت فعلی: {priorityLabels[selectedTicket.priority] || selectedTicket.priority}</p>
                  </div>

                  {selectedTicket.ai_escalation_required && (
                    <p className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-xs font-bold text-red-300">
                      نیازمند ارجاع به دفتر مدیرعامل
                    </p>
                  )}

                  {selectedTicket.ai_summary && (
                    <div className="mt-4 rounded-xl bg-[#101827] p-4">
                      <p className="mb-2 text-xs font-bold text-cyan-300">خلاصه تحلیل</p>
                      <p className="text-sm leading-7 text-slate-300">
                        {selectedTicket.ai_summary}
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 border-b border-white/10 py-5 sm:grid-cols-2">
                  <label className="text-xs text-slate-400">
                    وضعیت رسیدگی
                    <select
                      value={selectedTicket.status}
                      onChange={(event) => changeSelected("status", event.target.value)}
                      className="mt-2 w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-sm text-white"
                    >
                      {Object.entries(statusLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs text-slate-400">
                    اولویت
                    <select
                      value={selectedTicket.priority}
                      onChange={(event) => changeSelected("priority", event.target.value)}
                      className="mt-2 w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-sm text-white"
                    >
                      {Object.entries(priorityLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>

                  <button
                    onClick={saveChanges}
                    disabled={busy}
                    className="rounded-xl bg-cyan-600 px-4 py-3 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-50 sm:col-span-2"
                  >
                    ذخیره تغییرات
                  </button>
                </div>

                <div className="py-5">
                  <h3 className="mb-4 text-sm font-black text-white">
                    مکاتبات تیکت ({selectedTicket.messages?.length || 0})
                  </h3>

                  <div className="space-y-3">
                    {(selectedTicket.messages || []).map((item) => (
                      <div key={item.id} className="rounded-xl bg-[#101827] p-4">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-xs font-bold text-cyan-300">
                            {item.sender?.full_name || "کاربر"}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(item.created_at).toLocaleString("fa-IR")}
                          </span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                          {item.message}
                        </p>
                      </div>
                    ))}
                    {(!selectedTicket.messages || selectedTicket.messages.length === 0) && (
                      <p className="text-xs text-slate-500">هنوز پیامی ثبت نشده است.</p>
                    )}
                  </div>

                  {selectedTicket.status !== "closed" && (
                    <form onSubmit={sendReply} className="mt-5 space-y-3">
                      <textarea
                        value={reply}
                        onChange={(event) => setReply(event.target.value)}
                        rows={4}
                        placeholder="پیام خود را برای نماینده بنویسید..."
                        className="w-full rounded-xl border border-white/10 bg-[#101827] p-4 text-sm text-white outline-none focus:border-cyan-400"
                      />
                      <button
                        type="submit"
                        disabled={busy || !reply.trim()}
                        className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        ارسال پیام
                      </button>
                    </form>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
