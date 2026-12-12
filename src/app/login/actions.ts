"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSessionClient } from "@/server/supabase/session";

// The email is returned so the form can keep it after a failed attempt.
export type SignInState = { message: string; email: string };

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const credentials = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const entered = formData.get("email");
  const email = typeof entered === "string" ? entered : "";
  if (!credentials.success) {
    return { message: "Enter your email address and password.", email };
  }

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword(credentials.data);
  if (error) {
    return {
      message: "That email address and password do not match an account.",
      email,
    };
  }
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/login");
}
