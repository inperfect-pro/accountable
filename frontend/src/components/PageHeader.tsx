import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

type Props = { title: string; subtitle?: ReactNode; children?: ReactNode };

export function PageHeader({ title, subtitle, children }: Props) {
  return (
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}
