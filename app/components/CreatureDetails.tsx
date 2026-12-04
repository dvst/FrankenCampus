import type { Association, Creature } from "@/lib/types";
import { isLegacy } from "@/lib/creatures";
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
          <LegacyBadge />
        </p>
      )}
      <p className={styles.topic}>
        <span className={styles.label}>Topic:</span> {creature.topic}
      </p>
      <p className={isCard ? styles.clamp : styles.description}>
        {creature.description}
      </p>
      {!isCard && (
        <>
          <TwistBox twist={creature.twist} />
          {creature.fromYourIdea?.trim() && (
            <p className={styles.fromIdea}>
              <strong>From your idea:</strong> {creature.fromYourIdea}
            </p>
          )}
        </>
      )}
      {rows.length > 0 ? (
        <section aria-labelledby={id}>
          <h3 id={id} className={isCard ? styles.headingSm : styles.heading}>
            What each association brings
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
                  <p className={isCard ? styles.clamp : styles.role}>{role}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        !isCard && (
          <p className={styles.note}>
            No individual contributions were recorded for this creature.
          </p>
        )
      )}
    </div>
  );
}
