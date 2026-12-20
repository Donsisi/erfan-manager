import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

export const instant = false;

export const metadata = {
  title: "آرشیو ارزیابی نگهبان | عرفان منیجر",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PAGE_SIZE = 20;
const TREND_POINTS = 30;

const faNumber = (value, maxFraction = 0) =>
  Number(value).toLocaleString("fa-IR", {
    maximumFractionDigits: maxFraction,
  });

function formatDateTime(value) {
  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}

function Stars({ value }) {
  return (
    <span
      className="text-lg tracking-wider text-amber-400"
      aria-label={`${faNumber(value)} از ۵ ستاره`}
    >
      {"★".repeat(value)}
      <span className="text-slate-600">{"★".repeat(5 - value)}</span>
    </span>
  );
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#101827] p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-black text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Chip({ good, children }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs ${
        good
          ? "bg-emerald-500/10 text-emerald-300"
          : "bg-red-500/10 text-red-300"
      }`}
    >
      {children}
    </span>
  );
}

// نمودار روند امتیاز؛ قدیمی‌ترین نقطه سمت راست (جهت RTL).
function TrendChart({ points }) {
  const width = 320;
  const height = 140;
  const padX = 24;
  const padY = 16;

  const step =
    points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((point, index) => ({
    x: width - padX - index * step,
    y: padY + ((5 - point.star_rating) / 4) * (height - padY * 2),
    point,
  }));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={`روند امتیاز ${faNumber(points.length)} ارزیابی اخیر`}
    >
      {[1, 2, 3, 4, 5].map((level) => {
        const y = padY + ((5 - level) / 4) * (height - padY * 2);

        return (
          <g key={level}>
            <line
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="#334155"
              strokeWidth="0.5"
            />
            <text x={6} y={y + 3} fontSize="9" fill="#64748b">
              {faNumber(level)}
            </text>
          </g>
        );
      })}

      <polyline
        points={coords.map((c) => `${c.x},${c.y}`).join(" ")}
        fill="none"
        stroke="#22d3ee"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {coords.map((c, index) => (
        <circle key={index} cx={c.x} cy={c.y} r="3.5" fill="#22d3ee">
          <title>
            {`${faNumber(c.point.star_rating)} ستاره — ${formatDateTime(
              c.point.evaluated_at
            )}`}
          </title>
        </circle>
      ))}
    </svg>
  );
}

export default async function GuardEvaluationArchivePage({
  params,
  searchParams,
}) {
  await connection();

  const { id } = await params;
  const query = await searchParams;

  if (!UUID_RE.test(id)) notFound();

  const requestedPage = Number.parseInt(String(query?.page || "1"), 10);
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    !profile.is_active ||
    !["ceo", "admin"].includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  const { data: guard } = await supabase
    .from("guards")
    .select("id, full_name, family_name, personnel_code, is_active")
    .eq("id", id)
    .maybeSingle();

  if (!guard) notFound();

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const [summaryResult, historyResult, trendResult] = await Promise.all([
    supabase.rpc("get_guard_evaluation_summary", { p_guard_id: id }),
    supabase
      .from("guard_evaluations")
      .select(
        "id, project_id, inspector_id, appearance_ok, on_post, was_asleep, report_written, star_rating, notes, evaluated_at",
        { count: "exact" }
      )
      .eq("guard_id", id)
      .order("evaluated_at", { ascending: false })
      .range(from, to),
    supabase
      .from("guard_evaluations")
      .select("star_rating, evaluated_at")
      .eq("guard_id", id)
      .order("evaluated_at", { ascending: false })
      .limit(TREND_POINTS),
  ]);

  const loadFailed =
    summaryResult.error || historyResult.error || trendResult.error;

  if (loadFailed) {
    console.error("GUARD EVALUATION ARCHIVE ERROR:", {
      summary: summaryResult.error,
      history: historyResult.error,
      trend: trendResult.error,
    });
  }

  const summary = summaryResult.data?.[0] || null;
  const records = historyResult.data || [];
  const totalCount = historyResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const trend = [...(trendResult.data || [])].reverse();

  const projectIds = [...new Set(records.map((r) => r.project_id))];
  const inspectorIds = [...new Set(records.map((r) => r.inspector_id))];

  const [projectsResult, inspectorsResult] = await Promise.all([
    projectIds.length
      ? supabase
          .from("projects")
          .select("id, project_name")
          .in("id", projectIds)
      : Promise.resolve({ data: [] }),
    inspectorIds.length
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", inspectorIds)
      : Promise.resolve({ data: [] }),
  ]);

  const projectNames = new Map(
    (projectsResult.data || []).map((p) => [p.id, p.project_name])
  );
  const inspectorNames = new Map(
    (inspectorsResult.data || []).map((p) => [p.id, p.full_name])
  );

  const guardName =
    [guard.full_name, guard.family_name].filter(Boolean).join(" ") ||
    "نگهبان بدون نام";

  const total = summary?.total_evaluations ?? 0;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#101827] p-4 text-white sm:p-5"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="rounded-2xl border border-white/10 bg-[#1B293C] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400">
                آرشیو ارزیابی عملکرد
              </p>
              <h1 className="mt-1 text-xl font-black">{guardName}</h1>
              <p className="mt-1 text-xs text-slate-400">
                کد پرسنلی: {guard.personnel_code || "—"}
                {" · "}
                {guard.is_active ? "فعال" : "غیرفعال"}
              </p>
            </div>

            <Link
              href="/guards"
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
            >
              بانک نگهبانان
            </Link>
          </div>
        </header>

        {loadFailed && (
          <p className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm leading-7 text-red-300">
            بارگذاری بخشی از اطلاعات ارزیابی انجام نشد. صفحه را دوباره
            باز کنید.
          </p>
        )}

        {!loadFailed && total === 0 && (
          <p className="rounded-2xl border border-white/10 bg-[#1B293C] p-6 text-center text-sm leading-7 text-slate-400">
            برای این نگهبان هنوز ارزیابی‌ای ثبت نشده است.
          </p>
        )}

        {summary && total > 0 && (
          <section className="space-y-3 rounded-2xl border border-cyan-400/20 bg-[#1B293C] p-5">
            <h2 className="text-lg font-bold">خلاصه عملکرد</h2>

            <div className="grid grid-cols-2 gap-3">
              <StatCard
                label="تعداد ارزیابی‌ها"
                value={faNumber(summary.total_evaluations)}
                hint={`در ${faNumber(
                  summary.evaluated_projects_count
                )} پروژه`}
              />
              <StatCard
                label="میانگین امتیاز"
                value={`${faNumber(summary.average_rating, 2)} از ۵`}
                hint="مجموع امتیازها ÷ تعداد ارزیابی‌ها"
              />
              <StatCard
                label="آخرین امتیاز"
                value={`${faNumber(summary.last_rating)} ★`}
                hint={formatDateTime(summary.last_evaluated_at)}
              />
              <StatCard
                label="درصد گزارش‌نویسی"
                value={`${faNumber(summary.report_written_percent, 1)}٪`}
                hint={`${faNumber(summary.report_written_count)} از ${faNumber(
                  summary.total_evaluations
                )} ارزیابی`}
              />
              <StatCard
                label="حضور در پست"
                value={faNumber(summary.on_post_count)}
              />
              <StatCard
                label="غیبت از پست"
                value={faNumber(summary.not_on_post_count)}
              />
              <StatCard
                label="مشاهده خواب"
                value={faNumber(summary.asleep_count)}
              />
              <StatCard
                label="ظاهر نامناسب"
                value={faNumber(summary.inappropriate_appearance_count)}
              />
            </div>
          </section>
        )}

        {trend.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#1B293C] p-5">
            <h2 className="text-lg font-bold">روند امتیاز</h2>

            {trend.length < 2 ? (
              <p className="text-sm text-slate-400">
                برای نمایش نمودار حداقل دو ارزیابی لازم است.
              </p>
            ) : (
              <>
                <TrendChart points={trend} />
                <p className="text-xs text-slate-500">
                  {faNumber(trend.length)} ارزیابی اخیر؛ قدیمی‌ترین در
                  سمت راست.
                </p>
              </>
            )}
          </section>
        )}

        {records.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">
              سوابق ارزیابی (جدیدترین اول)
            </h2>

            {records.map((record) => (
              <article
                key={record.id}
                className="space-y-3 rounded-xl border border-white/10 bg-[#1B293C] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">
                      {projectNames.get(record.project_id) || "پروژه"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      بازرس:{" "}
                      {inspectorNames.get(record.inspector_id) || "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(record.evaluated_at)}
                    </p>
                  </div>

                  <Stars value={record.star_rating} />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Chip good={record.appearance_ok}>
                    ظاهر {record.appearance_ok ? "مناسب" : "نامناسب"}
                  </Chip>
                  <Chip good={record.on_post}>
                    {record.on_post ? "سر پست بود" : "سر پست نبود"}
                  </Chip>
                  <Chip good={!record.was_asleep}>
                    {record.was_asleep ? "خواب بود" : "خواب نبود"}
                  </Chip>
                  <Chip good={record.report_written}>
                    {record.report_written
                      ? "گزارش‌نویسی انجام شده"
                      : "گزارش‌نویسی انجام نشده"}
                  </Chip>
                </div>

                {record.notes && (
                  <p className="whitespace-pre-wrap rounded-lg bg-[#101827] p-3 text-sm leading-7 text-slate-300">
                    {record.notes}
                  </p>
                )}
              </article>
            ))}

            {totalPages > 1 && (
              <nav
                className="flex items-center justify-between gap-3 pt-2"
                aria-label="صفحه‌بندی سوابق"
              >
                {page < totalPages ? (
                  <Link
                    href={`/guards/${id}/evaluations?page=${page + 1}`}
                    className="rounded-xl border border-white/10 px-4 py-2 text-sm"
                  >
                    سوابق قدیمی‌تر
                  </Link>
                ) : (
                  <span />
                )}

                <span className="text-xs text-slate-400">
                  صفحه {faNumber(page)} از {faNumber(totalPages)}
                </span>

                {page > 1 ? (
                  <Link
                    href={`/guards/${id}/evaluations?page=${page - 1}`}
                    className="rounded-xl border border-white/10 px-4 py-2 text-sm"
                  >
                    سوابق جدیدتر
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </section>
        )}

        {records.length === 0 && total > 0 && (
          <p className="rounded-xl border border-white/10 p-4 text-sm text-slate-400">
            در این صفحه رکوردی وجود ندارد.{" "}
            <Link
              href={`/guards/${id}/evaluations`}
              className="text-cyan-300"
            >
              بازگشت به اولین صفحه
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
