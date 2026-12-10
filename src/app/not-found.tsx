import Link from "next/link";

import { PageShell } from "@/components/PageShell";
import { primaryButtonClass } from "@/components/styles";
import { HOME_PATH } from "@/lib/routes";

export default function NotFound() {
  return (
    <PageShell>
      <div className="rounded-xl border border-border bg-surface p-6 text-center shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-muted">
          The list may have been deleted, or the link may be wrong.
        </p>
        <Link href={HOME_PATH} className={`${primaryButtonClass} mt-5`}>
          Go to your lists
        </Link>
      </div>
    </PageShell>
  );
}