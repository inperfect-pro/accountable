import { Funnel as Bands, FunnelChart, Tooltip, type TooltipContentProps } from "recharts";
import { ChartCard, ChartTooltip } from "../../components/ChartCard";
import { EmptyState } from "../../components/EmptyState";
import { formatMoney, formatPercent, plural } from "../../lib/format";
import { STAGE_COLORS, STAGE_LABELS } from "../deals/stages";
import type { FunnelBand } from "./api";
import styles from "./DashboardPage.module.css";

const HEIGHT = 222;

const share = (band: FunnelBand) => (band.share === null ? null : `${formatPercent(band.share)} of previous`);

function Point({ active, payload }: TooltipContentProps) {
  const band = payload?.[0]?.payload as FunnelBand | undefined;
  if (!active || !band) return null;
  return (
    <ChartTooltip
      title={`Reached ${STAGE_LABELS[band.stage]}`}
      lines={[
        { label: "Value", value: formatMoney(band.value_cents) },
        { label: "Deals", value: String(band.count) },
      ]}
    />
  );
}

export function Funnel({ bands }: { bands: FunnelBand[] }) {
  const table = {
    columns: ["Stage", "Deals", "Value", "Of previous"],
    rows: bands.map((band) => [
      STAGE_LABELS[band.stage],
      String(band.count),
      formatMoney(band.value_cents),
      band.share === null ? "" : formatPercent(band.share),
    ]),
  };
  const data = bands.map((band) => ({ ...band, name: STAGE_LABELS[band.stage], fill: STAGE_COLORS[band.stage] }));

  return (
    <ChartCard title="Sales funnel" subtitle="Deals created in the last 12 months" table={table}>
      {bands[0].count === 0 ? (
        <EmptyState message="No deals created in the last 12 months." />
      ) : (
        <div className={styles.funnel}>
          <FunnelChart
            responsive
            style={{ width: "100%", height: HEIGHT }}
            margin={{ top: 0, right: 7, bottom: 0, left: 7 }}
          >
            <Tooltip content={Point} />
            <Bands
              dataKey="value_cents"
              data={data}
              lastShapeType="rectangle"
              stroke="var(--surface)"
              strokeWidth={6}
              isAnimationActive={false}
            />
          </FunnelChart>
          {/* One label beside each band. */}
          <ul>
            {bands.map((band) => (
              <li key={band.stage} style={{ height: HEIGHT / bands.length }}>
                <div>
                  <p>{STAGE_LABELS[band.stage]}</p>
                  <span>{share(band) ?? plural(band.count, "deal")}</span>
                </div>
                <b className="num">{formatMoney(band.value_cents)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
