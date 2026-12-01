export async function logActivity(
  supabase,
  {
    userId,
    action,
    description,
    entityType = null,
    entityId = null,
  }
) {
  try {
    if (!userId || !action || !description) return;

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || user.id !== userId) return;

    const { error } = await supabase.from("activity_logs").insert({
      user_id: user.id,
      action,
      description,
      entity_type: entityType,
      entity_id: entityId,
    });

    if (error) {
      console.error("ACTIVITY LOG ERROR:", error);
    }
  } catch (error) {
    console.error("ACTIVITY LOG ERROR:", error);
  }
}
