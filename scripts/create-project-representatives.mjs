
import { createClient } from "@supabase/supabase-js";

const APPLY = process.argv.includes("--apply");
const DOMAIN = "erfan.local";
const ROLE = "project_representative";
const PASSWORD_SUFFIX = "+135110";

const PROJECTS = [
  ["b49e8e77-43b6-42d2-88e1-1c5b28dd649c", "rep.ghalle.tejarat"],
  ["9c75e97a-8f94-40bb-ab04-6f2fce4bfb20", "rep.tavan.omid.salamat"],
  ["8fe1888f-0c1f-4c70-a54e-3fb1b8942a72", "rep.zarrin.payam"],
  ["6ae08a5b-fbd2-430d-948a-2db0b5d0040e", "rep.silicate.gostar"],
  ["ccaa4a01-f9eb-40d6-bdc1-ae70ab068bfb", "rep.omran.arian"],
  ["80261249-89e9-4446-83f9-2e2b47b3b33c", "rep.nikan.gosht"],
  ["a7e5e637-e883-4838-82ed-fe0de230858d", "rep.arandobidgol"],
  ["5271cccf-9e8d-4d25-8da6-e017c758c99f", "rep.arg.jahannama"],
  ["517efe9f-a559-4097-be3c-5eff61707794", "rep.aftabgardoon1"],
  ["ba0e7c36-0f36-44ab-9463-48722c42d22c", "rep.aghaghia1"],
  ["e85f6a01-2fe9-4623-8738-4b9b45e4ab38", "rep.aghaghia2"],
  ["d71e17d0-d997-4957-ab84-5b7c376bdd28", "rep.amin"],
  ["ac943883-a6bb-409f-8286-625a0ff5fb6b", "rep.barook"],
  ["032b585c-6694-4022-84eb-31fedc65b284", "rep.banafshe3"],
  ["c2602305-15d5-4659-9741-41131058aa15", "rep.persia"],
  ["12e6bbfb-9925-4d61-80e1-d9851a548df8", "rep.periano"],
  ["64a536dd-0f5e-4c75-9f43-c214e23c0e91", "rep.royal"],
  ["fe3ce7e4-487a-48bd-93b8-561b7839bf4f", "rep.sepehr.ghaemieh"],
  ["0973b628-d521-41fc-83d8-af1f8e7d45a5", "rep.atiq15"],
  ["6f5b7b6c-7cb2-471c-87a7-bcd916047e6b", "rep.golestan"],
  ["f33965ee-021b-48f6-9d7a-9c9277a00c27", "rep.lotus1"],
  ["66e76267-6b5f-4642-af37-6a31a8025ea0", "rep.lotus2"],
  ["23f0d88f-5596-4e17-9ab6-9a039a533b6f", "rep.nikan"],
  ["82c266d0-46f6-4a54-827c-58e751310853", "rep.yasaman1"],
  ["ae094664-00af-4f0a-9158-16a5a352db29", "rep.yasaman2"],
  ["16cada85-ab94-4a9e-9fec-03a1bb818da9", "rep.baghpezeshkan"],
  ["b712832f-cdb1-4132-a0d8-dedf9ca36489", "rep.koyeostadan"],
  ["4d13bbb4-8821-4ae4-b0b6-f4b7cb32053e", "rep.bonbastgolha"],
  ["671d3d59-1d17-4f73-9e83-491b72477bb9", "rep.sepehr.u10"],
  ["43f57388-7100-4637-b55c-0071c4aa9f3f", "rep.sepehr.u11"],
  ["04b3343d-fc57-449d-b3e8-9892c66e2ab1", "rep.sepehr.u12"],
  ["7d631779-5bef-49f9-af2b-87c27247a2bb", "rep.sepehr.u13"],
  ["e7ef6f35-831f-40e7-83d8-9b72acbc2ee1", "rep.sepehr.u14"],
  ["87ac3b71-1e86-4352-82ca-2dcdd84c1cbc", "rep.sepehr.u8"],
  ["25dd75a7-85ee-4256-aed6-a83880352b7d", "rep.sepehr.u9"],
  ["ac5d0e96-004f-41eb-b995-92e4ebd729b8", "rep.sepehr.setareh1"],
];

function stop(message) {
  console.error("\nخطا:", message);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret) {
  stop("متغیرهای اتصال Supabase در .env.local کامل نیستند.");
}

const db = createClient(url, secret, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

async function getAllAuthUsers() {
  const users = [];
  let page = 1;

  while (true) {
    const { data, error } = await db.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error) stop("خواندن کاربران Auth ناموفق بود: " + error.message);

    users.push(...data.users);

    if (data.users.length < 1000) break;
    page++;
  }

  return users;
}

async function main() {
  console.log("حالت اجرا:", APPLY ? "ساخت حساب‌ها" : "پیش‌نمایش");
  console.log("تعداد پروژه‌های مورد انتظار:", PROJECTS.length);

  if (PROJECTS.length !== 36) {
    stop("تعداد شناسه‌های پروژه دقیقاً ۳۶ نیست.");
  }

  const projectIds = PROJECTS.map(([id]) => id);
  const usernames = PROJECTS.map(([, username]) => username);

  if (new Set(projectIds).size !== 36 || new Set(usernames).size !== 36) {
    stop("شناسه پروژه یا نام کاربری تکراری وجود دارد.");
  }

  const { data: representatives, error: repError } = await db
    .from("project_representatives")
    .select("id, project_id, full_name, linked_profile_id")
    .eq("is_active", true)
    .in("project_id", projectIds);

  if (repError) stop("خواندن نمایندگان ناموفق بود: " + repError.message);

  if (representatives.length !== 36) {
    stop(`تعداد نمایندگان فعال ${representatives.length} است؛ انتظار ۳۶ مورد بود.`);
  }

  const repByProject = new Map(
    representatives.map((rep) => [rep.project_id, rep])
  );

  for (const [projectId] of PROJECTS) {
    const rep = repByProject.get(projectId);

    if (!rep) stop(`برای پروژه ${projectId} نماینده فعال پیدا نشد.`);
    if (!rep.full_name?.trim()) {
      stop(`نام نماینده پروژه ${projectId} خالی است.`);
    }
  }

  const authUsers = await getAllAuthUsers();
  const authById = new Map(authUsers.map((user) => [user.id, user]));
  const authEmails = new Set(
    authUsers.map((user) => user.email?.toLowerCase()).filter(Boolean)
  );

  const { data: existingProfiles, error: profileError } = await db
    .from("profiles")
    .select("id, username, full_name, role, is_active")
    .in("username", usernames);

  if (profileError) stop("بررسی پروفایل‌ها ناموفق بود: " + profileError.message);

  const profileByUsername = new Map(
    existingProfiles.map((profile) => [
      profile.username?.toLowerCase(),
      profile,
    ])
  );

  const linkedIds = representatives
    .map((rep) => rep.linked_profile_id)
    .filter(Boolean);

  if (new Set(linkedIds).size !== linkedIds.length) {
    stop("یک حساب به بیش از یک نماینده فعال متصل شده است؛ بررسی دستی لازم است.");
  }

  const plans = PROJECTS.map(([projectId, username]) => {
    const rep = repByProject.get(projectId);
    const email = `${username}@${DOMAIN}`;
    const profile = rep.linked_profile_id
      ? existingProfiles.find((item) => item.id === rep.linked_profile_id)
      : profileByUsername.get(username.toLowerCase());

    let status = "آماده";

    if (rep.linked_profile_id) {
      const authUser = authById.get(rep.linked_profile_id);

      if (!profile) {
        status = "خطا: پروفایل حساب متصل‌شده پیدا نشد";
      } else if (profile.username?.toLowerCase() !== username.toLowerCase()) {
        status = "خطا: نام کاربری حساب متصل‌شده با فهرست پروژه مطابقت ندارد";
      } else if (profile.full_name?.trim() !== rep.full_name.trim()) {
        status = "خطا: نام پروفایل با نام نماینده مطابقت ندارد";
      } else if (profile.role !== ROLE || profile.is_active !== true) {
        status = "خطا: نقش یا وضعیت پروفایل معتبر نیست";
      } else if (!authUser) {
        status = "خطا: حساب متصل‌شده در Auth پیدا نشد";
      } else if (authUser.email?.toLowerCase() !== email.toLowerCase()) {
        status = "خطا: ایمیل حساب Auth با نام کاربری مورد انتظار مطابقت ندارد";
      } else {
        status = "متصل و معتبر";
      }
    } else if (profileByUsername.has(username.toLowerCase())) {
      status = "رد می‌شود: پروفایل موجود است اما به این نماینده متصل نیست";
    } else if (authEmails.has(email.toLowerCase())) {
      status = "رد می‌شود: ایمیل قبلاً در Auth وجود دارد";
    }

    return {
      projectId,
      username,
      email,
      fullName: rep.full_name,
      status,
    };
  });

  const invalid = plans.filter(
    (item) =>
      item.status.startsWith("خطا:") ||
      item.status.startsWith("رد می‌شود:")
  );

  if (invalid.length) {
    console.table(
      invalid.map(({ projectId, username, status }) => ({
        projectId,
        username,
        status,
      }))
    );
    stop("موارد ناسازگار شناسایی شد؛ برای جلوگیری از ساخت حساب تکراری عملیات متوقف شد.");
  }

  console.log("\nپیش‌نمایش حساب‌ها:");
  console.table(
    plans.map(({ username, email, fullName, status }) => ({
      username,
      email,
      fullName,
      status,
    }))
  );

  const ready = plans.filter((item) => item.status === "آماده");
  const alreadyLinked = plans.filter(
    (item) => item.status === "متصل و معتبر"
  );

  console.log("\nتعداد آماده ساخت:", ready.length);
  console.log("از قبل متصل و معتبر:", alreadyLinked.length);
  console.log("تعداد ردشده:", invalid.length);

  if (!APPLY) {
    console.log("\nاین فقط پیش‌نمایش بود؛ هیچ حسابی ساخته نشد.");
    console.log("برای ساخت واقعی، پس از بررسی خروجی از --apply استفاده کن.");
    return;
  }

  let created = 0;
  let failed = 0;
  let skipped = alreadyLinked.length;

  for (const item of ready) {
    const password =
      item.username.slice("rep.".length) + PASSWORD_SUFFIX;

    console.log(`\nدر حال ساخت: ${item.email}`);

    const { data: authData, error: authError } =
      await db.auth.admin.createUser({
        email: item.email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: item.fullName,
        },
      });

    if (authError || !authData.user) {
      console.error("ساخت Auth ناموفق بود:", authError?.message);
      failed++;
      continue;
    }

    const { error: insertError } = await db.from("profiles").insert({
      id: authData.user.id,
      username: item.username,
      full_name: item.fullName,
      role: ROLE,
      is_active: true,
    });

    if (insertError) {
      console.error("ثبت پروفایل ناموفق بود:", insertError.message);

      const { error: rollbackError } =
        await db.auth.admin.deleteUser(authData.user.id);

      if (rollbackError) {
        console.error(
          "هشدار: حذف حساب Auth ناموفق بود:",
          rollbackError.message
        );
      } else {
        console.log("حساب Auth تازه‌ساخته‌شده حذف شد.");
      }

      failed++;
      continue;
    }

    const representative = repByProject.get(item.projectId);

    const { data: linkedRepresentative, error: linkError } = await db
      .from("project_representatives")
      .update({ linked_profile_id: authData.user.id })
      .eq("id", representative.id)
      .eq("is_active", true)
      .is("linked_profile_id", null)
      .select("id")
      .maybeSingle();

    if (linkError || !linkedRepresentative) {
      console.error(
        "اتصال حساب به نماینده پروژه ناموفق بود:",
        linkError?.message || "رکورد نماینده قبلاً تغییر کرده یا دیگر فعال نیست."
      );

      const { error: profileRollbackError } = await db
        .from("profiles")
        .delete()
        .eq("id", authData.user.id);

      if (profileRollbackError) {
        console.error(
          "هشدار: حذف پروفایل ناموفق بود؛ حساب Auth برای جلوگیری از ایجاد رکورد ناسازگار حذف نشد:",
          profileRollbackError.message
        );
      } else {
        const { error: authRollbackError } =
          await db.auth.admin.deleteUser(authData.user.id);

        if (authRollbackError) {
          console.error(
            "هشدار: حذف حساب Auth ناموفق بود:",
            authRollbackError.message
          );
        } else {
          console.log("پروفایل و حساب Auth تازه‌ساخته‌شده پاک‌سازی شدند.");
        }
      }

      failed++;
      continue;
    }

    created++;
    console.log("حساب ساخته و به پروژه متصل شد.");
  }

  console.log("\nنتیجه نهایی:");
  console.log("ساخته‌شده:", created);
  console.log("از قبل متصل و معتبر:", skipped);
  console.log("ناموفق:", failed);
}

main().catch((error) => stop(error.message));
