"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "../../../../lib/supabase/server";

const TICKETS_PATH = "/dashboard/project-representative/tickets";

async function getRepresentativeContext() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "نشست کاربری معتبر نیست." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    profile.role !== "project_representative" ||
    !profile.is_active
  ) {
    return { error: "دسترسی نماینده پروژه تأیید نشد." };
  }

  const { data: assignments, error: assignmentsError } = await supabase
    .from("project_representatives")
    .select("project_id")
    .eq("linked_profile_id", user.id)
    .eq("is_active", true);

  if (assignmentsError) {
    return { error: "دریافت پروژه‌های نماینده ناموفق بود." };
  }

  const projectIds = [
    ...new Set((assignments || []).map((item) => item.project_id)),
  ];

  return { supabase, user, projectIds };
}

export async function getRepresentativeTicketsAction() {
  const context = await getRepresentativeContext();

  if (context.error) {
    return { success: false, error: context.error, tickets: [], messages: [] };
  }

  const { supabase, projectIds } = context;

  if (projectIds.length === 0) {
    return { success: true, tickets: [], messages: [] };
  }

  const { data: tickets, error: ticketsError } = await supabase
    .from("project_tickets")
    .select(
      "id, project_id, title, description, priority, status, created_at, updated_at, ai_department, ai_request_type, ai_sentiment, ai_escalation_required, ai_summary, projects(project_name)"
    )
    .in("project_id", projectIds)
    .order("created_at", { ascending: false })
    .limit(100);

  if (ticketsError) {
    return {
      success: false,
      error: "دریافت تیکت‌ها ناموفق بود.",
      tickets: [],
      messages: [],
    };
  }

  const ticketIds = (tickets || []).map((ticket) => ticket.id);

  if (ticketIds.length === 0) {
    return { success: true, tickets: tickets || [], messages: [] };
  }

  const { data: messages, error: messagesError } = await supabase
    .from("ticket_messages")
    .select("id, ticket_id, sender_id, message, created_at")
    .in("ticket_id", ticketIds)
    .order("created_at", { ascending: true });

  if (messagesError) {
    return {
      success: false,
      error: "دریافت پیام‌های تیکت ناموفق بود.",
      tickets: tickets || [],
      messages: [],
    };
  }

  return {
    success: true,
    tickets: tickets || [],
    messages: messages || [],
    currentUserId: context.user.id,
  };
}

export async function createRepresentativeTicketAction(input) {
  const title = String(input?.title || "").trim();
  const description = String(input?.description || "").trim();
  const projectId = String(input?.projectId || "").trim();

  if (!projectId || title.length < 3 || title.length > 160) {
    return { success: false, error: "عنوان یا پروژه انتخاب‌شده معتبر نیست." };
  }

  if (description.length < 5 || description.length > 10000) {
    return { success: false, error: "شرح تیکت باید بین ۵ تا ۱۰۰۰۰ نویسه باشد." };
  }

  const context = await getRepresentativeContext();

  if (context.error) {
    return { success: false, error: context.error };
  }

  if (!context.projectIds.includes(projectId)) {
    return { success: false, error: "شما به این پروژه دسترسی ندارید." };
  }

  const { data, error } = await context.supabase
    .from("project_tickets")
    .insert({
      project_id: projectId,
      created_by: context.user.id,
      title,
      description,
      priority: "normal",
      status: "open",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { success: false, error: "ثبت تیکت انجام نشد. دوباره تلاش کنید." };
  }

  revalidatePath(TICKETS_PATH);

  return { success: true, ticketId: data.id };
}

export async function addRepresentativeTicketMessageAction(input) {
  const ticketId = String(input?.ticketId || "").trim();
  const message = String(input?.message || "").trim();

  if (!ticketId || message.length < 1 || message.length > 5000) {
    return { success: false, error: "متن پیام معتبر نیست." };
  }

  const context = await getRepresentativeContext();

  if (context.error) {
    return { success: false, error: context.error };
  }

  const { data: ticket, error: ticketError } = await context.supabase
    .from("project_tickets")
    .select("id, project_id, status")
    .eq("id", ticketId)
    .single();

  if (
    ticketError ||
    !ticket ||
    !context.projectIds.includes(ticket.project_id)
  ) {
    return { success: false, error: "تیکت موردنظر در دسترس نیست." };
  }

  if (ticket.status === "closed") {
    return { success: false, error: "این تیکت بسته شده و امکان ارسال پیام ندارد." };
  }

  const { error } = await context.supabase.from("ticket_messages").insert({
    ticket_id: ticketId,
    sender_id: context.user.id,
    message,
  });

  if (error) {
    return { success: false, error: "ارسال پیام انجام نشد. دوباره تلاش کنید." };
  }

  revalidatePath(TICKETS_PATH);

  return { success: true };
}
