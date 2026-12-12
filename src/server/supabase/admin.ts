import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "../env";
import type { Database } from "./database.types";

export type AdminClient = SupabaseClient<Database>;

// Uses the secret key, which bypasses row-level security. Server code only;
// every caller must have established who the actor is first.
export function createAdminClient(): AdminClient {
  const env = getServerEnv();
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
