"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import styles from "./LinkAssociationForm.module.css";

type Option = { id: string; displayName: string };

export default function LinkAssociationForm({
  associations,
}: {
  associations: Option[];
}) {
  const router = useRouter();
  const [associationId, setAssociationId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    if (!associationId) {
      setError("Choose an association.");
      return;
    }
    if (!code.trim()) {
      setError("Enter your invite code.");
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);

    try {
      const { data, error: rpcError } = await createClient().rpc("link_author", {
        code: code.trim(),
        association_id: associationId,
      });
      if (rpcError) {
        setError("Could not link the association. Please try again.");
        return;
      }
      if (data !== true) {
        setError(
          "That invite code is not valid for this association. Check the code and the association, then try again.",
        );
        return;
      }
      setCode("");
      router.refresh();
    } catch {
      setError("Could not link the association. Please try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <label className={styles.field}>
        Association
        <select
          name="association"
          value={associationId}
          onChange={(e) => setAssociationId(e.target.value)}
          disabled={pending}
          required
        >
          <option value="">Select an association…</option>
          {associations.map((a) => (
            <option key={a.id} value={a.id}>
              {a.displayName}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Invite code
        <input
          type="password"
          name="code"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={pending}
          required
        />
      </label>
      <button type="submit" className={styles.submit} disabled={pending}>
        {pending ? "Linking…" : "Link association"}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </form>
  );
}
