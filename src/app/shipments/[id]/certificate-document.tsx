import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "../../ui/primitives";
import type { CertificateViewerProps } from "./certificate-viewer";

const frameClass =
  "rounded-b-panel border-t border-border bg-surface-muted px-6 py-16 text-center type-compact text-foreground-muted";

// PDF.js needs browser APIs as soon as it is imported, so the viewer is
// loaded in the browser only.
const CertificateViewer = dynamic<CertificateViewerProps>(
  () => import("./certificate-viewer").then((module) => module.CertificateViewer),
  {
    ssr: false,
    loading: () => <p className={frameClass}>Loading the certificate…</p>,
  },
);

// Shows one stored certificate. The link to a private file is short-lived
// and renewed on every page refresh; the viewer keeps the link it started
// with, so refreshes do not reload the document, and asks for a new one
// only after a failure.
export function CertificateDocument({
  url,
  ...viewer
}: Omit<CertificateViewerProps, "onFailed">) {
  const router = useRouter();
  const [shown, setShown] = useState({ url, attempt: 0 });
  const [failed, setFailed] = useState(false);
  const [retrying, startRetry] = useTransition();

  if (failed && url !== shown.url) {
    setShown({ url, attempt: shown.attempt + 1 });
    setFailed(false);
  }

  if (failed) {
    return (
      <div role="alert" className={`${frameClass} flex flex-col items-center gap-4`}>
        <p>The certificate could not be displayed.</p>
        <Button
          variant="secondary"
          loading={retrying}
          onClick={() => startRetry(() => router.refresh())}
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <CertificateViewer
      key={shown.attempt}
      url={shown.url}
      onFailed={() => setFailed(true)}
      {...viewer}
    />
  );
}
