
"use server";

import { createClient } from "../../lib/supabase/server";
import { sendPushToUser } from "../../lib/push";
<<<<<<< HEAD
=======
import { logActivity } from "../../lib/activity-log";
>>>>>>> 1ea32a1 (Add secure CEO personnel account management)
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const priorities = ["low", "normal", "high", "urgent"];

export async function createCommand(formData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "ceo" || !profile.is_active) {
    redirect("/commands?error=unauthorized");
  }

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const assignedTo = String(formData.get("assigned_to") || "").trim();
  const priority = String(formData.get("priority") || "normal");
  const dueValue = String(formData.get("due_at") || "").trim();

  if (!title || !description || !assignedTo || !priorities.includes(priority)) {
    redirect("/commands?error=invalid");
  }

  const { data: assignee, error: assigneeError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", assignedTo)
    .eq("is_active", true)
    .single();

  if (assigneeError || !assignee) {
    redirect("/commands?error=assignee");
  }

  const dueAt = dueValue ? new Date(dueValue) : null;

  if (dueValue && Number.isNaN(dueAt.getTime())) {
    redirect("/commands?error=date");
  }

  const { data: command, error } = await supabase
    .from("commands")
    .insert({
      title,
      description,
      created_by: user.id,
      assigned_to: assignee.id,
      priority,
      due_at: dueAt ? dueAt.toISOString() : null,
    })
    .select("id")
    .single();

  if (error) {
    console.error("CREATE COMMAND ERROR:", error);
    redirect("/commands?error=database");
  }

<<<<<<< HEAD
=======
  await logActivity(supabase, {
    userId: user.id,
    action: "command_create",
    description: `دستور «${title}» توسط ${profile.full_name} ثبت شد.`,
    entityType: "command",
    entityId: command.id,
  });

>>>>>>> 1ea32a1 (Add secure CEO personnel account management)
  try {
    await sendPushToUser(assignee.id, {
      title: "دستور جدید",
      body: `یک دستور جدید به شما ارجاع شد: ${title}`,
      url: "/commands",
    });
  } catch (pushError) {
    console.error("COMMAND PUSH NOTIFICATION ERROR:", pushError);
  }

  revalidatePath("/commands");
  redirect("/commands?success=1");
}
