import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { today } from "../../lib/dates";
import { formatLongDate, formatMoney, formatPercent, formatShortMoney } from "../../lib/format";
import { ActivityForm } from "../activities/ActivityForm";
import { DealForm } from "../deals/DealForm";
import { type Dashboard, useDashboard } from "./api";
import styles from "./DashboardPage.module.css";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { RecentActivity } from "./RecentActivity";
import { RevenueLine } from "./RevenueLine";
import { StageBar } from "./StageBar";
import { WonLostBars } from "./WonLostBars";

/** A figure too long for its space is shortened, with the full amount in the tooltip. */
function headline(cents: number) {
  return cents < 10_000_000_000 ? formatMoney(cents) : formatShortMoney(cents);
}

function RevenueTile({ data }: { data: Dashboard }) {
  const { won_this_month_cents: now, won_last_month_cents: before } = data;
  const change = before ? (now - before) / before : null;
  const Arrow = change !== null && change < 0 ? ArrowDown : ArrowUp;
  return (
    <section className={`panel ${styles.tile}`} aria-labelledby="revenue-tile">
      <h2 id="revenue-tile" className={styles.label}>
        Revenue won this month
      </h2>
      <p className={`num ${styles.figure}`} data-figure title={formatMoney(now)}>
        {headline(now)}
      </p>
      <p className={styles.note}>
        {change !== null && (
          <span className={change < 0 ? styles.down : styles.up}>
            <Arrow size={12} aria-label={change < 0 ? "Down" : "Up"} /> {formatPercent(Math.abs(change))}
          </span>
        )}
        Last month <span className="num">{formatMoney(before)}</span>
      </p>
    </section>
  );
}

function WinRateTile({ data }: { data: Dashboard }) {
  const { win_rate: rate, won_90_days: won, lost_90_days: lost } = data;
  return (
    <section className={`panel ${styles.tile}`} aria-labelledby="win-rate-tile">
      <h2 id="win-rate-tile" className={styles.label}>
        Win rate, last 90 days
      </h2>
      {rate === null ? (
        <p className={styles.note}>No closed deals in the last 90 days</p>
      ) : (
        <>
          <p className={`num ${styles.figure}`} data-figure>
            {formatPercent(rate)}
          </p>
          <div
            className={styles.meter}
            role="meter"
            aria-label="Win rate"
            aria-valuenow={Math.round(rate * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: formatPercent(rate) }} />
          </div>
          <p className={styles.note}>
            {won} won, {lost} lost
          </p>
        </>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { data, error } = useDashboard();
  const [form, setForm] = useState<"deal" | "activity">();

  return (
    <>
      <PageHeader title="Dashboard" subtitle={formatLongDate(today())}>
        <button type="button" className="btn btn-quiet" onClick={() => setForm("activity")}>
          Log activity
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setForm("deal")}>
          <Plus size={16} aria-hidden /> New deal
        </button>
      </PageHeader>
      {error && <EmptyState message={error.message} />}
      {data && (
        <div className={styles.dashboard}>
          <div className={`panel ${styles.hero}`}>
            <section aria-labelledby="open-pipeline">
              <h2 id="open-pipeline" className={styles.label}>
                Open pipeline
              </h2>
              <p className={`num ${styles.big}`} title={formatMoney(data.open.value_cents)}>
                {headline(data.open.value_cents)}
              </p>
              <p className={styles.heroNote}>
                <b className="num">{data.open.count}</b> open {data.open.count === 1 ? "deal" : "deals"}
              </p>
              <p className={styles.heroNote}>
                <b className="num">{formatMoney(data.open.expected_cents)}</b> expected revenue
              </p>
            </section>
            <StageBar stages={data.stages} />
          </div>
          <div className={styles.top}>
            <div className={styles.tiles}>
              <RevenueTile data={data} />
              <WinRateTile data={data} />
            </div>
            <RevenueLine months={data.months} />
          </div>
          <div className={styles.halves}>
            <WonLostBars months={data.months} />
            <Funnel bands={data.funnel} />
          </div>
          <div className={styles.halves}>
            <FollowUps groups={data.follow_ups} />
            <RecentActivity entries={data.recent} />
          </div>
        </div>
      )}
      {form === "deal" && <DealForm onClose={() => setForm(undefined)} />}
      {form === "activity" && <ActivityForm onClose={() => setForm(undefined)} />}
    </>
  );
}
