import styles from "./pills.module.css";
import { StageDot } from "./StagePill";
import { type Stage, STAGE_LABELS, STAGES } from "./stages";

type Props = { value: Stage; disabled?: boolean; onChange: (stage: Stage) => void };

/** The stage selector of the deal page, which saves at once. */
export function StageSelect({ value, disabled, onChange }: Props) {
  return (
    <span className={styles.select}>
      <StageDot stage={value} />
      <select
        aria-label="Stage"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as Stage)}
      >
        {STAGES.map((stage) => (
          <option key={stage} value={stage}>
            {STAGE_LABELS[stage]}
          </option>
        ))}
      </select>
    </span>
  );
}
