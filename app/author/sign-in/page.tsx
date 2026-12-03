"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { AUTHOR_CRUMB, HOME_CRUMB } from "@/lib/nav";
import { createClient } from "@/lib/supabase/client";
import { sessionSettled } from "@/lib/supabase/ensure-session";
import { LOADING_COPY, SIGN_IN_COPY } from "@/lib/copy";
import styles from "./page.module.css";

export default function AuthorSignInPage() {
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
      setError(SIGN_IN_COPY.missing);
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
          signInError.status === 400
            ? SIGN_IN_COPY.wrong
            : SIGN_IN_COPY.failed,
        );
        return;
      }
      router.push("/author");
      router.refresh();
    } catch {
      setError(SIGN_IN_COPY.failed);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <Breadcrumbs items={[HOME_CRUMB, AUTHOR_CRUMB, { label: "Sign in" }]} />
      <h1>Author sign-in</h1>
      <p className={styles.hint}>
        Sign in with the email and password of your association account.
      </p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.field}>
          Email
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
          Password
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
          {pending ? LOADING_COPY.signInButton : "Sign in"}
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
