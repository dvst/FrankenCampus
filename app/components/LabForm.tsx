"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sessionReady } from "./SessionBootstrap";
import {
  MAX_ASSOCIATIONS,
  MIN_ASSOCIATIONS,
  TOPIC_MAX,
  TOPIC_MIN,
} from "@/lib/lab";
import styles from "./LabForm.module.css";

type AssociationOption = { id: string; displayName: string };
type DegreeOption = { id: string; name: string };

type Result =
  | { kind: "ok"; message: string; href: string }
  | { kind: "info"; message: string }
  | { kind: "error"; message: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";
const LIMIT_MESSAGE = "Your lab needs to recharge. Come back tomorrow.";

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
  const busy = useRef(false);

  // Remaining attempts are shown before any submit.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await sessionReady();
        const res = await fetch("/api/lab");
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (typeof data.remaining === "number") setRemaining(data.remaining);
        if (typeof data.limit === "number") setLimit(data.limit);
      } catch {
        // The indicator stays in its loading state.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
    try {
      await sessionReady();
      const res = await fetch("/api/lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
        setResult({ kind: "info", message: message || LIMIT_MESSAGE });
      } else if (res.ok && data.status === "ok" && typeof data.href === "string") {
        setResult({ kind: "ok", message, href: data.href });
      } else if (res.ok && data.status === "rejected") {
        setResult({ kind: "info", message });
      } else {
        setResult({ kind: "error", message });
      }
    } catch {
      setResult({ kind: "error", message: GENERIC_ERROR });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <p className={styles.attempts} role="status">
        {remaining === null
          ? "Checking your remaining attempts…"
          : `Attempts left today: ${remaining}${limit !== null ? ` of ${limit}` : ""}`}
      </p>
      {outOfAttempts && <p className={styles.info}>{LIMIT_MESSAGE}</p>}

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
              {a.displayName}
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

      {result?.kind === "ok" && (
        <p role="status" className={styles.success}>
          {result.message}{" "}
          <Link href={result.href}>See your creature</Link>
        </p>
      )}
      {result?.kind === "info" && (
        <p role="status" className={styles.info}>
          {result.message}
        </p>
      )}
      {result?.kind === "error" && (
        <p role="alert" className={styles.error}>
          {result.message}
        </p>
      )}
    </form>
  );
}
