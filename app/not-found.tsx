import type { Metadata } from "next";
import Link from "next/link";
import StateMessage from "./components/StateMessage";
import { NOT_FOUND_COPY } from "@/lib/copy";

// Root 404 for unmatched URLs and notFound() calls without a closer
// not-found file. It renders inside the root layout, so the top bar stays
// (requirement 3.4). Server Component only: Next.js ships it with every route.
export const metadata: Metadata = {
  title: "Not found · FrankenCampus",
};

export default function NotFound() {
  return (
    <>
      <h1>{NOT_FOUND_COPY.title}</h1>
      <StateMessage icon={NOT_FOUND_COPY.icon} title="404">
        <p>{NOT_FOUND_COPY.body}</p>
        <p>
          <Link href="/">{NOT_FOUND_COPY.home}</Link>
        </p>
      </StateMessage>
    </>
  );
}
