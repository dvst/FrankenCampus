import type { Association, Creature } from "@/lib/types";
import { isLegacy } from "@/lib/creatures";
import type { Translate } from "@/lib/i18n/format";
import AssociationBadge from "./AssociationBadge";
import LegacyBadge from "./LegacyBadge";
import TwistBox from "./TwistBox";
import styles from "./CreatureDetails.module.css";

/**
 * Topic, description and the "What each association brings" block (Phase 7,
 * req 2.4). Creatures without contributions (legacy, demo) show the topic and
 * description only; the detail variant adds a short note instead of the block.
 */
export default function CreatureDetails({
  creature,
  associations,
  variant = "detail",
  headingId,
  contentLang,
  t,
}: {
  creature: Pick<
    Creature,
    "id" | "topic" | "description" | "contributions" | "associationIds"
  > & Partial<
    Pick<Creature, "twist" | "fromYourIdea">
  >;
  associations: Association[];
  variant?: "card" | "detail";
  /** Unique per page: the card variant is rendered many times in a list. */
  headingId?: string;
  /**
   * Language of the creature texts when it differs from the page (Phase 8:
   * a creature not translated yet is shown in the language it was written in).
   */
  contentLang?: string;
  t: Translate;
}) {
  const rows = creature.contributions.flatMap((c) => {
    const association = associations.find((a) => a.id === c.associationId);
    return association ? [{ association, role: c.role }] : [];
  });
  const id = headingId ?? `brings-${creature.id}-${variant}`;
  const isCard = variant === "card";

  return (
    <div className={isCard ? styles.card : styles.detail}>
      {isLegacy(creature) && (
        <p className={styles.legacy}>
          <LegacyBadge t={t} />
        </p>
      )}
      <p className={styles.topic}>
        <span className={styles.label}>{t("creature.topic")}</span>{" "}
        <span lang={contentLang}>{creature.topic}</span>
      </p>
      <p className={isCard ? styles.clamp : styles.description} lang={contentLang}>
        {creature.description}
      </p>
      {!isCard && (
        <>
          <TwistBox twist={creature.twist} t={t} />
          {creature.fromYourIdea?.trim() && (
            <p className={styles.fromIdea}>
              <strong>{t("creature.fromYourIdea")}</strong>{" "}
              <span lang={contentLang}>{creature.fromYourIdea}</span>
            </p>
          )}
        </>
      )}
      {rows.length > 0 ? (
        <section aria-labelledby={id}>
          <h3 id={id} className={isCard ? styles.headingSm : styles.heading}>
            {t("creature.brings")}
          </h3>
          <ul className={styles.columns}>
            {rows.map(({ association, role }) => (
              <li key={association.id} className={styles.column}>
                <AssociationBadge
                  association={association}
                  size={isCard ? "sm" : "md"}
                />
                <div>
                  <strong className={styles.name}>{association.name}</strong>
                  <p className={isCard ? styles.clamp : styles.role} lang={contentLang}>
                    {role}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        !isCard && (
          <p className={styles.note}>
            {t("creature.noContributions")}
          </p>
        )
      )}
    </div>
  );
}
