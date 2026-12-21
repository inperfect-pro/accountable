import { useState } from "react";
import { Link } from "react-router";
import { ChartCard, ChartTooltip } from "../../components/ChartCard";
import { formatMoney, plural } from "../../lib/format";
import { StageDot } from "../deals/StagePill";
import { STAGE_COLORS, STAGE_LABELS } from "../deals/stages";
import type { StageTotals } from "./api";
import styles from "./StageBar.module.css";

export function StageBar({ stages }: { stages: StageTotals[] }) {
  const [hovered, setHovered] = useState<StageTotals>();
  const total = stages.reduce((sum, stage) => sum + stage.value_cents, 0);
  const table = {
    columns: ["Stage", "Deals", "Value", "Expected revenue"],
    rows: stages.map((stage) => [
      STAGE_LABELS[stage.stage],
      String(stage.count),
      formatMoney(stage.value_cents),
      formatMoney(stage.expected_cents),
    ]),
  };

  // Where the hovered segment starts and how wide it is, to place its tooltip over it.
  const before = hovered
    ? stages.slice(0, stages.indexOf(hovered)).reduce((sum, stage) => sum + stage.value_cents, 0)
    : 0;
  const middle = hovered && total ? ((before + hovered.value_cents / 2) / total) * 100 : 0;

  return (
    <ChartCard
      title="Pipeline by stage"
      table={table}
      bare
      action={
        <Link to="/pipeline" className={styles.open}>
          Open pipeline
        </Link>
      }
    >
      <div className={styles.holder}>
        <Link to="/pipeline" className={styles.bar} aria-label="Open the pipeline">
          {stages.map((stage) => (
            <span
              key={stage.stage}
              data-segment={stage.stage}
              style={{ flexGrow: stage.value_cents, background: STAGE_COLORS[stage.stage] }}
              onMouseEnter={() => setHovered(stage)}
              onMouseLeave={() => setHovered(undefined)}
            />
          ))}
        </Link>
        {hovered && (
          <div className={styles.tooltip} style={{ left: `${middle}%` }}>
            <ChartTooltip
              title={STAGE_LABELS[hovered.stage]}
              lines={[
                { label: "Value", value: formatMoney(hovered.value_cents) },
                { label: "Expected", value: formatMoney(hovered.expected_cents) },
                { label: "Deals", value: String(hovered.count) },
              ]}
            />
          </div>
        )}
      </div>
      <div className={styles.columns}>
        {stages.map((stage) => (
          <div key={stage.stage}>
            <p className={styles.name}>
              <StageDot stage={stage.stage} />
              {STAGE_LABELS[stage.stage]}
            </p>
            <p className={`num ${styles.value}`}>{formatMoney(stage.value_cents)}</p>
            <p className={styles.note}>
              {plural(stage.count, "deal")} · <span className="num">{formatMoney(stage.expected_cents)}</span> exp.
            </p>
          </div>
        ))}
      </div>
    </ChartCard>
  );
}
