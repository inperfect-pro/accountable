import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { type Column, DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { Pagination } from "../../components/Pagination";
import { SearchBox } from "../../components/SearchBox";
import styles from "../../components/TablePage.module.css";
import { useLastPageGuard, useListParams } from "../../components/useListParams";
import { formatMoney, plural } from "../../lib/format";
import { type Deal, useDeals } from "./api";
import { CloseDate } from "./CloseDate";
import { DealForm } from "./DealForm";
import { DeleteDeal } from "./DeleteDeal";
import { StagePill } from "./StagePill";

const columns: Column<Deal>[] = [
  {
    key: "name",
    title: "Name",
    cell: (row) => (
      <Link className={styles.strong} to={`/deals/${row.id}`}>
        {row.name}
      </Link>
    ),
  },
  {
    key: "organization_name",
    title: "Organization",
    cell: (row) =>
      row.organization_id && <Link to={`/organizations/${row.organization_id}`}>{row.organization_name}</Link>,
  },
  {
    key: "contact_name",
    title: "Main contact",
    cell: (row) => row.contact_id && <Link to={`/contacts/${row.contact_id}`}>{row.contact_name}</Link>,
  },
  { key: "stage", title: "Stage", cell: (row) => <StagePill stage={row.stage} /> },
  { key: "value_cents", title: "Value", numeric: true, cell: (row) => formatMoney(row.value_cents) },
  { key: "probability", title: "Probability", numeric: true, cell: (row) => `${row.probability}%` },
  { key: "expected_cents", title: "Expected", numeric: true, cell: (row) => formatMoney(row.expected_cents) },
  { key: "close_date", title: "Close date", numeric: true, cell: (row) => <CloseDate deal={row} /> },
];

export function DealsPage() {
  const list = useListParams("close_date");
  const { q, sort, order, page } = list;
  const rows = useDeals({ q, sort, order, page });
  const { data, error } = rows;
  useLastPageGuard(rows, page, list.change);
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Deal | "new">();
  const [deleting, setDeleting] = useState<Deal>();

  const create = (
    <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
      <Plus size={16} aria-hidden /> New deal
    </button>
  );

  return (
    <>
      <PageHeader title="Deals" subtitle={data && plural(data.total, "deal")}>
        {create}
      </PageHeader>
      <div className={styles.toolbar}>
        <SearchBox label="Search deals" value={q} onChange={(value) => list.change({ q: value })} />
      </div>
      <div className={`panel ${styles.panel}`}>
        {error && <EmptyState message={error.message} />}
        {data && data.total === 0 ? (
          <EmptyState message={q ? "No deals match your search." : "No deals yet."}>{!q && create}</EmptyState>
        ) : (
          data && (
            <DataTable
              columns={columns}
              rows={data.items}
              sort={sort}
              order={order}
              onSort={list.sortBy}
              onOpen={(row) => navigate(`/deals/${row.id}`)}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          )
        )}
      </div>
      {data && (
        <Pagination
          page={page}
          pageSize={data.page_size}
          total={data.total}
          onPage={(next) => list.change({ page: next })}
        />
      )}
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteDeal deal={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
