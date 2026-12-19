import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "../../lib/supabase/server";
import TicketsManager from "./TicketsManager";

export const instant = false;

export default async function TicketsPage() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) redirect("/login");

  if (!["ceo", "admin"].includes(profile.role)) {
    redirect(profile.role === "ceo" ? "/dashboard" : "/dashboard/admin");
  }

  return <TicketsManager />;
}
