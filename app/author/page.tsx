import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { AUTHOR_CRUMB, HOME_CRUMB, currentCrumb } from "@/lib/nav";
import Localized, { STATIC_T } from "@/app/components/Localized";
import type { Translate } from "@/lib/i18n/format";
import { getLocale, getT } from "@/lib/i18n/server";
import AuthorGrid from "@/app/components/AuthorGrid";
import CreatureDrawing from "@/app/components/Creature";
import StatusStepper from "@/app/components/StatusStepper";
import AuthorCreatureMeta from "@/app/components/AuthorCreatureMeta";
import LinkAssociationForm from "@/app/components/LinkAssociationForm";
import RespondButtons from "@/app/components/RespondButtons";
import StateMessage from "@/app/components/StateMessage";
import { accountsEnabled } from "@/lib/accounts";
import { ICONS } from "@/lib/copy";
import { AuthorPanelSkeleton } from "@/app/components/Skeleton";
import { needsAnswer } from "@/lib/author-filter";
import { getAssociations } from "@/lib/static-data";
import { getAuthorPanel, type PanelCreature, type ResponseState } from "@/lib/author-queries";
import Link from "next/link";
import styles from "./page.module.css";

const STATE_KEYS = {
  accepted: "decision.accepted",
  declined: "decision.declined",
  pending: "author.pending",
} as const satisfies Record<ResponseState, string>;

// Title in the active language (Phase 8, requirement 5.5).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("meta.pageTitle", { page: t("meta.author") }) };
}

export default function AuthorPage() {
  return (
    <>
      <Localized>
        {(t) => (
          <>
            <Breadcrumbs items={[HOME_CRUMB, currentCrumb(AUTHOR_CRUMB)]} t={t} />
            <h1>{t("author.heading")}</h1>
          </>
        )}
      </Localized>
      <Suspense fallback={<AuthorPanelSkeleton t={STATIC_T} />}>
        <AuthorPanel />
      </Suspense>
    </>
  );
}

async function AuthorPanel() {
  await io();
  const locale = await getLocale();
  const [panel, t] = await Promise.all([getAuthorPanel(locale), getT()]);
  const accounts = accountsEnabled();
  if (panel.kind === "signed-out" && accounts) redirect("/author/sign-in");
  const allAssociations = getAssociations({ locale });
  if (panel.kind === "signed-out" || panel.kind === "not-author") {
    // Demo mode: no invite code. The visitor picks a role with Act as.
    if (!accounts) {
      return (
        <div role="status">
          <StateMessage icon={ICONS.notAuthor} title={t("empty.notAuthor.title")}>
            <p>{t("resetIdentity.notAuthorBody")}</p>
          </StateMessage>
        </div>
      );
    }
    return (
      <>
        <div role="status">
          <StateMessage icon={ICONS.notAuthor} title={t("empty.notAuthor.title")}>
            <p>{t("empty.notAuthor.body")}</p>
          </StateMessage>
        </div>
        <div data-slot="link-association-form">
          <LinkAssociationForm associations={allAssociations} />
        </div>
      </>
    );
  }
  const linkedIds = new Set(panel.associations.map((a) => a.id));

  return (
    <>
      <p className={styles.meta}>
        {t("author.yourAssociations", {
          names: panel.associations.map((a) => a.name).join(t("common.listSeparator")),
        })}
      </p>
      {accounts && (
        <div data-slot="link-association-form">
          <LinkAssociationForm
            associations={allAssociations.filter((a) => !linkedIds.has(a.id))}
          />
        </div>
      )}

      <h2>{t("author.creaturesHeading")}</h2>
      {panel.creatures.length === 0 ? (
        <StateMessage icon={ICONS.authorCreatures} title={t("empty.authorCreatures.title")}>
          <p>{t("empty.authorCreatures.body")}</p>
        </StateMessage>
      ) : (
        <AuthorGrid
          items={panel.creatures.map((c) => ({
            id: c.id,
            status: c.status,
            toAnswer: needsAnswer(
              c.status,
              c.associations.filter((a) => a.mine).map((a) => a.state),
            ),
            node: <AuthorCard creature={c} t={t} />,
          }))}
        />
      )}
    </>
  );
}

function AuthorCard({ creature: c, t }: { creature: PanelCreature; t: Translate }) {
  return (
    <article className={styles.card} aria-labelledby={`title-${c.id}`}>
      <div className={styles.sprite}>
        <CreatureDrawing
          id={c.id}
          associationIds={c.associations.map((a) => a.association.id)}
          name={c.title}
          size={64}
          t={t}
        />
      </div>
      <h3 id={`title-${c.id}`} className={styles.title}>
        {c.title}
      </h3>
      {c.topic && (
        <p className={styles.topic}>
          <span className={styles.label}>{t("author.topic")}</span> {c.topic}
        </p>
      )}
      <AuthorCreatureMeta
        status={c.status}
        votes={c.votes}
        associationCount={c.associations.length}
        className={styles.meta}
        t={t}
      />
      <StatusStepper status={c.status} compact t={t} />
      <ul className={styles.assocs}>
        {c.associations.map((a) => (
          <li key={a.association.id} className={styles.assoc}>
            <AssociationBadge association={a.association} size="sm" />
            <span className={styles.assocName}>
              {a.association.name}
              {a.mine ? ` ${t("author.you")}` : ""}
            </span>
            {a.mine ? (
              <span
                data-slot="respond-buttons"
                data-creature-id={c.id}
                data-association-id={a.association.id}
                className={styles.assoc}
              >
                <RespondButtons
                  key={`${a.state}-${c.status}`}
                  creatureId={c.id}
                  associationId={a.association.id}
                  status={c.status}
                  initialState={a.state}
                />
              </span>
            ) : (
              <span className={`${styles.state} ${styles[a.state]}`}>
                {t(STATE_KEYS[a.state])}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Link href={`/creatures/${c.id}`} className={styles.open}>
        {t("author.open")}
        <span className={styles.srOnly}>: {c.title}</span>
      </Link>
    </article>
  );
}
