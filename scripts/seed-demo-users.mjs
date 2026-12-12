// Creates the two demo accounts (one operator, one approver) from .env.local.
// Run with `pnpm seed:demo-users`. Safe to run again. An account that already
// exists is not trusted: its password is reset to the configured value and its
// sessions are ended, so nobody who registered that email first keeps access.
import { createClient } from "@supabase/supabase-js";

const env = process.env;
const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "DEMO_OPERATOR_EMAIL",
  "DEMO_OPERATOR_PASSWORD",
  "DEMO_APPROVER_EMAIL",
  "DEMO_APPROVER_PASSWORD",
];
const missing = required.filter((name) => !env[name]);
if (missing.length > 0) {
  console.error(`Missing in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const accounts = [
  { email: env.DEMO_OPERATOR_EMAIL, password: env.DEMO_OPERATOR_PASSWORD, role: "operator" },
  { email: env.DEMO_APPROVER_EMAIL, password: env.DEMO_APPROVER_PASSWORD, role: "approver" },
];

async function findUserId(email) {
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((user) => user.email === email)?.id;
}

async function endSessions(userId) {
  const response = await fetch(
    `${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users/${userId}/logout`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
      },
    },
  );
  return response.ok;
}

for (const { email, password, role } of accounts) {
  let userId = await findUserId(email);
  if (userId) {
    const { error } = await db.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
    });
    if (error) throw error;
    if (!(await endSessions(userId))) {
      console.warn(`Could not end existing sessions for ${email}.`);
    }
  } else {
    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
  }
  const { error } = await db
    .from("profiles")
    .upsert({ id: userId, role, display_name: email.split("@")[0] });
  if (error) throw error;
  console.log(`${role}: ${email}`);
}
