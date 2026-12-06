import "server-only";

import * as webpush from "web-push";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

let configured = false;

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secret) {
    throw new Error("Supabase server credentials are not configured.");
  }

  return createSupabaseClient(url, secret, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function configureWebPush() {
  if (configured) return;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    throw new Error("VAPID environment variables are not configured.");
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

async function sendPushToUsers(userIds, notification) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))];

  if (uniqueIds.length === 0) return;

  configureWebPush();

  const supabase = getAdminClient();

  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", uniqueIds);

  if (error) {
    console.error("PUSH SUBSCRIPTION READ ERROR:", error);
    return;
  }

  const payload = JSON.stringify({
    title: notification.title || "Erfan Manager",
    body: notification.body || "اعلان جدیدی دارید.",
    url: notification.url || "/dashboard",
  });

  await Promise.all(
    (subscriptions || []).map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth,
            },
          },
          payload
        );
      } catch (error) {
        console.error("PUSH SEND ERROR:", error.statusCode || error.message);

        if (error.statusCode === 404 || error.statusCode === 410) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("id", subscription.id);
        }
      }
    })
  );
}

export async function sendPushToUser(userId, notification) {
  if (!userId) return;
  await sendPushToUsers([userId], notification);
}

export async function sendPushToRole(role, notification) {
  if (!role) return;

  const supabase = getAdminClient();

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", role)
    .eq("is_active", true);

  if (error) {
    console.error("PUSH ROLE USERS READ ERROR:", error);
    return;
  }

  await sendPushToUsers(
    (profiles || []).map((profile) => profile.id),
    notification
  );
}

export async function sendPushToProjectRepresentatives(
  projectId,
  notification
) {
  if (!projectId) return;

  const supabase = getAdminClient();

  const { data: representatives, error: representativeError } =
    await supabase
      .from("project_representatives")
      .select("linked_profile_id")
      .eq("project_id", projectId)
      .eq("is_active", true)
      .not("linked_profile_id", "is", null);

  if (representativeError) {
    console.error(
      "PUSH PROJECT REPRESENTATIVES READ ERROR:",
      representativeError
    );
    return;
  }

  const userIds = [
    ...new Set(
      (representatives || []).map((item) => item.linked_profile_id)
    ),
  ];

  if (userIds.length === 0) return;

  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .in("id", userIds)
    .eq("role", "project_representative")
    .eq("is_active", true);

  if (profileError) {
    console.error(
      "PUSH REPRESENTATIVE PROFILES READ ERROR:",
      profileError
    );
    return;
  }

  await sendPushToUsers(
    (profiles || []).map((profile) => profile.id),
    notification
  );
}