import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./Pagination.module.css";

type Props = { page: number; pageSize: number; total: number; onPage: (page: number) => void };

export function Pagination({ page, pageSize, total, onPage }: Props) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <div className={styles.pagination}>
      <span className="num">
        {first.toLocaleString("en-US")}–{last.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
      </span>
      <button type="button" className="btn btn-quiet" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={16} aria-hidden /> Previous
      </button>
      <button type="button" className="btn btn-quiet" disabled={last >= total} onClick={() => onPage(page + 1)}>
        Next <ChevronRight size={16} aria-hidden />
      </button>
    </div>
  );
}
