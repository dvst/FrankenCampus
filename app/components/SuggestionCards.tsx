"use client";

import { useId, type Ref } from "react";
import { pickButtonLabel } from "../../lib/copy";
import type { Suggestion, SuggestionSource } from "../../lib/lab-suggestions";
import type { Association } from "../../lib/types";
import AssociationBadge from "./AssociationBadge";
import { useT } from "./I18nProvider";
import styles from "./SuggestionCards.module.css";

// The 3 suggestions of one Suggest press, side by side (stacked on narrow
// screens), each with its pair, title, topic, twist, contributions and a
// "Bring this one to life" button (Phase 8, req 9.5). The list is labelled by
// the heading, and each card by its title. The heading takes focus when the
// results arrive (headingRef, tabIndex -1), so keyboard and screen reader
// users land on them.
export default function SuggestionCards({
  suggestions,
  source,
  associations,
  onPick,
  pickingIndex = null,
  disabled = false,
  headingRef,
}: {
  suggestions: readonly Suggestion[];
  source: SuggestionSource;
  associations: readonly Association[];
  onPick: (index: number) => void;
  /** Index being published, for its busy label. */
  pickingIndex?: number | null;
  /** True while a pick runs or when the set can no longer be picked. */
  disabled?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const t = useT();
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const byId = new Map(associations.map((a) => [a.id, a]));
  const nameOf = (id: string) => byId.get(id)?.name ?? id;

  return (
    <section className={styles.results} aria-labelledby={headingId}>
      <h2 id={headingId} ref={headingRef} tabIndex={-1} className={styles.heading}>
        {t("lab.pick.resultsHeading")}
      </h2>
      <p className={styles.help}>
        {source === "demo" ? t("lab.pick.resultsDemoHelp") : t("lab.pick.resultsHelp")}
      </p>
      <ol className={styles.list} role="list" aria-labelledby={headingId}>
        {suggestions.map((s, i) => {
          const titleId = `${baseId}-title-${i}`;
          const pair = s.associationIds.map(nameOf);
          return (
            <li key={`${s.associationIds.join("+")}-${i}`} className={styles.item}>
              <article className={styles.card} aria-labelledby={titleId}>
                <p className={styles.pair}>
                  <span className={styles.badges} aria-hidden="true">
                    {s.associationIds.map((id) => {
                      const a = byId.get(id);
                      return a ? <AssociationBadge key={id} association={a} size="sm" /> : null;
                    })}
                  </span>
                  <span>
                    <span className={styles.srOnly}>{t("lab.pick.pairLabel")}: </span>
                    {pair.join(" + ")}
                  </span>
                </p>
                <h3 id={titleId} className={styles.title}>
                  {s.title}
                </h3>
                <dl className={styles.facts}>
                  <div>
                    <dt>{t("lab.pick.topicLabel")}</dt>
                    <dd>{s.topic}</dd>
                  </div>
                  <div>
                    <dt>{t("lab.pick.formatLabel")}</dt>
                    <dd>{s.format}</dd>
                  </div>
                  <div>
                    <dt>{t("lab.pick.twistLabel")}</dt>
                    <dd>{s.twist}</dd>
                  </div>
                </dl>
                <p className={styles.summary}>{s.summary}</p>
                {s.fromYourIdea && (
                  <p className={styles.fromIdea}>
                    <strong>{t("lab.pick.fromIdeaLabel")}:</strong> {s.fromYourIdea}
                  </p>
                )}
                <h4 className={styles.subheading}>{t("lab.pick.contributionsLabel")}</h4>
                <ul className={styles.contributions}>
                  {s.contributions.map((c) => (
                    <li key={c.associationId}>
                      <strong>{nameOf(c.associationId)}:</strong> {c.role}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={styles.pick}
                  onClick={() => onPick(i)}
                  disabled={disabled}
                  aria-label={pickButtonLabel(s.title, pickingIndex === i, t)}
                  aria-busy={pickingIndex === i ? true : undefined}
                >
                  {pickingIndex === i ? t("lab.pick.picking") : t("lab.pick.pick")}
                </button>
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
