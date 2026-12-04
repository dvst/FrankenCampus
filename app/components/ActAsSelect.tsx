"use client";

import { useId, useState, useTransition } from "react";
import { actAs } from "../actions/act-as";
import { ACT_AS_COPY } from "../../lib/copy";
import styles from "./ActAsSelect.module.css";

export type ActAsOption = { id: string; name: string };

// "Act as" role switcher (Phase 7, requirement 1.1, 1.2). A native <select>, so
// it is keyboard operable and announced by screen readers without extra code.
// Picking a role calls the actAs Server Action inside a transition; the page is
// rendered again by the server, and the select is disabled while it switches.
// The role itself is enforced on the server, never by this control.
export default function ActAsSelect({
  value,
  options,
  disabled = false,
}: {
  /** "student" or the id of the association the visitor acts as. */
  value: string;
  options: readonly ActAsOption[];
  disabled?: boolean;
}) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onChange(next: string) {
    setError(null);
    startTransition(async () => {
      const result = await actAs(next);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className={styles.wrap}>
      <label htmlFor={id} className={styles.label}>
        {ACT_AS_COPY.label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        disabled={disabled || pending}
        aria-busy={pending}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="student">{ACT_AS_COPY.student}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {ACT_AS_COPY.authorPrefix}
            {o.name}
          </option>
        ))}
      </select>
      <span className={styles.status} role="status">
        {pending ? (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            {ACT_AS_COPY.switching}
          </>
        ) : null}
      </span>
      {error && (
        <span id={`${id}-error`} role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}
