import { type ReactNode, useId } from "react";
import { Link } from "react-router";
import { EmptyState } from "./EmptyState";
import styles from "./RecordPage.module.css";

/** A titled panel. It is a named region, so it can be found by its title. */
export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className={`panel ${styles.panel}`} aria-labelledby={id}>
      <div className={styles.panelHeader}>
        <h2 id={id} className={styles.panelTitle}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Details on the left, everything that happened on the right. */
export function RecordColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className={styles.columns}>
      <div className={styles.column}>{left}</div>
      <div className={styles.column}>{right}</div>
    </div>
  );
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={styles.details}>
      {items.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value || <span className={styles.none}>Not given</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Shown while a record loads, or when it can't be. */
export function RecordMissing({ error, back, label }: { error: Error | null; back: string; label: string }) {
  if (!error) return null;
  return (
    <EmptyState message={error.message}>
      <Link className="btn btn-quiet" to={back}>
        {label}
      </Link>
    </EmptyState>
  );
}
