import Link from "next/link";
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
        <div className="mt-8 border-t border-border pt-6">
          <Link href="/demo" className="font-semibold text-brand-text underline underline-offset-4">
            Try the interactive demo →
          </Link>
          <p className="mt-1 type-compact text-foreground-muted">Two real certificates. No account required.</p>
        </div>
      </div>
    </main>
  );
}
