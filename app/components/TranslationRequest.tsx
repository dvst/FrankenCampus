"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { requestTranslationAction } from "@/app/actions/translation";

/**
 * Asks the server once for the missing translation of a creature (Phase 8,
 * requirement 5.3) and refreshes the page when it is saved. Renders nothing:
 * the page already says which language the texts are shown in. The server
 * decides whether a try is allowed (at most 3 per creature, 10 minutes apart).
 */
export default function TranslationRequest({ creatureId }: { creatureId: string }) {
  const router = useRouter();
  const asked = useRef<string | null>(null);

  useEffect(() => {
    if (asked.current === creatureId) return;
    asked.current = creatureId;
    requestTranslationAction(creatureId)
      .then((res) => {
        if (res.translated) router.refresh();
      })
      .catch(() => {
        // Best effort: the page stays in the original language.
      });
  }, [creatureId, router]);

  return null;
}
