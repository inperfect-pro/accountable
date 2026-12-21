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
import { type Organization, useOrganizations } from "./api";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationForm } from "./OrganizationForm";

const columns: Column<Organization>[] = [
  {
    key: "name",
    title: "Name",
    cell: (row) => (
      <Link className={styles.strong} to={`/organizations/${row.id}`}>
        {row.name}
      </Link>
    ),
  },
  { key: "industry", title: "Industry", cell: (row) => row.industry },
  { key: "website", title: "Website", cell: (row) => row.website },
  { key: "contact_count", title: "Contacts", numeric: true, cell: (row) => row.contact_count },
  { key: "open_deal_count", title: "Open deals", numeric: true, cell: (row) => row.open_deal_count },
  { key: "open_value_cents", title: "Open value", numeric: true, cell: (row) => formatMoney(row.open_value_cents) },
];

export function OrganizationsPage() {
  const list = useListParams("name");
  const { q, sort, order, page } = list;
  const rows = useOrganizations({ q, sort, order, page });
  const { data, error } = rows;
  useLastPageGuard(rows, page, list.change);
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Organization | "new">();
  const [deleting, setDeleting] = useState<Organization>();

  const create = (
    <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
      <Plus size={16} aria-hidden /> New organization
    </button>
  );

  return (
    <>
      <PageHeader title="Organizations" subtitle={data && plural(data.total, "organization")}>
        {create}
      </PageHeader>
      <div className={styles.toolbar}>
        <SearchBox label="Search organizations" value={q} onChange={(value) => list.change({ q: value })} />
      </div>
      <div className={`panel ${styles.panel}`}>
        {error && <EmptyState message={error.message} />}
        {data && data.total === 0 ? (
          <EmptyState message={q ? "No organizations match your search." : "No organizations yet."}>
            {!q && create}
          </EmptyState>
        ) : (
          data && (
            <DataTable
              columns={columns}
              rows={data.items}
              sort={sort}
              order={order}
              onSort={list.sortBy}
              onOpen={(row) => navigate(`/organizations/${row.id}`)}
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
      {editing && (
        <OrganizationForm
          organization={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && <DeleteOrganization organization={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
