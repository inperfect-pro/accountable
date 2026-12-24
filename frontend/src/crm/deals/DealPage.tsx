import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { actionError } from "../../api/client";
import { AddedBy } from "../../components/AddedBy";
import { PageHeader } from "../../components/PageHeader";
import { Details, isGone, Panel, RecordColumns, RecordMissing } from "../../components/RecordPage";
import { formatMoney } from "../../lib/format";
import { ActivityForm } from "../activities/ActivityForm";
import { useTimeline } from "../activities/api";
import { Timeline } from "../activities/Timeline";
import { useDeal, useSaveDeal } from "./api";
import { CloseDate } from "./CloseDate";
import { DealForm } from "./DealForm";
import { DeleteDeal } from "./DeleteDeal";
import { StageSelect } from "./StageSelect";

export function DealPage() {
  const id = Number(useParams().id);
  const { data: deal, error } = useDeal(id);
  const timeline = useTimeline("deals", id);
  const changeStage = useSaveDeal(id, deal?.version);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  // An open form keeps what was typed in it, until it is closed.
  if (!deal || (isGone(error) && !(editing || logging)))
    return <RecordMissing error={error} back="/deals" label="All deals" />;

  return (
    <>
      <PageHeader title={deal.name} subtitle={deal.organization_name}>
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
          <Panel title="Details">
            <Details
              items={[
                [
                  "Organization",
                  deal.organization_id && (
                    <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
                  ),
                ],
                [
                  "Main contact",
                  deal.contact_id && <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>,
                ],
                [
                  "Stage",
                  <StageSelect
                    value={changeStage.isPending ? changeStage.variables.stage! : deal.stage}
                    disabled={changeStage.isPending}
                    onChange={(stage) =>
                      changeStage.mutate(
                        { stage },
                        {
                          onSuccess: () => toast.success("Deal saved"),
                          onError: (failure) => toast.error(actionError(failure)),
                        },
                      )
                    }
                  />,
                ],
                ["Close date", <CloseDate deal={deal} />],
                ["Value", <span className="num">{formatMoney(deal.value_cents)}</span>],
                ["Probability", <span className="num">{deal.probability}%</span>],
                ["Expected revenue", <span className="num">{formatMoney(deal.expected_cents)}</span>],
              ]}
            />
            <AddedBy email={deal.created_by} date={deal.created_at} />
          </Panel>
        }
        right={
          <Panel title="Activity">
            {timeline.data && <Timeline entries={timeline.data} own={{ kind: "deal", id }} />}
          </Panel>
        }
      />
      {editing && <DealForm deal={deal} onClose={() => setEditing(false)} />}
      {logging && <ActivityForm record={{ kind: "deal", id, name: deal.name }} onClose={() => setLogging(false)} />}
      {deleting && <DeleteDeal deal={deal} onClose={() => setDeleting(false)} onDeleted={() => navigate("/deals")} />}
    </>
  );
}
