
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "../../lib/supabase/server";

const ALLOWED_STATUS = ["open", "in_progress", "waiting", "closed"];
const ALLOWED_PRIORITY = ["low", "normal", "high", "urgent"];

async function requireManagementAccess() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("لطفاً دوباره وارد سامانه شوید.");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    error ||
    !profile ||
    !["ceo", "admin"].includes(profile.role) ||
    profile.is_active !== true
  ) {
    throw new Error("دسترسی مجاز نیست.");
  }

  return {
    supabase,
    role: profile.role,
  };
}

export async function getCEOTicketsAction() {
  const { supabase } = await requireManagementAccess();

  const { data: tickets, error } = await supabase
    .from("project_tickets")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return {
      success: false,
      message: "دریافت تیکت‌ها ناموفق بود.",
    };
  }

  const rows = tickets || [];

  if (rows.length === 0) {
    return { success: true, tickets: [] };
  }

  const projectIds = [...new Set(rows.map((item) => item.project_id))];

  const profileIds = [
    ...new Set(
      rows
        .flatMap((item) => [item.created_by, item.assigned_to])
        .filter(Boolean)
    ),
  ];

  const ticketIds = rows.map((item) => item.id);

  const [projectsResult, profilesResult, messagesResult] =
    await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .in("id", projectIds),

      supabase
        .from("profiles")
        .select("id, full_name, role")
        .in("id", profileIds),

      supabase
        .from("ticket_messages")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: true }),
    ]);

  if (
    projectsResult.error ||
    profilesResult.error ||
    messagesResult.error
  ) {
    return {
      success: false,
      message: "دریافت جزئیات تیکت‌ها ناموفق بود.",
    };
  }

  const projects = new Map(
    (projectsResult.data || []).map((item) => [item.id, item])
  );

  const profiles = new Map(
    (profilesResult.data || []).map((item) => [item.id, item])
  );

  const messages = messagesResult.data || [];

  const enrichedTickets = rows.map((ticket) => ({
    ...ticket,
    project: projects.get(ticket.project_id) || null,
    creator: profiles.get(ticket.created_by) || null,
    assignee: ticket.assigned_to
      ? profiles.get(ticket.assigned_to) || null
      : null,
    messages: messages
      .filter((message) => message.ticket_id === ticket.id)
      .map((message) => ({
        ...message,
        sender: profiles.get(message.sender_id) || null,
      })),
  }));

  return {
    success: true,
    tickets: enrichedTickets,
  };
}

export async function updateCEOTicketAction(input) {
  const { supabase, role } = await requireManagementAccess();

  const ticketId = String(input?.ticketId || "").trim();
  const status = String(input?.status || "").trim();
  const priority = String(input?.priority || "").trim();

  if (!ticketId) {
    return {
      success: false,
      message: "شناسه تیکت معتبر نیست.",
    };
  }

  if (!ALLOWED_STATUS.includes(status)) {
    return {
      success: false,
      message: "وضعیت انتخاب‌شده معتبر نیست.",
    };
  }

  if (!ALLOWED_PRIORITY.includes(priority)) {
    return {
      success: false,
      message: "اولویت انتخاب‌شده معتبر نیست.",
    };
  }

  let updateError = null;

  if (role === "admin") {
    const { error } = await supabase.rpc(
      "admin_update_project_ticket",
      {
        p_ticket_id: ticketId,
        p_status: status,
        p_priority: priority,
      }
    );

    updateError = error;
  } else {
    const { error } = await supabase
      .from("project_tickets")
      .update({
        status,
        priority,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticketId);

    updateError = error;
  }

  if (updateError) {
    return {
      success: false,
      message: "به‌روزرسانی تیکت انجام نشد.",
    };
  }

  revalidatePath("/tickets");

  return {
    success: true,
    message: "تغییرات تیکت ذخیره شد.",
  };
}

export async function addCEOTicketMessageAction(input) {
  const { supabase } = await requireManagementAccess();

  const ticketId = String(input?.ticketId || "").trim();
  const message = String(input?.message || "").trim();

  if (!ticketId || !message) {
    return {
      success: false,
      message: "متن پیام نمی‌تواند خالی باشد.",
    };
  }

  const { data: ticket, error: ticketError } = await supabase
    .from("project_tickets")
    .select("id, status")
    .eq("id", ticketId)
    .single();

  if (ticketError || !ticket) {
    return {
      success: false,
      message: "تیکت موردنظر پیدا نشد.",
    };
  }

  if (ticket.status === "closed") {
    return {
      success: false,
      message: "تیکت بسته شده است.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("لطفاً دوباره وارد سامانه شوید.");
  }

  const { error } = await supabase.from("ticket_messages").insert({
    ticket_id: ticketId,
    sender_id: user.id,
    message,
  });

  if (error) {
    return {
      success: false,
      message: "ارسال پیام انجام نشد.",
    };
  }

  revalidatePath("/tickets");

  return {
    success: true,
    message: "پیام ثبت شد.",
  };
}
