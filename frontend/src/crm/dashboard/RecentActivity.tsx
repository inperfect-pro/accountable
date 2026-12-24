import { useState } from "react";
import { Link } from "react-router";
import { AddedBy } from "../../components/AddedBy";
import { EmptyState } from "../../components/EmptyState";
import { today } from "../../lib/dates";
import { formatWhen } from "../../lib/format";
import { ActivityIcon } from "../activities/ActivityIcon";
import { type Activity, recordPath } from "../activities/api";
import styles from "./Lists.module.css";

const SHOWN = 8;

/** "Call with Priya Raman" and what was said, or the text of a stage change. */
function heading({ type, record, description }: Activity) {
  if (type === "stage_change") return <>{description}</>;
  const person = record.kind === "contact" ? record.name : null;
  const what = {
    note: "Note",
    call: person ? `Call with ${person}` : "Call",
    email: person ? `Email to ${person}` : "Email",
  }[type];
  return (
    <>
      {what}
      <span className={styles.detail}> · {description}</span>
    </>
  );
}

export function RecentActivity({ entries }: { entries: Activity[] }) {
  const [all, setAll] = useState(false);
  const now = today();

  return (
    <section className={`panel ${styles.panel}`} aria-labelledby="recent-activity">
      <h2 id="recent-activity" className={styles.title}>
        Recent activity
      </h2>
      <p className={styles.subtitle}>The latest 20 entries</p>
      {entries.length === 0 && <EmptyState message="Nothing logged yet." />}
      <ul>
        {entries.slice(0, all ? undefined : SHOWN).map((entry) => (
          <li key={entry.id} className={styles.row}>
            <ActivityIcon type={entry.type} />
            <div className={styles.main}>
              <p className={styles.what}>{heading(entry)}</p>
              <p className={styles.where}>
                <Link to={recordPath(entry.record)}>{entry.record.name}</Link>
                {entry.record.organization_name && ` · ${entry.record.organization_name}`}
              </p>
              <AddedBy email={entry.created_by} />
            </div>
            <span className={styles.when}>{formatWhen(entry.happened_at, now)}</span>
          </li>
        ))}
      </ul>
      {!all && entries.length > SHOWN && (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>
          Show more
        </button>
      )}
    </section>
  );
}
