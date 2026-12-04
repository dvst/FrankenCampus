"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useT } from "./I18nProvider";
import styles from "./LinkAssociationForm.module.css";

type Option = { id: string; name: string };

export default function LinkAssociationForm({
  associations,
}: {
  associations: Option[];
}) {
  const t = useT();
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
      setError(t("link.missingAssociation"));
      return;
    }
    if (!code.trim()) {
      setError(t("link.missingCode"));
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
        setError(t("link.failed"));
        return;
      }
      if (data !== true) {
        setError(t("link.invalidCode"));
        return;
      }
      setCode("");
      router.refresh();
    } catch {
      setError(t("link.failed"));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <label className={styles.field}>
        {t("link.association")}
        <select
          name="association"
          value={associationId}
          onChange={(e) => setAssociationId(e.target.value)}
          disabled={pending}
          required
        >
          <option value="">{t("link.select")}</option>
          {associations.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        {t("link.code")}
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
        {pending ? t("loading.linkButton") : t("link.submit")}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </form>
  );
}
