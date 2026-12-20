import { type ReactNode, useId, useState } from "react";
import styles from "./ChartCard.module.css";
import { Segmented } from "./Segmented";

export type ChartTable = { columns: string[]; rows: string[][] };

type Props = {
  title: string;
  subtitle?: string;
  /** A legend or a link, beside the toggle. */
  action?: ReactNode;
  table: ChartTable;
  /** Without its own panel, for a chart that sits inside another. */
  bare?: boolean;
  children: ReactNode;
};

const views = [
  { value: "chart", label: "Chart" },
  { value: "table", label: "Table" },
];

/** A titled chart with a toggle that shows its numbers as a table. */
export function ChartCard({ title, subtitle, action, table, bare, children }: Props) {
  const [view, setView] = useState("chart");
  const id = useId();
  return (
    <section className={bare ? styles.bare : `panel ${styles.card}`} aria-labelledby={id}>
      <div className={styles.header}>
        <div>
          <h2 id={id} className={styles.title}>
            {title}
          </h2>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        <div className={styles.controls}>
          {action}
          <Segmented label={`${title} view`} options={views} value={view} onChange={setView} />
        </div>
      </div>
      {view === "chart" ? (
        children
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) => (
                    <td key={index} className={index ? "num" : undefined}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type TooltipProps = { title: string; lines: { label: string; value: string; color?: string }[] };

/** The one look every chart's hover tooltip shares. */
export function ChartTooltip({ title, lines }: TooltipProps) {
  return (
    <div className={styles.tooltip} role="tooltip">
      <p>{title}</p>
      {lines.map((line) => (
        <div key={line.label}>
          {line.color && <i style={{ background: line.color }} />}
          <span>{line.label}</span>
          <b className="num">{line.value}</b>
        </div>
      ))}
    </div>
  );
}
