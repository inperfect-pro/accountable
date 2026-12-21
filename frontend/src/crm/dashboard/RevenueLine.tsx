import { Area, AreaChart, CartesianGrid, LabelList, Tooltip, type TooltipContentProps, XAxis, YAxis } from "recharts";
import { ChartCard, ChartTooltip } from "../../components/ChartCard";
import { formatMoney, formatMonth, formatShortMoney } from "../../lib/format";
import { axisTicks } from "../../lib/scale";
import type { Month } from "./api";
import { labelSide } from "./labelSide";

function Point({ active, payload }: TooltipContentProps) {
  const month = payload?.[0]?.payload as Month | undefined;
  if (!active || !month) return null;
  return (
    <ChartTooltip
      title={formatMonth(month.month, "long")}
      lines={[{ label: "Revenue won", value: formatMoney(month.revenue_cents) }]}
    />
  );
}

export function RevenueLine({ months }: { months: Month[] }) {
  const table = {
    columns: ["Month", "Revenue won"],
    rows: months.map((month) => [formatMonth(month.month, "long"), formatMoney(month.revenue_cents)]),
  };
  const last = months.length - 1;
  // With nothing won yet the axis still needs a scale: up to $1,000.
  const most = Math.max(...months.map((month) => month.revenue_cents));
  const ticks = axisTicks(most, { atLeast: most ? 0 : 100_000 });
  const side = labelSide(months[last - 1].revenue_cents, months[last].revenue_cents, ticks.at(-1)!);
  const beside = side === "beside";

  return (
    <ChartCard title="Revenue won" subtitle="By month, last 12 months" table={table}>
      <AreaChart
        responsive
        data={months}
        style={{ width: "100%", height: 240 }}
        margin={{ top: 22, right: beside ? 72 : 18, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--sea-green)" stopOpacity={0.3} />
            <stop offset="1" stopColor="var(--sea-green)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--gridline)" />
        <XAxis
          dataKey="month"
          tickFormatter={(month) => formatMonth(month)}
          tickLine={false}
          axisLine={false}
          interval={0}
          tick={{ fill: "var(--axis-ink)" }}
          tickMargin={6}
        />
        <YAxis
          domain={[0, ticks.at(-1)!]}
          ticks={ticks}
          tickFormatter={formatShortMoney}
          tickLine={false}
          axisLine={false}
          width={56}
          tick={{ fill: "var(--axis-ink)" }}
        />
        <Tooltip content={Point} cursor={{ stroke: "var(--chart-cursor)" }} />
        <Area
          dataKey="revenue_cents"
          type="linear"
          stroke="var(--sea-green-ink)"
          strokeWidth={2}
          fill="url(#revenue-fill)"
          activeDot={{ stroke: "var(--surface)" }}
          isAnimationActive={false}
        >
          {/* Only the latest month is labelled. */}
          <LabelList
            dataKey="revenue_cents"
            content={({ x, y, index }) =>
              index === last ? (
                <g>
                  <circle
                    cx={Number(x)}
                    cy={Number(y)}
                    r={4.5}
                    fill="var(--sea-green-ink)"
                    stroke="var(--surface)"
                    strokeWidth={2}
                  />
                  <text
                    className="chart-label"
                    x={Number(x) + (beside ? 10 : -8)}
                    y={Number(y) + { above: -12, below: 20, beside: 4 }[side]}
                    textAnchor={beside ? "start" : "end"}
                  >
                    {formatMoney(months[last].revenue_cents)}
                  </text>
                </g>
              ) : null
            }
          />
        </Area>
      </AreaChart>
    </ChartCard>
  );
}
