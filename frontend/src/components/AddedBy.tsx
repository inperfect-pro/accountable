import { toISODate } from "../lib/dates";
import { formatDate } from "../lib/format";
import styles from "./AddedBy.module.css";

type Props = {
  email: string;
  /** When it was added: for a record, not for an entry of a list. */
  date?: string;
};

export function AddedBy({ email, date }: Props) {
  return (
    <span className={date ? styles.record : styles.entry} title={email}>
      {date ? "Added by" : "by"} {email}
      {date && `, ${formatDate(toISODate(new Date(date)))}`}
    </span>
  );
}
