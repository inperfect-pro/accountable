import type { ReactNode } from "react";
import styles from "./Tag.module.css";

/** The alert tag, for "Late" and "Overdue" only. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className={styles.tag}>{children}</span>;
}
