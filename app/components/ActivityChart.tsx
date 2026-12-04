"use client";

import { useId, useState } from "react";
import {
  EVENT_KINDS,
  type ActivitySeries,
  type ActivitySource,
  type Granularity,
} from "@/lib/association-stats";
import { plural, type MessageKey, type Translate } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/config";
import { useLocale, useT } from "./I18nProvider";
import styles from "./AssociationProfile.module.css";

// "Stitching activity" on the association page (Phase 8, requirement 12.1,
// 12.2): a dot matrix with one column per week (or month) of the last 8 and
// one dot per creature event, coloured by the stage reached. The SVG is
// decorative for screen readers; the same numbers are in a visually hidden
// table, and the total and change are plain text. The Week/Month toggle is a
// pair of pressed buttons; both series are computed on the server.

/** Dots drawn per column; more are summed up as "+n" above the column. */
export const MAX_DOTS = 10;
const DOT = 14;
const COLUMN = 30;
const TOP = 16;
const LABEL = 18;

function columnLabel(start: string, granularity: Granularity, locale: Locale): string {
  const format: Intl.DateTimeFormatOptions =
    granularity === "week"
      ? { day: "numeric", month: "short", timeZone: "UTC" }
      : { month: "short", timeZone: "UTC" };
  return new Intl.DateTimeFormat(locale, format).format(new Date(start));
}

function statusName(kind: string, t: Translate): string {
  return t(`status.${kind}.label` as MessageKey);
}

function changeText(series: ActivitySeries, t: Translate): string {
  if (series.changePct === null) return t(`associationPage.activity.noPrevious.${series.granularity}`);
  const sign = series.changePct > 0 ? "+" : "";
  return t(`associationPage.activity.change.${series.granularity}`, {
    change: `${sign}${series.changePct}`,
  });
}

export function DotMatrix({ series, t, locale }: { series: ActivitySeries; t: Translate; locale: Locale }) {
  const width = series.buckets.length * COLUMN;
  const height = TOP + MAX_DOTS * DOT + LABEL;
  return (
    <svg
      className={styles.matrix}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      {series.buckets.map((bucket, col) => {
        const kinds = EVENT_KINDS.flatMap((kind) =>
          Array.from({ length: bucket.counts[kind] }, () => kind),
        );
        const shown = kinds.slice(0, MAX_DOTS);
        const cx = col * COLUMN + COLUMN / 2;
        return (
          <g key={bucket.start}>
            {Array.from({ length: MAX_DOTS }, (_, row) => (
              <circle
                key={`empty-${row}`}
                className={styles.dotEmpty}
                cx={cx}
                cy={TOP + (MAX_DOTS - row - 0.5) * DOT}
                r={DOT / 2 - 2.5}
              />
            ))}
            {shown.map((kind, row) => (
              <circle
                key={`${kind}-${row}`}
                className={`${styles.dot} ${styles[`dot-${kind}`]}`}
                cx={cx}
                cy={TOP + (MAX_DOTS - row - 0.5) * DOT}
                r={DOT / 2 - 1.5}
              />
            ))}
            {kinds.length > MAX_DOTS && (
              <text className={styles.matrixText} x={cx} y={TOP - 4} textAnchor="middle">
                {t("associationPage.activity.more", { count: kinds.length - MAX_DOTS })}
              </text>
            )}
            <text
              className={styles.matrixText}
              x={cx}
              y={height - 4}
              textAnchor="middle"
            >
              {columnLabel(bucket.start, series.granularity, locale)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ActivityChart({
  week,
  month,
  source,
}: {
  week: ActivitySeries;
  month: ActivitySeries;
  source: ActivitySource;
}) {
  const t = useT();
  const locale = useLocale();
  const headingId = useId();
  const [granularity, setGranularity] = useState<Granularity>("week");
  const series = granularity === "week" ? week : month;

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <div className={styles.panelHead}>
        <h2 id={headingId} className={styles.panelTitle}>
          {t("associationPage.activity.heading")}
        </h2>
        <div role="group" aria-label={t("associationPage.activity.periodLabel")} className={styles.toggle}>
          {(["week", "month"] as const).map((g) => (
            <button
              key={g}
              type="button"
              className={styles.toggleButton}
              aria-pressed={granularity === g}
              onClick={() => setGranularity(g)}
            >
              {t(`associationPage.activity.${g}`)}
            </button>
          ))}
        </div>
      </div>
      <p className={styles.total}>
        <strong>{plural(t, `associationPage.activity.total.${granularity}`, series.total)}</strong>
        <span className={styles.change}> · {changeText(series, t)}</span>
      </p>
      <DotMatrix series={series} t={t} locale={locale} />
      <ul className={styles.legend} aria-label={t("associationPage.activity.legendLabel")}>
        {EVENT_KINDS.map((kind) => (
          <li key={kind}>
            <span className={`${styles.legendDot} ${styles[`dot-${kind}`]}`} aria-hidden="true" />
            {statusName(kind, t)}
          </li>
        ))}
        <li className={styles.legendNote}>{t("associationPage.activity.oneDot")}</li>
      </ul>
      {source === "basic" && <p className={styles.note}>{t("associationPage.activity.basicNote")}</p>}
      <table className={styles.srOnly}>
        <caption>{t(`associationPage.activity.caption.${granularity}`)}</caption>
        <thead>
          <tr>
            <th scope="col">{t(`associationPage.activity.column.${granularity}`)}</th>
            {EVENT_KINDS.map((kind) => (
              <th key={kind} scope="col">
                {statusName(kind, t)}
              </th>
            ))}
            <th scope="col">{t("associationPage.activity.totalColumn")}</th>
          </tr>
        </thead>
        <tbody>
          {series.buckets.map((bucket) => (
            <tr key={bucket.start}>
              <th scope="row">{columnLabel(bucket.start, granularity, locale)}</th>
              {EVENT_KINDS.map((kind) => (
                <td key={kind}>{bucket.counts[kind]}</td>
              ))}
              <td>{bucket.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
