import type { CSSProperties, ReactNode } from "react";
// Relative import so Vitest (no path aliases configured) can load this module.
import type { Translate } from "../../lib/i18n/format";
import styles from "./Skeleton.module.css";

// Skeleton loading states (requirement 1.8). No hooks, so these render in
// Server Components (Suspense fallbacks) and Client Components alike.
// Each region is aria-busy, exposes one visually hidden label to screen
// readers and hides its decorative blocks. Sizes mirror the completed UI.

type BlockProps = {
  width?: string;
  height?: string;
  radius?: string;
  round?: boolean;
  inline?: boolean;
  className?: string;
};

/** One decorative placeholder bar or box. */
export function SkeletonBlock({
  width,
  height,
  radius,
  round = false,
  inline = false,
  className,
}: BlockProps) {
  const style = {
    ...(width && { "--sk-w": width }),
    ...(height && { "--sk-h": height }),
    ...(radius && { "--sk-r": radius }),
  } as CSSProperties;
  const classes = [
    styles.block,
    inline && styles.inline,
    round && styles.round,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <span aria-hidden="true" className={classes} style={style} />;
}

/** Wraps a skeleton layout: busy region, hidden label, decorative children. */
export function SkeletonRegion({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.region} aria-busy="true">
      <span className={styles.sr} role="status">
        {label}
      </span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

/** Inline placeholder inside a text line; keeps the line's height. */
export function InlineSkeleton({
  label,
  width = "12em",
}: {
  label: string;
  width?: string;
}) {
  return (
    <>
      <span className={styles.sr}>{label}</span>
      <SkeletonBlock inline width={width} height="1em" />
    </>
  );
}

function CreatureCardSkeleton() {
  return (
    <li className={styles.card}>
      <div className={styles.cardSprite}>
        <SkeletonBlock width="64px" height="64px" radius="6px" />
      </div>
      <p className={styles.cardTitle}>
        <SkeletonBlock width="65%" height="1.1rem" />
      </p>
      <p className={styles.cardMeta}>
        <SkeletonBlock width="45%" height="0.9rem" />
      </p>
      <div className={styles.cardBadges}>
        <SkeletonBlock width="2rem" height="2rem" round />
        <SkeletonBlock width="2rem" height="2rem" round />
      </div>
      <div className={styles.cardStepper}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={styles.row}>
            <SkeletonBlock width="1.35rem" height="1.35rem" round />
            <SkeletonBlock width="3.5rem" height="0.8rem" />
          </div>
        ))}
      </div>
      <div className={styles.cardFooter}>
        <SkeletonBlock width="5.5rem" height="2rem" round />
      </div>
    </li>
  );
}

/** Degree page: heading plus a grid of creature cards. */
//
// The page skeletons are Suspense fallbacks of the static shell, so their
// parents pass the English t() (STATIC_T) unless the language is known.
export function FeedSkeleton({ count = 3, t }: { count?: number; t: Translate }) {
  return (
    <SkeletonRegion label={t("loading.feed")}>
      <div className={styles.h1}>
        <SkeletonBlock width="16rem" height="1.2em" />
      </div>
      <ul className={styles.feed}>
        {Array.from({ length: count }, (_, i) => (
          <CreatureCardSkeleton key={i} />
        ))}
      </ul>
    </SkeletonRegion>
  );
}

/** Creature detail page: sprite, title, meta, stepper, summary, actions. */
export function CreatureDetailSkeleton({ t }: { t: Translate }) {
  return (
    <SkeletonRegion label={t("loading.creature")}>
      <SkeletonBlock width="160px" height="160px" radius="8px" />
      <div className={styles.h1}>
        <SkeletonBlock width="60%" height="1.2em" />
      </div>
      <div className={styles.row}>
        <SkeletonBlock width="10rem" height="1rem" />
        <SkeletonBlock width="4.5rem" height="1.4rem" round />
      </div>
      <div className={styles.stepper}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={styles.row}>
            <SkeletonBlock width="1.75rem" height="1.75rem" round />
            <SkeletonBlock width="4.5rem" height="1rem" />
          </div>
        ))}
      </div>
      <div className={`${styles.line} ${styles.stack}`}>
        <SkeletonBlock width="100%" height="1rem" />
        <SkeletonBlock width="85%" height="1rem" />
      </div>
      <div className={styles.row}>
        <SkeletonBlock width="5.5rem" height="2rem" round />
        <SkeletonBlock width="5.5rem" height="2rem" round />
      </div>
      <div className={styles.h2}>
        <SkeletonBlock width="10rem" height="1.2em" />
      </div>
      <div className={styles.stack}>
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className={styles.row}>
            <SkeletonBlock width="2.5rem" height="2.5rem" round />
            <SkeletonBlock width="12rem" height="1rem" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

/** Author panel (below its static heading): memberships, form, creatures. */
export function AuthorPanelSkeleton({ t }: { t: Translate }) {
  return (
    <SkeletonRegion label={t("loading.panel")}>
      <div className={styles.line}>
        <SkeletonBlock width="18rem" height="1rem" />
      </div>
      <div className={styles.form}>
        <SkeletonBlock width="8rem" height="0.9rem" />
        <SkeletonBlock width="100%" height="2.2rem" radius="6px" />
        <SkeletonBlock width="8rem" height="0.9rem" />
        <SkeletonBlock width="100%" height="2.2rem" radius="6px" />
        <SkeletonBlock width="9rem" height="2rem" round />
      </div>
      <div className={styles.h2}>
        <SkeletonBlock width="20rem" height="1.2em" />
      </div>
      <ul className={styles.authorGrid}>
        {Array.from({ length: 3 }, (_, i) => (
          <li key={i} className={`${styles.card} ${styles.authorCard}`}>
            <SkeletonBlock width="64px" height="64px" radius="6px" />
            <SkeletonBlock width="60%" height="1.1rem" />
            <SkeletonBlock width="80%" height="0.9rem" />
            <SkeletonBlock width="8rem" height="1.4rem" round />
            <div className={styles.cardStepper}>
              {Array.from({ length: 4 }, (_, j) => (
                <div key={j} className={styles.row}>
                  <SkeletonBlock width="1.35rem" height="1.35rem" round />
                  <SkeletonBlock width="3.5rem" height="0.8rem" />
                </div>
              ))}
            </div>
            <div className={styles.row}>
              <SkeletonBlock width="1.6rem" height="1.6rem" round />
              <SkeletonBlock width="9rem" height="1rem" />
            </div>
            <div className={styles.row}>
              <SkeletonBlock width="1.6rem" height="1.6rem" round />
              <SkeletonBlock width="9rem" height="1rem" />
            </div>
          </li>
        ))}
      </ul>
    </SkeletonRegion>
  );
}
