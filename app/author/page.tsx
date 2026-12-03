import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import AliveFlash from "@/app/components/AliveFlash";
import AssociationBadge from "@/app/components/AssociationBadge";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { AUTHOR_CRUMB, HOME_CRUMB } from "@/lib/nav";
import LinkAssociationForm from "@/app/components/LinkAssociationForm";
import RespondButtons from "@/app/components/RespondButtons";
import StateMessage from "@/app/components/StateMessage";
import { EMPTY_COPY } from "@/lib/copy";
import StatusPill from "@/app/components/StatusPill";
import { AuthorPanelSkeleton } from "@/app/components/Skeleton";
import { getAssociations } from "@/lib/static-data";
import { getAuthorPanel, type ResponseState } from "@/lib/author-queries";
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
  if (panel.kind === "signed-out") redirect("/author/sign-in");
  const allAssociations = getAssociations();
  if (panel.kind === "not-author") {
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
      <div data-slot="link-association-form">
        <LinkAssociationForm
          associations={allAssociations.filter((a) => !linkedIds.has(a.id))}
        />
      </div>

      <h2>Creatures involving your associations</h2>
      {panel.creatures.length === 0 ? (
        <StateMessage
          icon={EMPTY_COPY.authorCreatures.icon}
          title={EMPTY_COPY.authorCreatures.title}
        >
          <p>{EMPTY_COPY.authorCreatures.body}</p>
        </StateMessage>
      ) : (
        <ul className={styles.list}>
          {panel.creatures.map((c) => (
            <li
              key={c.id}
              id={`creature-${c.id}`}
              className={styles.card}
            >
              <h3 className={styles.title}>{c.title}</h3>
              <p className={styles.meta}>
                {/* Flashes when the last acceptance makes it alive (req 7.4). */}
                <AliveFlash status={c.status} pill>
                  <StatusPill status={c.status} />
                </AliveFlash>{" "}
                {c.votes}{" "}
                {c.votes === 1 ? "vote" : "votes"}
              </p>
              <ul className={styles.assocs}>
                {c.associations.map((a) => (
                  <li key={a.association.id} className={styles.assoc}>
                    <AssociationBadge association={a.association} size="sm" />
                    <span>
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
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
