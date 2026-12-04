import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { AUTHOR_CRUMB, HOME_CRUMB } from "@/lib/nav";
import AuthorGrid from "@/app/components/AuthorGrid";
import CreatureDrawing from "@/app/components/Creature";
import StatusStepper from "@/app/components/StatusStepper";
import AuthorCreatureMeta from "@/app/components/AuthorCreatureMeta";
import LinkAssociationForm from "@/app/components/LinkAssociationForm";
import RespondButtons from "@/app/components/RespondButtons";
import StateMessage from "@/app/components/StateMessage";
import { accountsEnabled } from "@/lib/accounts";
import { EMPTY_COPY, RESET_IDENTITY_COPY } from "@/lib/copy";
import { AuthorPanelSkeleton } from "@/app/components/Skeleton";
import { needsAnswer } from "@/lib/author-filter";
import { getAssociations } from "@/lib/static-data";
import { getAuthorPanel, type PanelCreature, type ResponseState } from "@/lib/author-queries";
import Link from "next/link";
import styles from "./page.module.css";

const STATE_LABELS: Record<ResponseState, string> = {
  accepted: "Accepted",
  declined: "Declined",
  pending: "Pending",
};

export default function AuthorPage() {
  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, { label: AUTHOR_CRUMB.label }]} />
      <h1>Association panel</h1>
      <Suspense fallback={<AuthorPanelSkeleton />}>
        <AuthorPanel />
      </Suspense>
    </>
  );
}

async function AuthorPanel() {
  await io();
  const panel = await getAuthorPanel();
  const accounts = accountsEnabled();
  if (panel.kind === "signed-out" && accounts) redirect("/author/sign-in");
  const allAssociations = getAssociations();
  if (panel.kind === "signed-out" || panel.kind === "not-author") {
    // Demo mode: no invite code. The visitor picks a role with Act as.
    if (!accounts) {
      return (
        <div role="status">
          <StateMessage
            icon={EMPTY_COPY.notAuthor.icon}
            title={EMPTY_COPY.notAuthor.title}
          >
            <p>{RESET_IDENTITY_COPY.notAuthorBody}</p>
          </StateMessage>
        </div>
      );
    }
    return (
      <>
        <div role="status">
          <StateMessage
            icon={EMPTY_COPY.notAuthor.icon}
            title={EMPTY_COPY.notAuthor.title}
          >
            <p>{EMPTY_COPY.notAuthor.body}</p>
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
        Your associations:{" "}
        {panel.associations.map((a) => a.name).join(", ")}
      </p>
      {accounts && (
        <div data-slot="link-association-form">
          <LinkAssociationForm
            associations={allAssociations.filter((a) => !linkedIds.has(a.id))}
          />
        </div>
      )}

      <h2>Creatures involving your associations</h2>
      {panel.creatures.length === 0 ? (
        <StateMessage
          icon={EMPTY_COPY.authorCreatures.icon}
          title={EMPTY_COPY.authorCreatures.title}
        >
          <p>{EMPTY_COPY.authorCreatures.body}</p>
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
            node: <AuthorCard creature={c} />,
          }))}
        />
      )}
    </>
  );
}

function AuthorCard({ creature: c }: { creature: PanelCreature }) {
  return (
    <article className={styles.card} aria-labelledby={`title-${c.id}`}>
      <div className={styles.sprite}>
        <CreatureDrawing
          id={c.id}
          associationIds={c.associations.map((a) => a.association.id)}
          name={c.title}
          size={64}
        />
      </div>
      <h3 id={`title-${c.id}`} className={styles.title}>
        {c.title}
      </h3>
      {c.topic && (
        <p className={styles.topic}>
          <span className={styles.label}>Topic:</span> {c.topic}
        </p>
      )}
      <AuthorCreatureMeta
        status={c.status}
        votes={c.votes}
        associationCount={c.associations.length}
        className={styles.meta}
      />
      <StatusStepper status={c.status} compact />
      <ul className={styles.assocs}>
        {c.associations.map((a) => (
          <li key={a.association.id} className={styles.assoc}>
            <AssociationBadge association={a.association} size="sm" />
            <span className={styles.assocName}>
              {a.association.name}
              {a.mine ? " (you)" : ""}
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
                {STATE_LABELS[a.state]}
              </span>
            )}
          </li>
        ))}
      </ul>
      <Link href={`/creatures/${c.id}`} className={styles.open}>
        Open creature<span className={styles.srOnly}>: {c.title}</span>
      </Link>
    </article>
  );
}
