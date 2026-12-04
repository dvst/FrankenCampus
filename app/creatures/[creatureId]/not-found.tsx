import Link from "next/link";
import Localized from "@/app/components/Localized";
import StateMessage from "@/app/components/StateMessage";
import { ICONS } from "@/lib/copy";

// Rendered when the creature detail page calls notFound(). It renders inside
// the root layout, so the top bar stays (requirement 3.4).
export default function CreatureNotFound() {
  return (
    <Localized>
      {(t) => (
        <>
          <h1>{t("creatureNotFound.title")}</h1>
          <StateMessage icon={ICONS.creatureNotFound} title="404">
            <p>{t("creatureNotFound.body")}</p>
            <p>
              <Link href="/creatures">{t("creatureNotFound.back")}</Link> ·{" "}
              <Link href="/">{t("creatureNotFound.home")}</Link>
            </p>
          </StateMessage>
        </>
      )}
    </Localized>
  );
}
