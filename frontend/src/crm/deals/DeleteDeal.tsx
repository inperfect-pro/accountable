import { toast } from "sonner";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { plural } from "../../lib/format";
import { type DealImpact, useDealImpact, useDeleteDeal } from "./api";

function message({ activities }: DealImpact): string {
  if (activities === 0) return "It has no activities.";
  return `Its ${plural(activities, "activity", "activities")} will be deleted.`;
}

type Props = { deal: { id: number; name: string }; onClose: () => void; onDeleted?: () => void };

export function DeleteDeal({ deal, onClose, onDeleted }: Props) {
  const impact = useDealImpact(deal.id);
  const remove = useDeleteDeal(deal.id, () => {
    toast.success("Deal deleted");
    (onDeleted ?? onClose)();
  });

  return (
    <ConfirmDelete
      name={deal.name}
      message={impact.data && message(impact.data)}
      error={(remove.error ?? impact.error)?.message}
      pending={remove.isPending || remove.isSuccess}
      onCancel={onClose}
      onConfirm={() => remove.mutate()}
    />
  );
}
