import type { Metadata } from "next";
import { Suspense } from "react";

import { ListsView } from "@/components/ListsView";
import { LoadingCard, PageShell } from "@/components/PageShell";
import { requireUser } from "@/lib/auth";
import { getLists } from "@/lib/data";

export const metadata: Metadata = { title: "Your lists" };

export default function ListsPage() {
  return (
    <PageShell signedIn>
      <Suspense fallback={<LoadingCard label="Loading your lists…" />}>
        <Lists />
      </Suspense>
    </PageShell>
  );
}

/** Checks the session on the server, then loads only this user's lists. */
async function Lists() {
  const { supabase } = await requireUser();
  const lists = await getLists(supabase);
  return <ListsView lists={lists} />;
}