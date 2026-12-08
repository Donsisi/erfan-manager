"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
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
    <main className="login-page" dir="rtl">
      <div className="login-decoration login-decoration-one" />
      <div className="login-decoration login-decoration-two" />

      <section className="login-shell">
        <header className="login-hero">
          <div className="login-hero-content">
            <div className="login-institute-logo">
              <img
                src="/erfan-institute-logo.png"
                alt="لوگوی مؤسسه عرفان"
              />
            </div>

            <div className="login-heading">
              <span className="login-eyebrow">ERFAN INSTITUTE</span>
              <h1>سامانه مدیریت عرفان</h1>
              <p>مدیریت یکپارچه خدمات حفاظتی و نگهبانی</p>
            </div>
          </div>

          <div className="login-wave login-wave-one" />
          <div className="login-wave login-wave-two" />
          <div className="login-wave login-wave-three" />
        </header>

        <div className="login-content">
          <section className="login-card">
            <div className="login-card-heading">
              <div className="login-card-icon">
                <ShieldCheck size={25} />
              </div>

              <span className="login-card-label">SECURE ACCESS</span>
              <h2>خوش آمدید</h2>
              <p>
                برای ورود به سامانه، اطلاعات حساب کاربری خود را وارد کنید.
              </p>
            </div>

            <form className="login-form" onSubmit={handleLogin}>
              <label htmlFor="email">ایمیل یا نام کاربری</label>

              <div className="login-input">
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

              <div className="login-input">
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
                  className="login-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="نمایش یا مخفی کردن رمز عبور"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>

              {error && (
                <p className="login-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="login-submit"
                disabled={loading}
              >
                <span>
                  {loading ? "در حال بررسی..." : "ورود به سامانه"}
                </span>
                {!loading && <ArrowLeft size={20} />}
              </button>
            </form>

            <div className="login-security">
              <ShieldCheck size={16} />
              <span>دسترسی امن و حفاظت‌شده کاربران</span>
            </div>
          </section>

          <footer className="login-footer">
            <span>POWERED BY</span>
            <img src="/logo-sotnex.png" alt="SOTNEX" />
            <small>SOFTWARE DEVELOPMENT</small>
          </footer>
        </div>
      </section>
    </main>
  );
}