import { type ReactNode, useId, useState } from "react";
import { Link } from "react-router";
import { ApiError } from "../api/client";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import styles from "./RecordPage.module.css";

/** The page of a list in a panel, back at 1 when the page moves to another record. */
export function usePanelPage(record: number) {
  const [state, setState] = useState({ record, page: 1 });
  const page = state.record === record ? state.page : 1;
  return [page, (next: number) => setState({ record, page: next })] as const;
}

/** Page controls for a list in a panel, shown only when it has more than one page. */
export function PanelPages({
  data,
  onPage,
}: {
  data: { total: number; page: number; page_size: number } | undefined;
  onPage: (page: number) => void;
}) {
  if (!data || data.total <= data.page_size) return null;
  return <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPage={onPage} />;
}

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

/** Whether the record was deleted. The page may still hold the details it loaded before that. */
export const isGone = (error: Error | null) => error instanceof ApiError && error.status === 404;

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
