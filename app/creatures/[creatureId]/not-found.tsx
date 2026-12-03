import Link from "next/link";
import StateMessage from "@/app/components/StateMessage";
import { CREATURE_NOT_FOUND_COPY } from "@/lib/copy";

// Rendered when the creature detail page calls notFound(). It renders inside
// the root layout, so the top bar stays (requirement 3.4).
export default function CreatureNotFound() {
  return (
    <>
      <h1>{CREATURE_NOT_FOUND_COPY.title}</h1>
      <StateMessage icon={CREATURE_NOT_FOUND_COPY.icon} title="404">
        <p>{CREATURE_NOT_FOUND_COPY.body}</p>
        <p>
          <Link href="/creatures">{CREATURE_NOT_FOUND_COPY.back}</Link> ·{" "}
          <Link href="/">{CREATURE_NOT_FOUND_COPY.home}</Link>
        </p>
      </StateMessage>
    </>
  );
}
