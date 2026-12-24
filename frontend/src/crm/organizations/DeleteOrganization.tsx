import { useState } from "react";
import { toast } from "sonner";
import { actionError } from "../../api/client";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { plural } from "../../lib/format";
import { type OrganizationImpact, useDeleteOrganization, useOrganizationImpact } from "./api";

function message({ contacts, deals }: OrganizationImpact): string {
  const linked = [contacts > 0 && plural(contacts, "contact"), deals > 0 && plural(deals, "deal")].filter(Boolean);
  if (linked.length === 0) return "It has no contacts or deals.";
  return `Its ${linked.join(" and ")} will be kept without an organization.`;
}

type Props = {
  organization: { id: number; name: string; version: number };
  onClose: () => void;
  onDeleted?: () => void;
};

export function DeleteOrganization({ organization, onClose, onDeleted }: Props) {
  const [version] = useState(organization.version);
  const impact = useOrganizationImpact(organization.id);
  const remove = useDeleteOrganization(organization.id, version, () => {
    toast.success("Organization deleted");
    (onDeleted ?? onClose)();
  });

  return (
    <ConfirmDelete
      name={organization.name}
      message={impact.data && message(impact.data)}
      error={remove.error ? actionError(remove.error) : impact.error?.message}
      pending={remove.isPending || remove.isSuccess}
      onCancel={onClose}
      onConfirm={() => remove.mutate()}
    />
  );
}
