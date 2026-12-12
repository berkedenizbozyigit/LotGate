import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getServerEnv } from "../env";
import type { Database } from "./database.types";

// Acts as the signed-in user (publishable key plus session cookie), so
// row-level security applies: it can read, and cannot write.
export async function createSessionClient() {
  const cookieStore = await cookies();
  // The auth client reads the clock on a timer of its own, so make sure a
  // real request is in progress before creating it.
  await connection();
  // Read after a request is known to be in progress: the build prerenders
  // pages up to this point and must not need runtime configuration.
  const env = getServerEnv();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot write cookies. The proxy refreshes the
            // session on every request, so this write is safe to skip there.
          }
        },
      },
    },
  );
}
