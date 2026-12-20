import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { EntityPicker } from "../../components/EntityPicker";
import { Field, FormActions, FormRow, showServerErrors } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { toLocalDateTime } from "../../lib/dates";
import { type Activity, TYPE_LABELS, useSaveActivity } from "./api";
import { searchRecords } from "./search";
import { ACTIVITY_TYPES, type ActivityData, type ActivityFields, activitySchema } from "./schema";

type Props = {
  /** The contact or deal of the page the form is opened on. Without one, the form asks. */
  record?: { kind: "contact" | "deal"; id: number; name: string };
  activity?: Activity;
  onClose: () => void;
};

export function ActivityForm({ record, activity, onClose }: Props) {
  const save = useSaveActivity(activity?.id);
  const fixed = activity?.record ?? record;
  const form = useForm<ActivityFields, unknown, ActivityData>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      record: fixed ? { kind: fixed.kind, id: fixed.id, name: fixed.name } : null,
      type: activity && activity.type !== "stage_change" ? activity.type : "note",
      description: activity?.description ?? "",
      happened_at: toLocalDateTime(activity?.happened_at ?? new Date().toISOString()),
      follow_up_date: activity?.follow_up_date ?? "",
    },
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
          <Field label="Type" error={errors.type?.message}>
            {(input) => (
              <select {...input} {...form.register("type")}>
                {ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="When" error={errors.happened_at?.message}>
            {(input) => <input {...input} type="datetime-local" className="num" {...form.register("happened_at")} />}
          </Field>
        </FormRow>
        <Field label="Description" error={errors.description?.message}>
          {(input) => <textarea {...input} {...form.register("description")} />}
        </Field>
        <Field label="Follow-up date" error={errors.follow_up_date?.message}>
          {(input) => <input {...input} type="date" className="num" {...form.register("follow_up_date")} />}
        </Field>
        <FormActions error={errors.root?.message} saving={form.formState.isSubmitting} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
