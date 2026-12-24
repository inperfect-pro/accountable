import { Check, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { actionError } from "../../api/client";
import { AddedBy } from "../../components/AddedBy";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { EmptyState } from "../../components/EmptyState";
import { Tag } from "../../components/Tag";
import { today } from "../../lib/dates";
import { formatDate, formatDateTime } from "../../lib/format";
import { ActivityForm } from "./ActivityForm";
import { ActivityIcon } from "./ActivityIcon";
import { type Activity, recordPath, TYPE_LABELS, useDeleteActivity, useMarkDone } from "./api";
import { followUpGroup } from "./followUps";
import styles from "./Timeline.module.css";

type Props = {
  entries: Activity[];
  /** The page's own record, which its entries don't need to name. */
  own?: { kind: "contact" | "deal"; id: number };
};

export function Timeline({ entries, own }: Props) {
  const [editing, setEditing] = useState<Activity>();
  const [deleting, setDeleting] = useState<Activity>();
  const markDone = useMarkDone();
  const remove = useDeleteActivity();

  if (entries.length === 0) return <EmptyState message="Nothing logged yet." />;

  return (
    <>
      <ul className={styles.timeline} aria-label="Timeline">
        {entries.map((entry) => {
          const elsewhere = !own || entry.record.kind !== own.kind || entry.record.id !== own.id;
          const overdue = followUpGroup(entry, today()) === "overdue";
          const kind = TYPE_LABELS[entry.type].toLowerCase();
          return (
            <li key={entry.id} className={styles.entry}>
              <ActivityIcon type={entry.type} />
              <div className={styles.body}>
                <p className={styles.description}>{entry.description}</p>
                <p className={styles.meta}>
                  {entry.type !== "stage_change" && <span>{TYPE_LABELS[entry.type]}</span>}
                  <span className="num">{formatDateTime(entry.happened_at)}</span>
                  <AddedBy email={entry.created_by} />
                  {elsewhere && <Link to={recordPath(entry.record)}>{entry.record.name}</Link>}
                </p>
                {entry.follow_up_date && (
                  <p className={styles.meta}>
                    <span className={overdue ? styles.overdue : undefined}>
                      Follow-up <span className="num">{formatDate(entry.follow_up_date)}</span>
                    </span>
                    {overdue && <Tag>Overdue</Tag>}
                    {entry.done && <span className={styles.done}>Done</span>}
                  </p>
                )}
              </div>
              {entry.type !== "stage_change" && (
                <div className={styles.actions}>
                  {entry.follow_up_date && !entry.done && (
                    <button
                      type="button"
                      className={styles.markDone}
                      disabled={markDone.isPending && markDone.variables.id === entry.id}
                      onClick={() => markDone.mutate(entry, { onSuccess: () => toast.success("Marked done") })}
                    >
                      <Check size={14} aria-hidden /> Mark done
                    </button>
                  )}
                  <button type="button" aria-label={`Edit ${kind}`} title="Edit" onClick={() => setEditing(entry)}>
                    <Pencil size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${kind}`}
                    title="Delete"
                    onClick={() => {
                      // One delete serves every entry: a failure on another must not show here.
                      remove.reset();
                      setDeleting(entry);
                    }}
                  >
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {editing && <ActivityForm activity={editing} onClose={() => setEditing(undefined)} />}
      {deleting && (
        <ConfirmDelete
          name={`this ${TYPE_LABELS[deleting.type].toLowerCase()}`}
          message="It will be removed from the timeline."
          error={remove.error ? actionError(remove.error) : undefined}
          pending={remove.isPending}
          onCancel={() => setDeleting(undefined)}
          onConfirm={() =>
            remove.mutate(deleting, {
              onSuccess: () => {
                toast.success("Activity deleted");
                setDeleting(undefined);
              },
            })
          }
        />
      )}
    </>
  );
}
