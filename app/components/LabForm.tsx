"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ensureSession } from "@/lib/supabase/ensure-session";
import {
  MAX_ASSOCIATIONS,
  MIN_ASSOCIATIONS,
  TOPIC_MAX,
  TOPIC_MIN,
} from "@/lib/lab";
import { pickDemoCreature, type DemoCreature } from "@/lib/demo-creatures";
import CreatureSprite from "./CreatureSprite";
import CelebrationMessage from "./CelebrationMessage";
import { InlineSkeleton } from "./Skeleton";
import { useOncePerSession } from "./useOncePerSession";
import styles from "./LabForm.module.css";

type AssociationOption = { id: string; name: string };
type DegreeOption = { id: string; name: string };

type Result =
  | { kind: "ok"; message: string; href: string }
  | { kind: "info"; message: string }
  | { kind: "limit"; message: string }
  | { kind: "error"; message: string }
  | { kind: "network" }
  | { kind: "cancelled" }
  | { kind: "unavailable"; message: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";
const LIMIT_MESSAGE = "The lab is resting for today. Try demo mode meanwhile.";
const NO_SESSION_MESSAGE =
  "The lab couldn't start your session. Reload the page and try again.";

function judgeHeaders(code: string): Record<string, string> {
  const trimmed = code.trim();
  return trimmed ? { "x-judge-code": trimmed } : {};
}

export default function LabForm({
  associations,
  degrees,
}: {
  associations: AssociationOption[];
  degrees: DegreeOption[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [degreeId, setDegreeId] = useState("");
  const [topic, setTopic] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  const [judgeCode, setJudgeCode] = useState("");
  const [codeStatus, setCodeStatus] = useState<"none" | "judge" | "invalid">("none");
  const [demo, setDemo] = useState<DemoCreature | null>(null);
  const [limitMessage, setLimitMessage] = useState(LIMIT_MESSAGE);
  const [celebrate, setCelebrate] = useState(false);
  const claimCelebration = useOncePerSession("celebration");
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);

  // Remaining attempts are shown before any submit, and refreshed when the code
  // changes. The first request does not wait for the anonymous session
  // (requirement 1.4): without one, the server returns the allowance of a
  // fresh visitor, and the count is refreshed once a session exists in the
  // background (it may already have attempts if an old session was restored).
  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<boolean | null> {
      const res = await fetch("/api/lab", { headers: judgeHeaders(judgeCode) });
      if (!res.ok) return null;
      const data = await res.json();
      if (cancelled) return null;
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      if (typeof data.limit === "number") setLimit(data.limit);
      if (typeof data.message === "string" && data.message) {
        setLimitMessage(data.message);
      }
      setCodeStatus(
        data.tier === "judge" ? "judge" : data.codeInvalid ? "invalid" : "none",
      );
      return data.session !== false;
    }
    (async () => {
      try {
        const hadSession = await load();
        if (hadSession !== false || cancelled) return;
        const session = await ensureSession();
        if (session.ok && !cancelled) await load();
      } catch {
        // The indicator keeps its last value (or its loading state).
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [judgeCode]);

  function onJudgeCodeChange(value: string) {
    setJudgeCode(value);
  }

  const trimmedLength = topic.trim().length;
  const topicValid = trimmedLength >= TOPIC_MIN && trimmedLength <= TOPIC_MAX;
  const selectionValid =
    selected.length >= MIN_ASSOCIATIONS && selected.length <= MAX_ASSOCIATIONS;
  const outOfAttempts = remaining === 0;
  const canSubmit =
    !pending && selectionValid && degreeId !== "" && topicValid && !outOfAttempts;

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= MAX_ASSOCIATIONS
          ? prev
          : [...prev, id],
    );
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
        setResult({ kind: "error", message: NO_SESSION_MESSAGE });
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
      const message =
        typeof data.message === "string" && data.message
          ? data.message
          : GENERIC_ERROR;
      if (res.status === 429 || data.status === "limit") {
        setLimitMessage(message || LIMIT_MESSAGE);
        setResult({ kind: "limit", message: message || LIMIT_MESSAGE });
      } else if (res.ok && data.status === "ok" && typeof data.href === "string") {
        setResult({ kind: "ok", message, href: data.href });
        if (claimCelebration()) setCelebrate(true);
      } else if (res.ok && data.status === "rejected") {
        setResult({ kind: "info", message });
      } else if (data.error === "model_unavailable") {
        setDemo(null);
        setResult({ kind: "unavailable", message });
      } else {
        setResult({ kind: "error", message });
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

  const demoButton = (
    <div className={styles.bannerActions}>
      <button
        type="button"
        className={styles.secondary}
        onClick={() => setDemo((d) => pickDemoCreature(d?.id))}
      >
        Try demo mode
      </button>
    </div>
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <p
        className={styles.attempts}
        role="status"
        aria-busy={remaining === null}
      >
        {remaining === null ? (
          <InlineSkeleton label="Checking your remaining attempts…" width="11em" />
        ) : (
          `Attempts left today: ${remaining}${limit !== null ? ` of ${limit}` : ""}`
        )}
      </p>
      {outOfAttempts && result?.kind !== "limit" && (
        <div className={styles.banner} role="status">
          <p className={styles.bannerTitle}>
            <span aria-hidden="true">🌙</span> {limitMessage}
          </p>
          {demoButton}
        </div>
      )}

      <label className={styles.field}>
        Judge code (optional)
        <input
          type="password"
          name="judgeCode"
          autoComplete="off"
          value={judgeCode}
          onChange={(e) => onJudgeCodeChange(e.target.value)}
          disabled={pending}
        />
        {codeStatus === "judge" && (
          <span className={styles.hint}>Judge code accepted.</span>
        )}
        {codeStatus === "invalid" && (
          <span className={styles.countBad}>That code is not valid.</span>
        )}
      </label>

      <fieldset className={styles.fieldset} disabled={pending}>
        <legend>
          Associations ({MIN_ASSOCIATIONS} to {MAX_ASSOCIATIONS})
        </legend>
        {associations.map((a) => {
          const checked = selected.includes(a.id);
          const locked = !checked && selected.length >= MAX_ASSOCIATIONS;
          return (
            <label key={a.id} className={styles.option}>
              <input
                type="checkbox"
                name="associations"
                value={a.id}
                checked={checked}
                disabled={locked}
                onChange={() => toggle(a.id)}
              />
              {a.name}
            </label>
          );
        })}
        <p className={styles.hint}>
          {selected.length} selected
          {!selectionValid && selected.length > 0
            ? `. Choose at least ${MIN_ASSOCIATIONS}.`
            : ""}
        </p>
      </fieldset>

      <label className={styles.field}>
        Degree
        <select
          name="degree"
          value={degreeId}
          onChange={(e) => setDegreeId(e.target.value)}
          disabled={pending}
          required
        >
          <option value="">Select a degree…</option>
          {degrees.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <label className={styles.field}>
        Topic
        <textarea
          name="topic"
          rows={5}
          maxLength={TOPIC_MAX}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          disabled={pending}
          placeholder="Describe what you want to practise"
          required
        />
        <span
          className={topic.length > 0 && !topicValid ? styles.countBad : styles.hint}
        >
          {trimmedLength}/{TOPIC_MAX} characters (min {TOPIC_MIN})
        </span>
      </label>

      <button type="submit" className={styles.submit} disabled={!canSubmit}>
        {pending ? "Stitching…" : "Create creature"}
      </button>
      {pending && (
        <div className={styles.thinking} role="status">
          <span aria-hidden="true">🧪</span> Stitching your creature...{" "}
          <button
            type="button"
            className={styles.secondary}
            onClick={() => controller.current?.abort()}
          >
            Cancel
          </button>
        </div>
      )}

      {result?.kind === "ok" && (
        <p role="status" className={styles.success}>
          {result.message}{" "}
          <Link href={result.href}>See your creature</Link>
        </p>
      )}
      {celebrate && result?.kind === "ok" && (
        <CelebrationMessage kind="saved" onDismiss={() => setCelebrate(false)} />
      )}
      {result?.kind === "limit" && (
        <div role="status" className={styles.banner}>
          <p className={styles.bannerTitle}>
            <span aria-hidden="true">🌙</span> {result.message}
          </p>
          {demoButton}
        </div>
      )}
      {result?.kind === "cancelled" && (
        <p role="status" className={styles.info}>
          Cancelled. Nothing was saved to the graveyard.
        </p>
      )}
      {result?.kind === "network" && (
        <div role="alert" className={styles.banner}>
          <p className={styles.bannerTitle}>
            <span aria-hidden="true">🪦</span> The graveyard is unreachable
          </p>
          <p className={styles.bannerText}>
            We could not reach the lab. Check your connection and try again.
          </p>
          <div className={styles.bannerActions}>
            <button type="submit" className={styles.submit} disabled={!canSubmit}>
              Retry
            </button>
          </div>
        </div>
      )}
      {result?.kind === "info" && (
        <p role="status" className={styles.info}>
          {result.message}
        </p>
      )}
      {result?.kind === "unavailable" && (
        <div role="alert" className={styles.banner}>
          <p className={styles.bannerTitle}>Amazon Bedrock is unavailable</p>
          <p className={styles.bannerText}>{result.message}</p>
          <div className={styles.bannerActions}>
            <button
              type="submit"
              className={styles.submit}
              disabled={!canSubmit}
            >
              Retry
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => setDemo((d) => pickDemoCreature(d?.id))}
            >
              Try demo mode
            </button>
          </div>
        </div>
      )}
      {demo && (
        <article className={styles.demo} aria-label="Example creature">
          <p className={styles.demoLabel}>Example creature (demo mode, not saved)</p>
          <CreatureSprite id={demo.id} associationIds={[]} title={demo.title} size={96} />
          <h3 className={styles.demoTitle}>{demo.title}</h3>
          <p>{demo.summary}</p>
          <p className={styles.hint}>
            Format: {demo.format} · Topic: {demo.topic}
          </p>
        </article>
      )}
      {result?.kind === "error" && (
        <p role="alert" className={styles.error}>
          {result.message}
        </p>
      )}
    </form>
  );
}
