import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ListView } from "@/components/ListView";
import { LoadingCard, PageShell } from "@/components/PageShell";
import { requireUser } from "@/lib/auth";
import { getItems, getList } from "@/lib/data";

export const metadata: Metadata = { title: "List" };

interface ListPageProps {
  params: Promise<{ id: string }>;
}

export default function ListPage({ params }: ListPageProps) {
  return (
    <PageShell signedIn>
      <Suspense fallback={<LoadingCard label="Loading this list…" />}>
        <ListContent params={params} />
      </Suspense>
    </PageShell>
  );
}

/**
 * Checks the session on the server, then loads the list. A list that does not
 * exist and a list that belongs to someone else look exactly the same from
 * here: the database returns nothing, and the visitor sees "not found".
 */
async function ListContent({ params }: ListPageProps) {
  const { id } = await params;
  const { supabase } = await requireUser();

  const list = await getList(supabase, id);
  if (!list) notFound();

  const items = await getItems(supabase, list.id);
  return <ListView list={list} items={items} />;
}