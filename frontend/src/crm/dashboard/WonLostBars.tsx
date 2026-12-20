import { Bar, BarChart, CartesianGrid, Tooltip, type TooltipContentProps, XAxis, YAxis } from "recharts";
import { ChartCard, ChartTooltip } from "../../components/ChartCard";
import { formatMonth } from "../../lib/format";
import { STAGE_COLORS } from "../deals/stages";
import type { Month } from "./api";
import styles from "./DashboardPage.module.css";

function Point({ active, payload }: TooltipContentProps) {
  const month = payload?.[0]?.payload as Month | undefined;
  if (!active || !month) return null;
  return (
    <ChartTooltip
      title={formatMonth(month.month, "long")}
      lines={[
        { label: "Won", value: String(month.won), color: STAGE_COLORS.won },
        { label: "Lost", value: String(month.lost), color: STAGE_COLORS.lost },
      ]}
    />
  );
}

export function WonLostBars({ months }: { months: Month[] }) {
  const table = {
    columns: ["Month", "Won", "Lost"],
    rows: months.map((month) => [formatMonth(month.month, "long"), String(month.won), String(month.lost)]),
  };
  const legend = (
    <span className={styles.legend}>
      <span>
        <i style={{ background: STAGE_COLORS.won }} />
        Won
      </span>
      <span>
        <i style={{ background: STAGE_COLORS.lost }} />
        Lost
      </span>
    </span>
  );

  return (
    <ChartCard title="Deals won and lost" subtitle="By month, last 12 months" table={table} action={legend}>
      <BarChart responsive data={months} style={{ width: "100%", height: 230 }} barGap={2} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--gridline)" />
        <XAxis dataKey="month" tickFormatter={(month) => formatMonth(month)} tickLine={false} axisLine={false} interval={0} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
        <Tooltip content={Point} cursor={{ fill: "var(--hover)" }} />
        <Bar dataKey="won" fill={STAGE_COLORS.won} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
        <Bar dataKey="lost" fill={STAGE_COLORS.lost} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
      </BarChart>
    </ChartCard>
  );
}
