import { Tag } from "../../components/Tag";
import styles from "../../components/TablePage.module.css";
import { today } from "../../lib/dates";
import { formatDate } from "../../lib/format";
import { isLate, type Stage } from "./stages";

/** A close date, in the alert color with a "Late" tag once an open deal has passed it. */
export function CloseDate({ deal }: { deal: { stage: Stage; close_date: string } }) {
  if (!isLate(deal, today())) return <span className="num">{formatDate(deal.close_date)}</span>;
  return (
    <span className={styles.late}>
      <Tag>Late</Tag>
      <span className="num">{formatDate(deal.close_date)}</span>
    </span>
  );
}
