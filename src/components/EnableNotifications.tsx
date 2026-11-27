
"use client";

import { useState } from "react";
import { createClient } from "../lib/supabase/client";
import { Bell, BellRing, Loader2 } from "lucide-react";

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export default function EnableNotifications() {
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");

  async function enableNotifications() {
    setLoading(true);
    setMessage("");

    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("مرورگر از اعلان وب پشتیبانی نمی‌کند.");
      }

      if (!("Notification" in window)) {
        throw new Error("قابلیت اعلان در دسترس نیست.");
      }

      if (Notification.permission !== "granted") {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          throw new Error("اجازه نمایش اعلان داده نشد.");
        }
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) throw new Error("کلید عمومی اعلان تنظیم نشده است.");

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("نشست کاربری معتبر نیست؛ دوباره وارد شوید.");
      }

      const data = subscription.toJSON();

      if (!data.endpoint || !data.keys?.p256dh || !data.keys?.auth) {
        throw new Error("اطلاعات اشتراک اعلان ناقص است.");
      }

      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint: data.endpoint,
          p256dh: data.keys.p256dh,
          auth: data.keys.auth,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" }
      );

      if (error) throw error;

      setEnabled(true);
      setMessage("اعلان‌های این دستگاه فعال شد.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "فعال‌سازی اعلان ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={enableNotifications}
        disabled={loading || enabled}
        className="flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2.5 text-xs font-bold text-cyan-300 disabled:opacity-60"
      >
        {loading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : enabled ? (
          <BellRing size={16} />
        ) : (
          <Bell size={16} />
        )}
        {loading
          ? "در حال فعال‌سازی..."
          : enabled
            ? "اعلان‌ها فعال است"
            : "فعال‌سازی اعلان‌ها"}
      </button>

      {message && (
        <p role="status" className="max-w-xs text-[11px] leading-6 text-slate-400">
          {message}
        </p>
      )}
    </div>
  );
}
