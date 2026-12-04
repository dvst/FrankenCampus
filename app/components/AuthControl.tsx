"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { resetDemoIdentity, signOut } from "../actions/auth";
import { useT } from "./I18nProvider";
import type { SessionKind } from "../../lib/auth-state";
import styles from "./AuthControl.module.css";

// "Sign in" or "Log out" in the top bar (Phase 7, requirement 4). A user with
// a real session logs out in one click. For an anonymous session the button
// first opens a small confirmation that explains what happens to the votes
// (requirement 4.3). Escape or Cancel closes it and returns focus to the button.
export default function AuthControl({
  kind,
  accountsEnabled = false,
}: {
  kind: SessionKind;
  /** ENABLE_ACCOUNTS, decided on the server. False shows "Reset my demo identity". */
  accountsEnabled?: boolean;
}) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  if (!accountsEnabled) {
    return (
      <div
        className={styles.wrap}
        onKeyDown={(e) => {
          if (e.key === "Escape" && confirming) close();
        }}
      >
        <button
          ref={buttonRef}
          type="button"
          className={styles.button}
          aria-expanded={confirming}
          onClick={() => setConfirming((v) => !v)}
        >
          {t("resetIdentity.button")}
        </button>
        {confirming && (
          <form
            action={resetDemoIdentity}
            role="alertdialog"
            aria-labelledby={titleId}
            aria-describedby={bodyId}
            className={styles.panel}
          >
            <p id={titleId} className={styles.title}>
              {t("resetIdentity.title")}
            </p>
            <p id={bodyId} className={styles.body}>
              {t("resetIdentity.body")}
            </p>
            <div className={styles.actions}>
              <button ref={confirmRef} type="submit" className={styles.button}>
                {t("resetIdentity.confirm")}
              </button>
              <button type="button" className={styles.button} onClick={close}>
                {t("auth.cancel")}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  if (kind === "none") {
    return (
      <Link href="/author/sign-in" className={styles.button}>
        {t("auth.signIn")}
      </Link>
    );
  }

  if (kind === "user") {
    return (
      <form action={signOut}>
        <button type="submit" className={styles.button}>
          {t("auth.logOut")}
        </button>
      </form>
    );
  }

  function close() {
    setConfirming(false);
    buttonRef.current?.focus();
  }

  return (
    <div
      className={styles.wrap}
      onKeyDown={(e) => {
        if (e.key === "Escape" && confirming) close();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={confirming}
        onClick={() => setConfirming((v) => !v)}
      >
        {t("auth.logOut")}
      </button>
      {confirming && (
        <form
          action={signOut}
          role="alertdialog"
          aria-labelledby={titleId}
          aria-describedby={bodyId}
          className={styles.panel}
        >
          <p id={titleId} className={styles.title}>
            {t("auth.anonymousTitle")}
          </p>
          <p id={bodyId} className={styles.body}>
            {t("auth.anonymousBody")}
          </p>
          <div className={styles.actions}>
            <button ref={confirmRef} type="submit" className={styles.button}>
              {t("auth.anonymousConfirm")}
            </button>
            <button type="button" className={styles.button} onClick={close}>
              {t("auth.cancel")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
