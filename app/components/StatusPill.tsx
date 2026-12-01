import type { CreatureStatus } from "@/lib/types";
import styles from "./StatusPill.module.css";

const LABELS: Record<CreatureStatus, string> = {
  proposed: "Proposed",
  voted: "Voted",
  stitching: "Stitching",
  alive: "Alive",
};

export default function StatusPill({ status }: { status: CreatureStatus }) {
  return (
    <span className={`${styles.pill} ${styles[status]}`}>{LABELS[status]}</span>
  );
}
