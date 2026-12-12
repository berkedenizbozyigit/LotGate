import Link from "next/link";
import { BrandMark, Wordmark } from "../ui/brand";
import { linkClass } from "../ui/primitives";
import { Replay } from "./replay";

export const metadata = { title: "Interactive demo · LotGate" };

export default function DemoPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <div className="flex items-center gap-2"><BrandMark /><Wordmark /></div>
        <Link className={linkClass} href="/login">Staff sign in</Link>
      </header>
      <div className="rounded-hero bg-brand p-6 text-brand-foreground sm:p-9">
        <p className="type-meta">Interactive demo · Quality control</p>
        <h1 className="mt-3 type-title">Does this certificate cover the shipment?</h1>
        <p className="mt-2 max-w-3xl">Try both roles using previously extracted values from two real certificates. This simulation runs in your browser. No live AI calls, messages or shipment records.</p>
      </div>
      <Replay />
    </main>
  );
}
