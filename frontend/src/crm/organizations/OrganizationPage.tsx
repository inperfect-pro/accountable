import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AddedBy } from "../../components/AddedBy";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import {
  Details,
  isGone,
  Panel,
  PanelPages,
  RecordColumns,
  RecordMissing,
  usePanelPage,
} from "../../components/RecordPage";
import styles from "../../components/RecordPage.module.css";
import { useLastPageGuard } from "../../components/useListParams";
import { useTimeline } from "../activities/api";
import { Timeline } from "../activities/Timeline";
import { STATUS_LABELS, useContacts } from "../contacts/api";
import { useDeals } from "../deals/api";
import { DealList } from "../deals/DealList";
import { useOrganization } from "./api";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationForm } from "./OrganizationForm";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const { data: organization, error } = useOrganization(id);
  const [contactPage, setContactPage] = usePanelPage(id);
  const [dealPage, setDealPage] = usePanelPage(id);
  const contacts = useContacts({ organization_id: id, page: contactPage });
  const deals = useDeals({ organization_id: id, page: dealPage });
  useLastPageGuard(contacts, contactPage, ({ page }) => setContactPage(page));
  useLastPageGuard(deals, dealPage, ({ page }) => setDealPage(page));
  const timeline = useTimeline("organizations", id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // An open form keeps what was typed in it, until it is closed.
  if (!organization || (isGone(error) && !editing))
    return <RecordMissing error={error} back="/organizations" label="All organizations" />;

  return (
    <>
      <PageHeader title={organization.name} subtitle={organization.industry}>
        <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}>
          <Pencil size={15} aria-hidden /> Edit
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)}>
          <Trash2 size={15} aria-hidden /> Delete
        </button>
      </PageHeader>
      <RecordColumns
        left={
          <>
            <Panel title="Details">
              <Details
                items={[
                  ["Industry", organization.industry],
                  ["Website", organization.website],
                  ["Notes", organization.notes],
                ]}
              />
              <AddedBy email={organization.created_by} date={organization.created_at} />
            </Panel>
            <Panel title="Contacts">
              {contacts.data?.total === 0 && <EmptyState message="No contacts yet." />}
              <ul className={styles.list}>
                {contacts.data?.items.map((contact) => (
                  <li key={contact.id}>
                    <div>
                      <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
                      <div>
                        <span className={styles.meta}>{contact.job_title}</span>
                      </div>
                    </div>
                    <span className={styles.meta}>{STATUS_LABELS[contact.status]}</span>
                  </li>
                ))}
              </ul>
              <PanelPages data={contacts.data} onPage={setContactPage} />
            </Panel>
            <Panel title="Deals">
              {deals.data && <DealList deals={deals.data.items} />}
              <PanelPages data={deals.data} onPage={setDealPage} />
            </Panel>
          </>
        }
        right={<Panel title="Activity">{timeline.data && <Timeline entries={timeline.data} />}</Panel>}
      />
      {editing && <OrganizationForm organization={organization} onClose={() => setEditing(false)} />}
      {deleting && (
        <DeleteOrganization
          organization={organization}
          onClose={() => setDeleting(false)}
          onDeleted={() => navigate("/organizations")}
        />
      )}
    </>
  );
}
