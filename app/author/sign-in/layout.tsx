import { notFound } from "next/navigation";
import { accountsEnabled } from "@/lib/accounts";

// The email sign-in is kept in code but hidden unless ENABLE_ACCOUNTS=true
// (Phase 7, requirement 1.6).
export default function SignInLayout({ children }: { children: React.ReactNode }) {
  if (!accountsEnabled()) notFound();
  return children;
}
