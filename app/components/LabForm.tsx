"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { pickAction } from "@/app/actions/lab-pick";
import { suggestAction } from "@/app/actions/lab-suggest";
import { ensureSession } from "@/lib/supabase/ensure-session";
import { PAIR_SIZE } from "@/lib/lab";
import {
  IDEA_MAX,
  suggestError,
  validateIdea,
  type SuggestResult,
  type SuggestSuccess,
} from "@/lib/lab-idea";
import type { PickErrorCode } from "@/lib/lab-pick";
import { isLocalizedBody, tMessage, type LocalizedMessage } from "@/lib/i18n/format";
import { buildDemoCreature, pickDemoCreature, type DemoCreature } from "@/lib/demo-creatures";
import { fallsBackToDemo, isLabErrorCode } from "@/lib/lab-errors";
import type { Association } from "@/lib/types";
import AssociationPicker from "./AssociationPicker";
import DegreeChip from "./DegreeChip";
import DegreePicker, { type DegreeOption } from "./DegreePicker";
import PairSummary from "./PairSummary";
import Creature from "./Creature";
import CelebrationMessage from "./CelebrationMessage";
import { useLocale, useT } from "./I18nProvider";
import type { Locale } from "@/lib/i18n/config";
import LabBanner, { type LabBannerState } from "./LabBanner";
import { InlineSkeleton } from "./Skeleton";
import StitchingAnimation from "./StitchingAnimation";
import SuggestionCards from "./SuggestionCards";
import SuggestStitching from "./SuggestStitching";
import { useOncePerSession } from "./useOncePerSession";
import styles from "./LabForm.module.css";

/** A demo creature sent by the server, checked before it is shown. */
function asDemo(value: unknown): DemoCreature | null {
  const d = value as Partial<DemoCreature> | null;
  return d &&
    typeof d.id === "string" &&
    typeof d.title === "string" &&
    typeof d.summary === "string" &&
    typeof d.topic === "string" &&
    typeof d.format === "string" &&
    Array.isArray(d.associationIds)
    ? (d as DemoCreature)
    : null;
}

/** Builds a demo creature for the current form, or a pre-generated one if it can't. */
function demoForForm(
  input: { idea: string; degreeId: string; associationIds: string[]; locale: Locale },
  variant = 0,
  previousId?: string,
): DemoCreature {
  try {
    return buildDemoCreature({ ...input, variant });
  } catch {
    return pickDemoCreature(previousId, input.locale);
  }
}

function judgeHeaders(code: string): Record<string, string> {
  const trimmed = code.trim();
  return trimmed ? { "x-judge-code": trimmed } : {};
}

// The judge code the user typed is remembered for this browser tab only, and
// only after the server accepted it. The real code is never in the bundle.
const JUDGE_CODE_KEY = "fc-judge-code";
// Wait for typing to pause before asking the server about a new code.
const JUDGE_CODE_DEBOUNCE_MS = 400;

function readStoredCode(): string {
  try {
    return window.sessionStorage.getItem(JUDGE_CODE_KEY) ?? "";
  } catch {
    return "";
  }
}

function storeCode(code: string | null) {
  try {
    if (code) window.sessionStorage.setItem(JUDGE_CODE_KEY, code);
    else window.sessionStorage.removeItem(JUDGE_CODE_KEY);
  } catch {
    // Storage unavailable (private mode, blocked): the code just isn't remembered.
  }
}

/** The dictionary key (and values) of a lab route response, if it has one. */
function bodyMessage(data: unknown): LocalizedMessage | undefined {
  return isLocalizedBody(data)
    ? { messageKey: data.messageKey, ...(data.messageVars ? { messageVars: data.messageVars } : {}) }
    : undefined;
}

// Pick failures after which this set can never be picked: the cards stay
// visible for reading, their buttons are disabled, and Suggest is the way on.
const SET_GONE: readonly PickErrorCode[] = [
  "not_found",
  "not_owner",
  "expired",
  "already_used",
  "invalid_set",
];

/** Degree of the student persona, shown as a chip instead of the degree selector. */
export type StudentDegree = {
  id: string;
  name: string;
  icon: string;
  code: string;
  color: string;
};

export default function LabForm({
  associations,
  degrees,
  studentDegree = null,
  initialAssociationId = null,
}: {
  associations: Association[];
  degrees: DegreeOption[];
  /** Set when acting as a student of one degree (Phase 8, req 9.1). */
  studentDegree?: StudentDegree | null;
  /**
   * Phase 8 (req 12.1): "Open the lab with this association" on an
   * association page preselects it in the manual flow (/lab?with=<id>).
   */
  initialAssociationId?: string | null;
}) {
  const t = useT();
  // Demo creatures in the visitor's language (Phase 8, req 5.1).
  const locale = useLocale();
  const preselected =
    initialAssociationId && associations.some((a) => a.id === initialAssociationId)
      ? initialAssociationId
      : null;
  const [selected, setSelected] = useState<string[]>(() => (preselected ? [preselected] : []));
  const [pickedDegreeId, setDegreeId] = useState("");
  // A student persona fixes the degree; the server derives it again and
  // ignores the value sent here. Other visitors pick it as in Phase 7.
  const degreeId = studentDegree?.id ?? pickedDegreeId;
  const [topic, setTopic] = useState("");
  const [suggestResult, setSuggestResult] = useState<SuggestResult | null>(null);
  const [suggesting, startSuggest] = useTransition();
  const ideaId = useId();
  const counterId = useId();
  const suggestHelpId = useId();
  const manualRegionId = useId();
  const discardHelpId = useId();
  const router = useRouter();
  // The 3 suggestions of the last successful Suggest (req 9.5).
  const [cards, setCards] = useState<SuggestSuccess | null>(null);
  // False once the set can no longer be picked (expired, used, not ours).
  const [cardsUsable, setCardsUsable] = useState(true);
  const [pickingIndex, setPickingIndex] = useState<number | null>(null);
  const [picking, startPick] = useTransition();
  const [pickMessage, setPickMessage] = useState<
    { message: LocalizedMessage; error: boolean } | null
  >(null);
  // Phase 7 manual flow behind "Choose the associations myself" (req 9.6).
  const [manualOpen, setManualOpen] = useState(preselected !== null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const pickErrorRef = useRef<HTMLParagraphElement>(null);
  const demoRef = useRef<HTMLElement>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  // Last outcome of a submit; null before the first one.
  const [result, setResult] = useState<LabBannerState | null>(null);
  const [pending, setPending] = useState(false);
  const [judgeCode, setJudgeCode] = useState("");
  const [codeStatus, setCodeStatus] = useState<"none" | "judge" | "invalid">("none");
  const [demo, setDemo] = useState<DemoCreature | null>(null);
  // Server detail for the limit_reached banner (includes the reset time).
  const [limitMessage, setLimitMessage] = useState<LocalizedMessage | undefined>();
  const [celebrate, setCelebrate] = useState(false);
  const claimCelebration = useOncePerSession("celebration");
  const busy = useRef(false);
  const demoVariant = useRef(0);
  const controller = useRef<AbortController | null>(null);

  // Remaining attempts are shown before any submit, and refreshed when the code
  // changes. The first request does not wait for the anonymous session
  // (requirement 1.4): without one, the server returns the allowance of a
  // fresh visitor, and the count is refreshed once a session exists in the
  // background (it may already have attempts if an old session was restored).
  // The first check (and the one right after restoring a stored code) runs at
  // once; checks after typing wait for a pause.
  const immediateCheck = useRef(true);
  const restoreTried = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let fired = false;
    async function load(): Promise<boolean | null> {
      const res = await fetch("/api/lab", { headers: judgeHeaders(judgeCode) });
      if (!res.ok) return null;
      const data = await res.json();
      if (cancelled) return null;
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      if (typeof data.limit === "number") setLimit(data.limit);
      const detail = bodyMessage(data);
      if (detail) setLimitMessage(detail);
      setCodeStatus(
        data.tier === "judge" ? "judge" : data.codeInvalid ? "invalid" : "none",
      );
      storeCode(data.tier === "judge" ? judgeCode.trim() : null);
      return data.session !== false;
    }
    const immediate = immediateCheck.current;
    immediateCheck.current = false;
    const timer = setTimeout(async () => {
      fired = true;
      // Restore a code accepted earlier in this tab; the state change runs
      // this effect again, which does the check with that code.
      if (!restoreTried.current) {
        restoreTried.current = true;
        const stored = judgeCode ? "" : readStoredCode();
        if (stored) {
          immediateCheck.current = true;
          setJudgeCode(stored);
          return;
        }
      }
      try {
        const hadSession = await load();
        if (hadSession !== false || cancelled) return;
        const session = await ensureSession();
        if (session.ok && !cancelled) await load();
      } catch {
        // The indicator keeps its last value (or its loading state).
      }
    }, immediate ? 0 : JUDGE_CODE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      // A check cancelled before it ran keeps its "run at once" turn (this
      // also covers the double effect run of React Strict Mode).
      if (!fired && immediate) immediateCheck.current = true;
    };
  }, [judgeCode]);

  function onJudgeCodeChange(value: string) {
    setJudgeCode(value);
  }

  const trimmedLength = topic.trim().length;
  // Same rule the server applies (trim, 1..280 characters, no links).
  const ideaCheck = validateIdea(topic);
  const topicValid = ideaCheck.ok;
  // Shown under the box once the visitor has typed something invalid.
  const ideaProblem =
    !ideaCheck.ok && topic.length > 0 ? tMessage(t, suggestError(ideaCheck.code)) : null;
  const selectionValid = selected.length === PAIR_SIZE;
  const outOfAttempts = remaining === 0;
  const busyAny = pending || suggesting || picking;
  const canSubmit =
    !busyAny && selectionValid && degreeId !== "" && topicValid && !outOfAttempts;
  const canSuggest = !busyAny && degreeId !== "" && topicValid && !outOfAttempts;

  // Focus moves to the results when a new set arrives, and to the pick error
  // or the picked demo creature when one appears.
  useEffect(() => {
    if (cards) resultsHeading.current?.focus();
  }, [cards]);
  useEffect(() => {
    if (pickMessage?.error) pickErrorRef.current?.focus();
  }, [pickMessage]);
  // Only a picked demo takes focus; the Phase 7 demo fallback keeps focus
  // where it was (the banner announces it).
  const focusDemo = useRef(false);
  useEffect(() => {
    if (demo && focusDemo.current) demoRef.current?.focus();
    focusDemo.current = false;
  }, [demo]);

  // "Suggest" (req 9.2 to 9.4). One press uses one attempt and returns 3
  // suggestions, shown side by side below. Running it again replaces them
  // (and uses a new attempt); picking never uses one (req 9.7).
  function onSuggest() {
    if (!canSuggest) return;
    setSuggestResult(null);
    setPickMessage(null);
    startSuggest(async () => {
      try {
        const session = await ensureSession();
        if (!session.ok) {
          setSuggestResult(suggestError("no_session"));
          return;
        }
        const res = await suggestAction({
          idea: topic.trim(),
          // Ignored by the server for a student persona.
          degreeId,
          // Compared on the server only; same code as the manual flow.
          judgeCode: judgeCode.trim() || undefined,
        });
        if (typeof res.remaining === "number") setRemaining(res.remaining);
        if (!res.ok && res.code === "limit_reached") setLimitMessage(res);
        // Suggestions unavailable: the manual flow is the way forward.
        if (!res.ok && res.code === "not_available") setManualOpen(true);
        if (res.ok) {
          setDemo(null);
          setCards(res);
          setCardsUsable(true);
        }
        setSuggestResult(res);
      } catch {
        setSuggestResult(suggestError("failed"));
      }
    });
  }

  // "Bring this one to life" (req 9.5, 9.10): the server publishes the pick
  // as Proposed and discards the other two; a demo set is shown, not saved.
  function onPick(index: number) {
    if (!cards || !cardsUsable || busyAny) return;
    const setId = cards.suggestionSetId;
    setPickMessage(null);
    setPickingIndex(index);
    startPick(async () => {
      try {
        const res = await pickAction({ suggestionSetId: setId, index });
        if (res.ok && res.published) {
          setPickMessage({ message: res, error: false });
          router.push(res.href);
          return;
        }
        if (res.ok) {
          setCards(null);
          focusDemo.current = true;
          setDemo(res.demo);
          setPickMessage({ message: res, error: false });
          return;
        }
        if (SET_GONE.includes(res.code)) setCardsUsable(false);
        if (res.code === "not_available") setManualOpen(true);
        setPickMessage({ message: res, error: true });
      } catch {
        setPickMessage({ message: { messageKey: "lab.pick.failed" }, error: true });
      } finally {
        setPickingIndex(null);
      }
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !canSubmit) return;
    busy.current = true;
    setPending(true);
    setResult(null);
    setDemo(null);
    const ctrl = new AbortController();
    controller.current = ctrl;
    try {
      // Creating needs a user: wait for the anonymous session only now (req 1.4).
      const session = await ensureSession();
      if (!session.ok) {
        setResult({ kind: "failed", message: { messageKey: "lab.server.clientNoSession" } });
        return;
      }
      const res = await fetch("/api/lab", {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json", ...judgeHeaders(judgeCode) },
        body: JSON.stringify({
          associationIds: selected,
          degreeId,
          topic: topic.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      const message = bodyMessage(data);
      const code = data.code ?? data.error;
      if (res.ok && data.status === "ok" && typeof data.href === "string") {
        setResult({ kind: "success", message, href: data.href });
        if (claimCelebration()) setCelebrate(true);
      } else if (isLabErrorCode(code)) {
        if (code === "limit_reached") setLimitMessage(message);
        setResult({ kind: "error", code, message });
        // Demo fallback (requirement 6.6): the server sends a pre-generated
        // creature; the bundled list covers an older or partial response.
        if (fallsBackToDemo(code)) setDemo(
            asDemo(data.demo) ??
              demoForForm({ idea: topic.trim(), degreeId, associationIds: selected, locale }),
          );
          demoVariant.current = 0;
      } else {
        setResult({ kind: "failed", message });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setResult({ kind: "cancelled" });
      } else {
        setResult({ kind: "network" });
      }
    } finally {
      controller.current = null;
      busy.current = false;
      setPending(false);
    }
  }

  // The banner is always shown (requirement 6.11): stitching while a request
  // runs, then the last outcome, else limit_reached when no attempts are
  // left, else the idle status banner.
  const banner: LabBannerState = pending
    ? { kind: "pending" }
    : (result ??
      (outOfAttempts
        ? { kind: "error", code: "limit_reached", message: limitMessage }
        : { kind: "idle" }));

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <p
        className={styles.attempts}
        role="status"
        aria-busy={remaining === null}
      >
        {remaining === null ? (
          <InlineSkeleton label={t("loading.attempts")} width="11em" />
        ) : limit !== null ? (
          t("lab.attemptsOf", { remaining, limit })
        ) : (
          t("lab.attempts", { remaining })
        )}
      </p>

      <label className={styles.field}>
        {t("lab.judgeCode")}
        <input
          type="password"
          name="judgeCode"
          autoComplete="off"
          value={judgeCode}
          onChange={(e) => onJudgeCodeChange(e.target.value)}
          disabled={pending}
        />
        {codeStatus === "judge" && (
          <span className={styles.hint}>{t("lab.judgeAccepted")}</span>
        )}
        {codeStatus === "invalid" && (
          <span className={styles.countBad}>{t("lab.judgeInvalid")}</span>
        )}
      </label>

      {/* Req 9.1: a student persona's degree is shown, never asked for. */}
      {studentDegree ? (
        <div className={styles.degreeRow}>
          <span className={styles.degreeLabel}>{t("lab.suggest.degreeLabel")}:</span>
          <DegreeChip
            icon={studentDegree.icon}
            code={studentDegree.code}
            color={studentDegree.color}
            name={studentDegree.name}
            decorative
          />
          <span>{studentDegree.name}</span>
          <span className={styles.hint}>{t("lab.suggest.degreeHint")}</span>
        </div>
      ) : (
        <>
          <p className={styles.hint}>{t("lab.suggest.pickPersonaHint")}</p>
          <DegreePicker
            degrees={degrees}
            selected={degreeId}
            onChange={setDegreeId}
            disabled={busyAny}
          />
        </>
      )}

      <div className={styles.field}>
        <label htmlFor={ideaId}>{t("lab.suggest.ideaLabel")}</label>
        <textarea
          id={ideaId}
          name="topic"
          rows={5}
          maxLength={IDEA_MAX}
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value);
            setSuggestResult(null);
          }}
          disabled={busyAny}
          placeholder={t("lab.suggest.ideaPlaceholder")}
          aria-describedby={`${counterId} ${suggestHelpId}`}
          aria-invalid={ideaProblem ? true : undefined}
          required
        />
        <span id={counterId} className={ideaProblem ? styles.countBad : styles.hint}>
          {trimmedLength}/{IDEA_MAX} {t("lab.suggest.counterSuffix")}
          {ideaProblem && <> · {ideaProblem}</>}
        </span>
      </div>

      <div className={styles.suggestRow}>
        <button
          type="button"
          className={styles.submit}
          onClick={onSuggest}
          disabled={!canSuggest}
          aria-describedby={suggestHelpId}
        >
          {suggesting ? t("lab.suggest.suggesting") : t("lab.suggest.suggest")}
        </button>
        <p id={suggestHelpId} className={styles.hint}>
          {t("lab.suggest.suggestHelp")}
        </p>
      </div>
      <p className={styles.suggestStatus} role="status">
        {suggestResult ? tMessage(t, suggestResult) : ""}
      </p>

      {suggesting && (
        <div className={styles.wide}>
          <SuggestStitching t={t} />
        </div>
      )}

      {cards && !suggesting && (
        <div className={styles.wide}>
          <SuggestionCards
            suggestions={cards.suggestions}
            source={cards.source}
            associations={associations}
            onPick={onPick}
            pickingIndex={pickingIndex}
            disabled={busyAny || !cardsUsable}
            headingRef={resultsHeading}
          />
        </div>
      )}

      {/* Pick outcome: errors take focus (role alert); success is a status. */}
      {pickMessage?.error ? (
        <p ref={pickErrorRef} tabIndex={-1} role="alert" className={styles.pickError}>
          {tMessage(t, pickMessage.message)}
        </p>
      ) : (
        <p role="status" className={styles.suggestStatus}>
          {pickMessage ? tMessage(t, pickMessage.message) : ""}
        </p>
      )}

      {(cards || demo) && !suggesting && (
        <div className={styles.suggestRow}>
          <button
            type="button"
            className={styles.secondary}
            onClick={onSuggest}
            disabled={!canSuggest}
            aria-describedby={discardHelpId}
          >
            {t("lab.pick.discard")}
          </button>
          <p id={discardHelpId} className={styles.hint}>
            {t("lab.pick.discardHelp")}
          </p>
        </div>
      )}

      {/* Phase 7 manual flow (req 9.6): pick 2 associations, one version,
          one attempt. A disclosure button keeps it out of the way. */}
      <div className={styles.manualToggle}>
        <button
          type="button"
          className={styles.secondary}
          aria-expanded={manualOpen}
          aria-controls={manualRegionId}
          onClick={() => setManualOpen((open) => !open)}
        >
          {manualOpen ? t("lab.pick.manualHide") : t("lab.pick.manualShow")}
        </button>
      </div>
      <section
        id={manualRegionId}
        className={styles.manual}
        aria-label={t("lab.suggest.manualHeading")}
        hidden={!manualOpen}
      >
        <p className={styles.hint}>{t("lab.suggest.manualHelp")}</p>
        <AssociationPicker
          associations={associations}
          selected={selected}
          onChange={setSelected}
          max={PAIR_SIZE}
          disabled={busyAny}
        />
        <PairSummary
          selected={selected
            .map((id) => associations.find((a) => a.id === id))
            .filter((a): a is Association => a !== undefined)}
          size={PAIR_SIZE}
          t={t}
        />
        <button type="submit" className={styles.submit} disabled={!canSubmit}>
          {pending ? t("lab.winks.stitching") : t("lab.create")}
        </button>
      </section>
      {/* While the lab generates, the selected badges are stitched together
          (requirement 8.4); static final composition with reduced motion. */}
      {pending && <StitchingAnimation associationIds={selected} t={t} />}
      <LabBanner
        state={banner}
        canRetry={canSubmit}
        demoShown={demo !== null}
        onDemo={() => {
          demoVariant.current += 1;
          setDemo((d) =>
            demoForForm(
              { idea: topic.trim(), degreeId, associationIds: selected, locale },
              demoVariant.current,
              d?.id,
            ),
          );
        }}
        onCancel={() => controller.current?.abort()}
        t={t}
      />
      {celebrate && result?.kind === "success" && (
        <CelebrationMessage kind="saved" onDismiss={() => setCelebrate(false)} />
      )}
      {demo && (
        <article
          ref={demoRef}
          tabIndex={-1}
          className={styles.demo}
          aria-label={t("demo.label")}
        >
          <p className={styles.demoLabel}>
            <span className={styles.demoTag}>{t("demo.tag")}</span> {t("demo.label")}
          </p>
          <Creature
            id={demo.id}
            associationIds={demo.associationIds}
            name={demo.title}
            size={96}
            t={t}
          />
          <h3 className={styles.demoTitle}>{demo.title}</h3>
          <p>{demo.summary}</p>
          {demo.twist && <p><strong>{t("lab.demoTwist")}</strong> {demo.twist}</p>}
          {demo.fromYourIdea && <p>{demo.fromYourIdea}</p>}
          {demo.contributions?.length > 0 && (
            <ul>
              {demo.contributions.map((c) => (
                <li key={c.associationId}>{c.role}</li>
              ))}
            </ul>
          )}
          <p className={styles.hint}>
            {t("lab.demoFacts", { format: demo.format, topic: demo.topic })}
          </p>
        </article>
      )}
    </form>
  );
}
