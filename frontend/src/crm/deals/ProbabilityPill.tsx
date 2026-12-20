import styles from "./pills.module.css";

export function ProbabilityPill({ probability }: { probability: number }) {
  return (
    <span className={`num ${styles.probability}`} title="Probability of close">
      {probability}%
    </span>
  );
}
