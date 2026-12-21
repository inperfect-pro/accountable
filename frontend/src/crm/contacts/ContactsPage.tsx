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
import { plural } from "../../lib/format";
import { type Contact, STATUS_LABELS, useContacts } from "./api";
import { ContactForm } from "./ContactForm";
import { DeleteContact } from "./DeleteContact";
import { StatusFilter } from "./StatusFilter";

const columns: Column<Contact>[] = [
  {
    key: "name",
    title: "Name",
    cell: (row) => (
      <Link className={styles.strong} to={`/contacts/${row.id}`}>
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
  { key: "job_title", title: "Job title", cell: (row) => row.job_title },
  { key: "email", title: "Email", cell: (row) => row.email },
  { key: "phone", title: "Phone", cell: (row) => <span className="num">{row.phone}</span> },
  { key: "status", title: "Status", cell: (row) => STATUS_LABELS[row.status] },
];

export function ContactsPage() {
  const list = useListParams("name");
  const { q, sort, order, page } = list;
  const status = list.get("status") ?? "";
  const rows = useContacts({ q, sort, order, page, status });
  const { data, error } = rows;
  useLastPageGuard(rows, page, list.change);
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Contact | "new">();
  const [deleting, setDeleting] = useState<Contact>();
  const filtered = Boolean(q || status);

  const create = (
    <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
      <Plus size={16} aria-hidden /> New contact
    </button>
  );

  return (
    <>
      <PageHeader title="Contacts" subtitle={data && plural(data.total, "contact")}>
        {create}
      </PageHeader>
      <div className={styles.toolbar}>
        <SearchBox label="Search contacts" value={q} onChange={(value) => list.change({ q: value })} />
        <StatusFilter value={status} onChange={(value) => list.change({ status: value })} />
      </div>
      <div className={`panel ${styles.panel}`}>
        {error && <EmptyState message={error.message} />}
        {data && data.total === 0 ? (
          <EmptyState message={filtered ? "No contacts match your search." : "No contacts yet."}>
            {!filtered && create}
          </EmptyState>
        ) : (
          data && (
            <DataTable
              columns={columns}
              rows={data.items}
              sort={sort}
              order={order}
              onSort={list.sortBy}
              onOpen={(row) => navigate(`/contacts/${row.id}`)}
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
        <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
      {deleting && <DeleteContact contact={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
