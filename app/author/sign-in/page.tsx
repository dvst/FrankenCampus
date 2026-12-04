"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { AUTHOR_CRUMB, HOME_CRUMB, SIGN_IN_CRUMB } from "@/lib/nav";
import { createClient } from "@/lib/supabase/client";
import { sessionSettled } from "@/lib/supabase/ensure-session";
import { useT } from "@/app/components/I18nProvider";
import styles from "./page.module.css";

export default function AuthorSignInPage() {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    if (!email.trim() || !password) {
      setError(t("signIn.missing"));
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);

    try {
      // A background anonymous sign-in started on another page must finish
      // first, so it can never land after (and replace) the author session.
      await sessionSettled();
      const { error: signInError } = await createClient().auth.signInWithPassword(
        { email: email.trim(), password },
      );
      if (signInError) {
        setError(
          signInError.status === 400 ? t("signIn.wrong") : t("signIn.failed"),
        );
        return;
      }
      router.push("/author");
      router.refresh();
    } catch {
      setError(t("signIn.failed"));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, AUTHOR_CRUMB, SIGN_IN_CRUMB]} t={t} />
      <h1>{t("signIn.heading")}</h1>
      <p className={styles.hint}>{t("signIn.hint")}</p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.field}>
          {t("signIn.email")}
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={pending}
            required
          />
        </label>
        <label className={styles.field}>
          {t("signIn.password")}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
            required
          />
        </label>
        <button type="submit" className={styles.submit} disabled={pending}>
          {pending ? t("loading.signInButton") : t("signIn.submit")}
        </button>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </form>
    </>
  );
}
