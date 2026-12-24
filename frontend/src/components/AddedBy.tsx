import { toISODate } from "../lib/dates";
import { formatDate } from "../lib/format";
import styles from "./AddedBy.module.css";

type Props = {
  email: string;
  /** When it was added: for a record, not for an entry of a list. */
  date?: string;
};

export function AddedBy({ email, date }: Props) {
  const who = (
    <span className={styles.who} title={email}>
      {date ? "Added by" : "by"} {email}
    </span>
  );
  if (!date) return who;
  return (
    <span className={styles.record}>
      {who}
      <span className={styles.date}>, {formatDate(toISODate(new Date(date)))}</span>
    </span>
  );
}
