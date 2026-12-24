import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AddedBy } from "../../components/AddedBy";
import { EmptyState } from "../../components/EmptyState";
import { today } from "../../lib/dates";
import { recordPath, useMarkDone } from "../activities/api";
import { dueLabel } from "../activities/followUps";
import type { Dashboard } from "./api";
import styles from "./Lists.module.css";

const SHOWN = 8;

export function FollowUps({ groups }: { groups: Dashboard["follow_ups"] }) {
  const [all, setAll] = useState(false);
  const markDone = useMarkDone();
  const items = [...groups.overdue, ...groups.today, ...groups.next_7_days];
  const now = today();

  return (
    <section className={`panel ${styles.panel}`} aria-labelledby="follow-ups">
      <h2 id="follow-ups" className={styles.title}>
        Follow-ups
      </h2>
      <p className={styles.subtitle}>
        {groups.overdue.length} overdue · {groups.today.length + groups.next_7_days.length} in the next 7 days
      </p>
      {items.length === 0 && <EmptyState message="No follow-ups due. Log an activity with a follow-up date." />}
      <ul>
        {items.slice(0, all ? undefined : SHOWN).map((item) => {
          const date = item.follow_up_date!;
          const saving = markDone.isPending && markDone.variables.id === item.id;
          const tone = date < now ? styles.overdue : date === now ? styles.today : "";
          return (
            <li key={item.id} className={`${styles.row} ${styles.followUp}`}>
              <input
                type="checkbox"
                className={styles.check}
                aria-label={`Mark done: ${item.description}`}
                checked={saving}
                disabled={saving}
                onChange={() => markDone.mutate(item, { onSuccess: () => toast.success("Marked done") })}
              />
              <div className={styles.main}>
                <p className={styles.what}>{item.description}</p>
                <p className={styles.where}>
                  <Link to={recordPath(item.record)}>{item.record.name}</Link>
                  {item.record.organization_name && ` · ${item.record.organization_name}`}
                </p>
                <AddedBy email={item.created_by} />
              </div>
              <span className={`${styles.when} ${tone}`}>{dueLabel(date, now)}</span>
            </li>
          );
        })}
      </ul>
      {!all && items.length > SHOWN && (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>
          Show more
        </button>
      )}
    </section>
  );
}
