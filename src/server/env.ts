import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  OPENAI_API_KEY: z.string().min(1),
  // The two independent reads use different models so they fail differently.
  OPENAI_PRIMARY_MODEL: z.string().min(1),
  OPENAI_SECONDARY_MODEL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  // Bypasses row-level security. Must never be exposed to the browser.
  SUPABASE_SECRET_KEY: z.string().min(1),
});

// Read lazily so a missing key fails the request that needs it, not the build.
export function getServerEnv(): z.infer<typeof serverEnvSchema> {
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Missing or invalid environment variables: ${names.join(", ")}`);
  }
  return parsed.data;
}
