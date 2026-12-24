import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AddedBy } from "../../components/AddedBy";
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
import { useLastPageGuard } from "../../components/useListParams";
import { ActivityForm } from "../activities/ActivityForm";
import { useTimeline } from "../activities/api";
import { Timeline } from "../activities/Timeline";
import { useDeals } from "../deals/api";
import { DealList } from "../deals/DealList";
import { STATUS_LABELS, useContact } from "./api";
import { ContactForm } from "./ContactForm";
import { DeleteContact } from "./DeleteContact";

export function ContactPage() {
  const id = Number(useParams().id);
  const { data: contact, error } = useContact(id);
  const [dealPage, setDealPage] = usePanelPage(id);
  const deals = useDeals({ contact_id: id, page: dealPage });
  useLastPageGuard(deals, dealPage, ({ page }) => setDealPage(page));
  const timeline = useTimeline("contacts", id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  // An open form keeps what was typed in it, until it is closed.
  if (!contact || (isGone(error) && !(editing || logging)))
    return <RecordMissing error={error} back="/contacts" label="All contacts" />;

  const subtitle = [contact.job_title, contact.organization_name].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader title={contact.name} subtitle={subtitle}>
        <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}>
          <Pencil size={15} aria-hidden /> Edit
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)}>
          <Trash2 size={15} aria-hidden /> Delete
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setLogging(true)}>
          <Plus size={16} aria-hidden /> Log activity
        </button>
      </PageHeader>
      <RecordColumns
        left={
          <>
            <Panel title="Details">
              <Details
                items={[
                  [
                    "Organization",
                    contact.organization_id && (
                      <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                    ),
                  ],
                  ["Status", STATUS_LABELS[contact.status]],
                  ["Job title", contact.job_title],
                  ["Phone", contact.phone && <span className="num">{contact.phone}</span>],
                  ["Email", contact.email],
                ]}
              />
              <AddedBy email={contact.created_by} date={contact.created_at} />
            </Panel>
            <Panel title="Deals">
              {deals.data && <DealList deals={deals.data.items} />}
              <PanelPages data={deals.data} onPage={setDealPage} />
            </Panel>
          </>
        }
        right={
          <Panel title="Activity">
            {timeline.data && <Timeline entries={timeline.data} own={{ kind: "contact", id }} />}
          </Panel>
        }
      />
      {editing && <ContactForm contact={contact} onClose={() => setEditing(false)} />}
      {logging && (
        <ActivityForm record={{ kind: "contact", id, name: contact.name }} onClose={() => setLogging(false)} />
      )}
      {deleting && (
        <DeleteContact contact={contact} onClose={() => setDeleting(false)} onDeleted={() => navigate("/contacts")} />
      )}
    </>
  );
}
