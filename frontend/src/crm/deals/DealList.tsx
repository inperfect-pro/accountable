import { Link } from "react-router";
import { EmptyState } from "../../components/EmptyState";
import styles from "../../components/RecordPage.module.css";
import { formatMoney } from "../../lib/format";
import type { Deal } from "./api";
import { CloseDate } from "./CloseDate";
import { StagePill } from "./StagePill";

/** The deals of an organization or a contact, on its page. */
export function DealList({ deals }: { deals: Deal[] }) {
  if (deals.length === 0) return <EmptyState message="No deals yet." />;
  return (
    <ul className={styles.list}>
      {deals.map((deal) => (
        <li key={deal.id}>
          <div>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            <div className={styles.meta}>
              <StagePill stage={deal.stage} />
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="num">{formatMoney(deal.value_cents)}</div>
            <div className={styles.meta}>
              <CloseDate deal={deal} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
