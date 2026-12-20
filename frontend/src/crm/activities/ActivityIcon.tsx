import { ArrowRight, FileText, Mail, Phone } from "lucide-react";
import type { ActivityType } from "./api";
import styles from "./ActivityIcon.module.css";

const icons = { note: FileText, call: Phone, email: Mail, stage_change: ArrowRight };

export function ActivityIcon({ type }: { type: ActivityType }) {
  const Icon = icons[type];
  return (
    <span className={type === "stage_change" ? `${styles.icon} ${styles.stage}` : styles.icon}>
      <Icon size={15} strokeWidth={1.8} aria-hidden />
    </span>
  );
}
