import type { Metadata } from "next";
import { BrandMark, Wordmark } from "../ui/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · LotGate" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="w-full max-w-[400px]">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <Wordmark />
        </div>
        <h1 className="mt-12 type-title">Sign in</h1>
        <p className="mt-2 text-foreground-muted">
          Certificate review for shipment release.
        </p>
        <LoginForm />
      </div>
    </main>
  );
}
