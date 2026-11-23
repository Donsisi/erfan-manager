"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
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

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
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
    <main className="auth-page" dir="rtl">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />

      <div className="auth-container">
        <header className="auth-header">
          <div className="auth-symbol">
            <ShieldCheck size={34} />
          </div>

          <div className="auth-brand">
            <span>ERFAN</span>
            <strong>MANAGER</strong>
          </div>
        </header>

        <section className="auth-card">
          <div className="auth-card-heading">
            <span className="auth-overline">SECURE PORTAL</span>
            <h1>خوش آمدید</h1>
            <p>برای ورود به سامانه، اطلاعات حساب خود را وارد کنید.</p>
          </div>

          <form className="auth-form" onSubmit={handleLogin}>
            <label htmlFor="email">ایمیل</label>

            <div className="auth-input-wrap">
              <Mail size={19} />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ایمیل خود را وارد کنید"
                autoComplete="username"
                required
                dir="ltr"
              />
            </div>

            <label htmlFor="password">رمز عبور</label>

            <div className="auth-input-wrap">
              <LockKeyhole size={19} />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="رمز عبور خود را وارد کنید"
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="auth-eye"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="نمایش یا مخفی کردن رمز عبور"
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {error && (
              <p role="alert" style={{ color: "#ef4444", fontSize: "13px" }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              <span>{loading ? "در حال بررسی..." : "ورود به سامانه"}</span>
              {!loading && <ArrowLeft size={19} />}
            </button>
          </form>

          <div className="auth-security">
            <ShieldCheck size={15} />
            <span>محیط امن دسترسی کاربران</span>
          </div>
        </section>

        <footer className="auth-footer">
          <span>POWERED BY</span>
          <img src="/logo-sotnex.png" alt="SOTNEX" />
          <small>SOFTWARE DEVELOPMENT</small>
        </footer>
      </div>
    </main>
  );
}
