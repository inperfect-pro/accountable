import styles from "./pills.module.css";
import { type Stage, STAGE_COLORS, STAGE_LABELS } from "./stages";

export function StageDot({ stage }: { stage: Stage }) {
  return <span className={styles.dot} style={{ background: STAGE_COLORS[stage] }} aria-hidden />;
}

export function StagePill({ stage }: { stage: Stage }) {
  return (
    <span className={styles.stage}>
      <StageDot stage={stage} />
      {STAGE_LABELS[stage]}
    </span>
  );
}
