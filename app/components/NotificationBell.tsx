"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLocale, useT } from "./I18nProvider";
import styles from "./NotificationBell.module.css";

type Notification = {
  id: string;
  creature_id: string | null;
  message: string;
  read: boolean;
  created_at: string;
};

// Header bell: unread count plus a dropdown of the signed-in user's
// notifications. RLS limits rows to the current user. Opening the list
// marks everything read.
export default function NotificationBell() {
  const t = useT();
  const locale = useLocale();
  const [items, setItems] = useState<Notification[]>([]);
  const [hasSession, setHasSession] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setHasSession(false);
        return;
      }
      setHasSession(true);
      const { data, error: err } = await supabase
        .from("notifications")
        .select("id, creature_id, message, read, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      if (err) throw err;
      setItems((data ?? []) as Notification[]);
      setError(false);
    } catch (err) {
      console.error("Loading notifications failed:", err);
      setError(true);
    }
  }, []);

  useEffect(() => {
    // onAuthStateChange fires INITIAL_SESSION on subscribe, so this also
    // performs the first load and reloads after anonymous sign-in.
    let unsubscribe: (() => void) | undefined;
    try {
      const { data } = createClient().auth.onAuthStateChange(() => {
        void load();
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch (err) {
      console.error("Auth listener failed:", err);
    }
    return () => unsubscribe?.();
  }, [load]);

  const unread = items.filter((n) => !n.read).length;

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    await load(); // refresh before marking read
    try {
      const { error: err } = await createClient()
        .from("notifications")
        .update({ read: true })
        .eq("read", false);
      if (err) throw err;
      // Keep the badge cleared; items stay listed.
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error("Marking notifications read failed:", err);
    }
  }

  if (!hasSession) return null;

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        aria-label={t("notifications.button", { count: unread })}
        aria-expanded={open}
        onClick={toggle}
      >
        <span aria-hidden="true">🔔</span>
        {unread > 0 && <span className={styles.badge}>{unread}</span>}
      </button>
      {open && (
        <div className={styles.dropdown} role="region" aria-label={t("notifications.label")}>
          {error ? (
            <p className={styles.empty}>{t("notifications.failed")}</p>
          ) : items.length === 0 ? (
            <p className={styles.empty}>{t("empty.notifications")}</p>
          ) : (
            <ul className={styles.list}>
              {items.map((n) => (
                <li key={n.id} className={styles.item}>
                  {n.creature_id ? (
                    <Link
                      href={`/creatures/${n.creature_id}`}
                      onClick={() => setOpen(false)}
                    >
                      {n.message}
                    </Link>
                  ) : (
                    <span>{n.message}</span>
                  )}
                  <time className={styles.time} dateTime={n.created_at}>
                    {new Date(n.created_at).toLocaleString(locale === "es" ? "es-ES" : "en-GB")}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
