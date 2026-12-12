import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · LotGate" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-16">
      <h1 className="text-lg font-medium">Sign in to LotGate</h1>
      <p className="mt-1 text-sm text-foreground/70">
        Certificate verification for shipment release.
      </p>
      <LoginForm />
    </main>
  );
}
