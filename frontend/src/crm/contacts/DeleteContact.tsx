import { useState } from "react";
import { toast } from "sonner";
import { actionError } from "../../api/client";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { plural } from "../../lib/format";
import { type ContactImpact, useContactImpact, useDeleteContact } from "./api";

function message({ deals, activities }: ContactImpact): string {
  const parts = [];
  if (deals > 0) parts.push(`${plural(deals, "deal")} will be kept without a main contact.`);
  if (activities > 0) parts.push(`Their ${plural(activities, "activity", "activities")} will be deleted.`);
  return parts.join(" ") || "They have no deals or activities.";
}

type Props = { contact: { id: number; name: string; version: number }; onClose: () => void; onDeleted?: () => void };

export function DeleteContact({ contact, onClose, onDeleted }: Props) {
  const [version] = useState(contact.version);
  const impact = useContactImpact(contact.id);
  const remove = useDeleteContact(contact.id, version, () => {
    toast.success("Contact deleted");
    (onDeleted ?? onClose)();
  });

  return (
    <ConfirmDelete
      name={contact.name}
      message={impact.data && message(impact.data)}
      error={remove.error ? actionError(remove.error) : impact.error?.message}
      pending={remove.isPending || remove.isSuccess}
      onCancel={onClose}
      onConfirm={() => remove.mutate()}
    />
  );
}
