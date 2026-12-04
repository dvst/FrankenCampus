import type { Metadata } from "next";
import { Suspense } from "react";
import { getT } from "@/lib/i18n/server";
import { notFound } from "next/navigation";
import { accountsEnabled } from "@/lib/accounts";

// The email sign-in is kept in code but hidden unless ENABLE_ACCOUNTS=true
// (Phase 7, requirement 1.6).
// Title in the active language (Phase 8, requirement 5.5).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.signIn") }) };
}

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  if (!accountsEnabled()) notFound();
  // The sign-in form reads the visitor's language (useT), known at request time.
  return <Suspense fallback={null}>{children}</Suspense>;
}
