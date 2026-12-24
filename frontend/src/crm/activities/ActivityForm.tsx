import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useVersionedForm } from "../../components/useVersionedForm";
import { EntityPicker } from "../../components/EntityPicker";
import { FormActions, FormRow, Input, Select, showServerErrors, TextArea } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { toLocalDateTime } from "../../lib/dates";
import { type Activity, TYPE_LABELS, useSaveActivity } from "./api";
import { searchRecords } from "./search";
import { ACTIVITY_TYPES, type ActivityData, type ActivityFields, activitySchema } from "./schema";

type Fixed = { kind: "contact" | "deal"; id: number; name: string };

type Props = {
  /** The contact or deal of the page the form is opened on. Without one, the form asks. */
  record?: Fixed;
  activity?: Activity;
  onClose: () => void;
};

const defaults = (activity: Activity | undefined, fixed: Fixed | undefined): ActivityFields => ({
  record: fixed ? { kind: fixed.kind, id: fixed.id, name: fixed.name } : null,
  type: activity && activity.type !== "stage_change" ? activity.type : "note",
  description: activity?.description ?? "",
  happened_at: toLocalDateTime(activity?.happened_at ?? new Date().toISOString()),
  follow_up_date: activity?.follow_up_date ?? "",
});

export function ActivityForm(props: Props) {
  const { record, loadLatest } = useVersionedForm(props.activity, "activities");
  return <Editor key={record?.version} {...props} activity={record} loadLatest={loadLatest} />;
}

function Editor({ loadLatest, record, activity, onClose }: Props & { loadLatest: () => Promise<void> }) {
  const save = useSaveActivity(activity?.id, activity?.version);
  const fixed = activity?.record ?? record;
  const form = useForm<ActivityFields, unknown, ActivityData>({
    resolver: zodResolver(activitySchema),
    defaultValues: defaults(activity, fixed),
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (data) => {
    try {
      await save.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, form.setError, form.getValues(), { contact_id: "record", deal_id: "record" });
      return;
    }
    toast.success("Activity saved");
    onClose();
  });

  return (
    <SlideOver title={activity ? "Edit activity" : "Log activity"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {!fixed && (
          <Controller
            control={form.control}
            name="record"
            render={({ field }) => (
              <EntityPicker
                label="Contact or deal"
                value={field.value && { ...field.value, id: `${field.value.kind}-${field.value.id}` }}
                onChange={(item) =>
                  field.onChange(item && "record" in item ? (item.record as ActivityFields["record"]) : null)
                }
                searchKey={["records"]}
                search={searchRecords}
                error={errors.record?.message}
              />
            )}
          />
        )}
        <FormRow>
          <Select form={form} name="type" label="Type" options={ACTIVITY_TYPES} labels={TYPE_LABELS} />
          <Input form={form} name="happened_at" label="When" type="datetime-local" className="num" />
        </FormRow>
        <TextArea form={form} name="description" label="Description" />
        <Input form={form} name="follow_up_date" label="Follow-up date" type="date" className="num" />
        <FormActions form={form} loadLatest={loadLatest} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
