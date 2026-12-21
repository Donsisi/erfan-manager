"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addRepresentativeTicketMessageAction,
  createRepresentativeTicketAction,
  getRepresentativeTicketsAction,
} from "./actions";

const STATUS_LABELS = {
  open: "باز",
  in_progress: "در حال بررسی",
  waiting: "در انتظار",
  closed: "بسته",
};

const PRIORITY_LABELS = {
  low: "کم",
  normal: "عادی",
  high: "زیاد",
  urgent: "فوری",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

export default function TicketsPanel({ projects }) {
  const [tickets, setTickets] = useState([]);
  const [messages, setMessages] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [projectId, setProjectId] = useState(projects[0]?.id || "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");

  const selectedTicket = useMemo(
    () => tickets.find((ticket) => ticket.id === selectedId) || null,
    [tickets, selectedId]
  );

  const selectedMessages = useMemo(
    () => messages.filter((item) => item.ticket_id === selectedId),
    [messages, selectedId]
  );

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getRepresentativeTicketsAction();

      if (!result.success) {
        setError(result.error || "دریافت تیکت‌ها ناموفق بود.");
        return;
      }

      setTickets(result.tickets || []);
      setMessages(result.messages || []);
      setCurrentUserId(result.currentUserId || null);

      if (
        selectedId &&
        !(result.tickets || []).some((ticket) => ticket.id === selectedId)
      ) {
        setSelectedId(null);
      }
    } catch {
      setError("ارتباط با سامانه برقرار نشد.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) return loadTickets();
    });

    return () => {
      cancelled = true;
    };
  }, [loadTickets]);

  async function handleCreateTicket(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!projectId) {
      setError("ابتدا پروژه را انتخاب کنید.");
      return;
    }

    setSubmitting(true);

    try {
      const result = await createRepresentativeTicketAction({
        projectId,
        title,
        description,
      });

      if (!result.success) {
        setError(result.error || "ثبت تیکت ناموفق بود.");
        return;
      }

      setTitle("");
      setDescription("");
      setNotice("تیکت با موفقیت ثبت شد.");
      await loadTickets();
      setSelectedId(result.ticketId);
    } catch {
      setError("ثبت تیکت با خطا مواجه شد.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendMessage(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!selectedId || !message.trim()) return;

    setSubmitting(true);

    try {
      const result = await addRepresentativeTicketMessageAction({
        ticketId: selectedId,
        message,
      });

      if (!result.success) {
        setError(result.error || "ارسال پیام ناموفق بود.");
        return;
      }

      setMessage("");
      setNotice("پیام ارسال شد.");
      await loadTickets();
    } catch {
      setError("ارسال پیام با خطا مواجه شد.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm leading-7 text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
          {notice}
        </div>
      )}

      <section className="rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
        <h2 className="text-lg font-bold text-cyan-300">ثبت تیکت جدید</h2>

        {projects.length === 0 ? (
          <p className="mt-4 text-sm leading-7 text-slate-400">
            برای حساب شما پروژه فعالی ثبت نشده است.
          </p>
        ) : (
          <form onSubmit={handleCreateTicket} className="mt-4 space-y-4">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                پروژه
              </label>
              <select
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                required
                className="w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-white outline-none focus:border-cyan-400"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.project_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                عنوان تیکت
              </label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={3}
                maxLength={160}
                required
                placeholder="موضوع درخواست یا مشکل"
                className="w-full rounded-xl border border-white/10 bg-[#101827] p-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                شرح درخواست
              </label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                minLength={5}
                maxLength={10000}
                required
                rows={5}
                placeholder="شرح کامل درخواست، مشکل یا گزارش خود را بنویسید..."
                className="w-full resize-y rounded-xl border border-white/10 bg-[#101827] p-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-cyan-600 p-3 font-bold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "در حال ثبت..." : "ثبت تیکت"}
            </button>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">تیکت‌های من</h2>
          <button
            type="button"
            onClick={loadTickets}
            disabled={loading}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-cyan-300 disabled:opacity-50"
          >
            بروزرسانی
          </button>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-slate-400">در حال دریافت تیکت‌ها...</p>
        ) : tickets.length === 0 ? (
          <p className="mt-4 rounded-xl bg-[#101827] p-4 text-sm leading-7 text-slate-400">
            هنوز تیکتی برای پروژه‌های شما ثبت نشده است.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {tickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => {
                  setSelectedId(ticket.id);
                  setMessage("");
                  setError("");
                  setNotice("");
                }}
                className={`w-full rounded-xl border p-4 text-right transition ${
                  selectedId === ticket.id
                    ? "border-cyan-400 bg-cyan-400/10"
                    : "border-white/10 bg-[#101827] hover:border-white/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">{ticket.title}</span>
                  <span className="text-xs text-cyan-300">
                    {STATUS_LABELS[ticket.status] || ticket.status}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {ticket.projects?.project_name || "پروژه"}
                </p>

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>
                    اولویت: {PRIORITY_LABELS[ticket.priority] || ticket.priority}
                  </span>
                  <span>{formatDate(ticket.created_at)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {selectedTicket && (
        <section className="rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
          <div className="border-b border-white/10 pb-4">
            <h2 className="text-lg font-bold text-cyan-300">
              {selectedTicket.title}
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              {selectedTicket.projects?.project_name || "پروژه"} ·{" "}
              {STATUS_LABELS[selectedTicket.status] || selectedTicket.status}
            </p>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-8 text-slate-300">
              {selectedTicket.description}
            </p>
          </div>

          <div className="mt-5">
            <h3 className="font-bold text-white">گفت‌وگو و پیگیری</h3>

            {selectedMessages.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                هنوز پیامی برای این تیکت ثبت نشده است.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {selectedMessages.map((item) => {
                  const isMine = item.sender_id === currentUserId;

                  return (
                    <div
                      key={item.id}
                      className={`max-w-[90%] rounded-xl p-3 ${
                        isMine
                          ? "mr-auto bg-cyan-400/10 text-cyan-100"
                          : "ml-auto bg-[#101827] text-slate-200"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-sm leading-7">
                        {item.message}
                      </p>
                      <p className="mt-2 text-left text-[10px] text-slate-500">
                        {isMine ? "شما" : "کارشناس"} · {formatDate(item.created_at)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectedTicket.status !== "closed" ? (
            <form onSubmit={handleSendMessage} className="mt-5 space-y-3">
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={3}
                maxLength={5000}
                required
                placeholder="پیام پیگیری خود را بنویسید..."
                className="w-full resize-y rounded-xl border border-white/10 bg-[#101827] p-3 text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={submitting || !message.trim()}
                className="w-full rounded-xl bg-cyan-600 p-3 font-bold text-white hover:bg-cyan-700 disabled:opacity-50"
              >
                {submitting ? "در حال ارسال..." : "ارسال پیام"}
              </button>
            </form>
          ) : (
            <p className="mt-5 rounded-xl bg-[#101827] p-3 text-sm text-slate-400">
              این تیکت بسته شده است و امکان ارسال پیام جدید وجود ندارد.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
