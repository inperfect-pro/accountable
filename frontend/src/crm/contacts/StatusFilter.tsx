import { Segmented } from "../../components/Segmented";
import { STATUS_LABELS } from "./api";
import { CONTACT_STATUSES } from "./schema";

const options = [
  { value: "", label: "All" },
  ...CONTACT_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
];

export function StatusFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Segmented label="Status" options={options} value={value} onChange={onChange} />;
}
