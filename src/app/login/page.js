"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
  Fingerprint,
  Building2,
  ClipboardList,
  Users,
  History,
} from "lucide-react";
import { createClient } from "../../lib/supabase/client";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();

      const loginIdentifier = email.trim();
      const loginEmail = loginIdentifier.includes("@")
        ? loginIdentifier
        : `${loginIdentifier}@erfan.local`;

      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

      if (error) {
        setError("ایمیل یا رمز عبور صحیح نیست.");
        setLoading(false);
        return;
      }

      router.replace("/dashboard");
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
      setLoading(false);
    }
  }

  return (
    <main
      dir="rtl"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101827] px-4 py-8 text-slate-100"
    >
      {/* Background decoration */}
      <div className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-cyan-400/[0.07] blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-48 -left-40 h-[520px] w-[520px] rounded-full bg-blue-500/[0.07] blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.5)_1px,transparent_1px)] [background-size:42px_42px]" />

      <section className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[30px] border border-white/[0.09] bg-[#172438]/90 shadow-[0_30px_100px_rgba(0,0,0,0.4)] backdrop-blur-xl md:grid-cols-[1fr_0.95fr]">

        {/* Brand panel */}
        <div className="relative flex min-h-[300px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#173b55] via-[#173047] to-[#1B293C] p-7 sm:p-10 md:min-h-[610px] md:p-12">
          <div className="pointer-events-none absolute -left-24 -top-20 h-80 w-80 rounded-full border border-cyan-200/[0.08]" />
          <div className="pointer-events-none absolute -left-12 -top-8 h-56 w-56 rounded-full border border-cyan-200/[0.08]" />
          <div className="pointer-events-none absolute -bottom-36 -right-28 h-96 w-96 rounded-full border border-cyan-200/[0.07]" />

          <div className="relative z-10 flex items-center gap-4">
            <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-cyan-300/25 bg-[#101b2b] p-2 shadow-lg shadow-cyan-400/10">
              <img
                src="/logo-sotnex.png"
                alt="لوگوی مؤسسه خدمات حفاظتی عرفان"
                className="h-full w-full object-contain"
              />
            </div>

            <div>
              <span className="text-[10px] font-semibold tracking-[0.25em] text-cyan-200/70">
                ERFAN INSTITUTE
              </span>
              <h1 className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
                مؤسسه خدمات حفاظتی عرفان
              </h1>
            </div>
          </div>

          <div className="relative z-10 my-10 md:my-0">
            <div className="mb-5 flex items-center gap-2 text-cyan-300">
              <span className="h-px w-8 bg-cyan-300/60" />
              <span className="text-xs font-semibold tracking-wider">
                MANAGEMENT SYSTEM
              </span>
            </div>

            <h2 className="max-w-md text-3xl leading-[1.7] font-black text-white sm:text-4xl">
              مدیریت هوشمند،
              <span className="block text-cyan-300">
                نظارت یکپارچه
              </span>
            </h2>

            <p className="mt-5 max-w-sm text-sm leading-8 text-slate-300/80">
              سامانه یکپارچه مدیریت و نظارت بر خدمات حفاظتی و نگهبانی با
              دسترسی متمرکز به اطلاعات و امکانات سازمانی.
            </p>

            {/* Main system capabilities */}
            <div className="mt-7 flex flex-wrap gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06] px-3 py-2.5 text-[11px] text-emerald-300">
                <ClipboardList size={16} />
                <span>گزارش‌های بازرسی</span>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-violet-400/15 bg-violet-400/[0.06] px-3 py-2.5 text-[11px] text-violet-300">
                <Users size={16} />
                <span>مدیریت پرسنل</span>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] px-3 py-2.5 text-[11px] text-amber-300">
                <History size={16} />
                <span>سوابق فعالیت</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 border-t border-white/10 pt-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.07] text-cyan-300">
              <Building2 size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-200">
                سامانه مدیریت سازمانی عرفان
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                بستری امن برای مدیریت و راهبری عملیات
              </p>
            </div>
          </div>
        </div>

        {/* Login panel */}
        <div className="flex flex-col justify-center bg-[#172438] px-6 py-10 sm:px-10 md:px-12">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300">
                <Fingerprint size={25} />
              </div>

              <span className="text-[10px] font-bold tracking-[0.22em] text-cyan-300">
                SECURE ACCESS
              </span>

              <h2 className="mt-3 text-2xl font-extrabold text-white">
                خوش آمدید
              </h2>

              <p className="mt-3 text-sm leading-7 text-slate-400">
                برای ورود به سامانه، اطلاعات حساب کاربری خود را وارد کنید.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-xs font-semibold text-slate-300"
                >
                  نام کاربری یا ایمیل سازمانی
                </label>

                <div
                  dir="ltr"
                  className="flex h-14 items-center gap-3 rounded-xl border border-white/10 bg-[#101b2b] px-4 transition focus-within:border-cyan-400/60 focus-within:ring-2 focus-within:ring-cyan-400/10"
                >
                  <Mail size={19} className="shrink-0 text-slate-500" />

                  <input
                    id="email"
                    type="text"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="sup.project-slug یا ایمیل سازمانی"
                    autoComplete="username"
                    required
                    dir="ltr"
                    className="h-full min-w-0 flex-1 bg-transparent text-left text-sm text-white outline-none placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-xs font-semibold text-slate-300"
                >
                  رمز عبور
                </label>

                <div
                  dir="ltr"
                  className="flex h-14 items-center gap-3 rounded-xl border border-white/10 bg-[#101b2b] px-4 transition focus-within:border-cyan-400/60 focus-within:ring-2 focus-within:ring-cyan-400/10"
                >
                  <LockKeyhole size={19} className="shrink-0 text-slate-500" />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="رمز عبور خود را وارد کنید"
                    autoComplete="current-password"
                    required
                    dir="rtl"
                    className="h-full min-w-0 flex-1 bg-transparent text-right text-sm text-white outline-none placeholder:text-slate-600"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                    }
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/5 hover:text-cyan-300"
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-400/20 bg-red-400/[0.08] px-4 py-3 text-xs leading-6 text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group flex h-14 w-full items-center justify-between rounded-xl bg-gradient-to-l from-cyan-400 to-cyan-300 px-5 font-bold text-[#102033] shadow-lg shadow-cyan-500/10 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
              >
                <span className="text-sm">
                  {loading ? "در حال بررسی اطلاعات..." : "ورود به سامانه"}
                </span>

                {!loading && (
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#102033]/10 transition group-hover:-translate-x-1">
                    <ArrowLeft size={20} />
                  </span>
                )}
              </button>
            </form>
          </div>

          <footer className="mt-10 text-center text-[10px] text-slate-600">
            ERFAN MANAGEMENT SYSTEM
            <span className="mx-2 text-slate-700">•</span>
            تمامی حقوق محفوظ است
            <span className="mt-2 block text-[10px] font-medium tracking-[0.16em] text-slate-500">
              Powered by siavash sotoudehnia
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}
