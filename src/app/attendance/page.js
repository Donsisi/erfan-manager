import { connection } from "next/server";
import { createClient } from "../../lib/supabase/server";
import { redirect } from "next/navigation";
import { checkInAction, checkOutAction } from "./actions";

export const instant = false;

const allowedRoles = [
  "administrator",
  "accountant",
  "clerk",
  "shift_manager",
  "inspector",
];

function formatDate(value) {
  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

export default async function AttendancePage({ searchParams }) {
  await connection();

  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    !profile.is_active ||
    !allowedRoles.includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  const { data: records } = await supabase
    .from("attendance_records")
    .select("id, check_in_at, check_out_at")
    .eq("employee_id", user.id)
    .order("check_in_at", { ascending: false })
    .limit(30);

  const attendance = records || [];
  const openRecord = attendance.find((r) => !r.check_out_at);

  const errorMessages = {
    database: "خطا در بررسی وضعیت حضور.",
    "already-in": "ورود شما قبلاً ثبت شده است.",
    checkin: "ثبت ورود انجام نشد.",
    "no-open-record": "ورودی برای ثبت خروج پیدا نشد.",
    checkout: "ثبت خروج انجام نشد.",
  };

  const successMessages = {
    checkin: "ورود شما با موفقیت ثبت شد.",
    checkout: "خروج شما با موفقیت ثبت شد.",
  };

  const errorMessage = errorMessages[params?.error];
  const successMessage = successMessages[params?.success];

  return (
    <main
      dir="rtl"
      style={{
        minHeight: "100vh",
        background: "#07111f",
        color: "#f8fafc",
        padding: "24px 16px",
        fontFamily: "Tahoma, Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 480, margin: "auto" }}>
        <header style={{ marginBottom: 25 }}>
          <div
            style={{
              color: "#38bdf8",
              fontSize: 12,
              letterSpacing: 2,
              marginBottom: 8,
            }}
          >
            ERFAN MANAGER
          </div>

          <h1 style={{ fontSize: 25, margin: "0 0 12px" }}>
            حضور و غیاب
          </h1>

          <p style={{ color: "#94a3b8", fontSize: 14 }}>
            {profile.full_name || "کارمند"}
          </p>
        </header>

        <section
          style={{
            background: "#111e30",
            border: "1px solid #26364c",
            borderRadius: 20,
            padding: 22,
            marginBottom: 20,
          }}
        >
          <div style={{ color: "#94a3b8", fontSize: 13 }}>
            وضعیت امروز
          </div>

          <h2 style={{ fontSize: 20, margin: "14px 0" }}>
            {openRecord ? "حضور شما ثبت شده است" : "هنوز ورود ثبت نشده"}
          </h2>

          {openRecord && (
            <p style={{ color: "#38bdf8", fontSize: 14 }}>
              ساعت ورود: {formatDate(openRecord.check_in_at)}
            </p>
          )}

          {!openRecord ? (
            <form action={checkInAction}>
              <button
                type="submit"
                style={{
                  width: "100%",
                  padding: 17,
                  border: "none",
                  borderRadius: 14,
                  background: "#16a34a",
                  color: "white",
                  fontSize: 17,
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                ثبت ورود
              </button>
            </form>
          ) : (
            <form action={checkOutAction}>
              <button
                type="submit"
                style={{
                  width: "100%",
                  padding: 17,
                  border: "none",
                  borderRadius: 14,
                  background: "#dc2626",
                  color: "white",
                  fontSize: 17,
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                ثبت خروج
              </button>
            </form>
          )}
        </section>

        {successMessage && (
          <div
            style={{
              background: "#14532d",
              padding: 14,
              borderRadius: 12,
              marginBottom: 16,
              color: "#bbf7d0",
            }}
          >
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div
            style={{
              background: "#7f1d1d",
              padding: 14,
              borderRadius: 12,
              marginBottom: 16,
              color: "#fecaca",
            }}
          >
            {errorMessage}
          </div>
        )}

        <section
          style={{
            background: "#111e30",
            border: "1px solid #26364c",
            borderRadius: 20,
            padding: 20,
          }}
        >
          <h3 style={{ marginTop: 0, marginBottom: 20 }}>
            سوابق حضور شما
          </h3>

          {attendance.length === 0 ? (
            <p style={{ color: "#94a3b8", fontSize: 14 }}>
              هنوز سابقه‌ای ثبت نشده است.
            </p>
          ) : (
            attendance.map((record) => (
              <div
                key={record.id}
                style={{
                  borderBottom: "1px solid #26364c",
                  padding: "15px 0",
                }}
              >
                <div style={{ fontSize: 14, marginBottom: 12 }}>
                  {formatDate(record.check_in_at)}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    fontSize: 13,
                    color: "#cbd5e1",
                  }}
                >
                  <span>
                    ورود:{" "}
                    {new Date(record.check_in_at).toLocaleTimeString(
                      "fa-IR",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Tehran",
                      }
                    )}
                  </span>

                  <span>
                    خروج:{" "}
                    {record.check_out_at
                      ? new Date(record.check_out_at).toLocaleTimeString(
                          "fa-IR",
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Tehran",
                          }
                        )
                      : "ثبت نشده"}
                  </span>
                </div>
              </div>
            ))
          )}
        </section>

        <footer
          style={{
            textAlign: "center",
            color: "#64748b",
            fontSize: 12,
            marginTop: 25,
          }}
        >
          ERFAN MANAGER · Attendance
        </footer>
      </div>
    </main>
  );
}
