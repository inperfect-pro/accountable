import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { EntityPicker } from "../../components/EntityPicker";
import { Field, FormActions, FormRow, showServerErrors } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { today } from "../../lib/dates";
import { centsToInput } from "../../lib/format";
import { searchContacts } from "../contacts/search";
import { searchOrganizations } from "../organizations/search";
import { type Deal, useSaveDeal } from "./api";
import { type DealData, type DealFields, dealSchema } from "./schema";
import { isOpen, type Stage, STAGE_LABELS, STAGES, USUAL_PROBABILITY } from "./stages";

type Picked = { id: number; name: string };

type Props = {
  deal?: Deal;
  /** Where a new deal starts: a column of the board. */
  stage?: Stage;
  onClose: () => void;
};

const picked = (id: number | null | undefined, name: string | null | undefined): Picked | null =>
  id ? { id, name: name! } : null;

export function DealForm({ deal, stage = "new", onClose }: Props) {
  const save = useSaveDeal(deal?.id);
  const form = useForm<DealFields, unknown, DealData>({
    resolver: zodResolver(dealSchema),
    defaultValues: deal
      ? {
          name: deal.name,
          organization: picked(deal.organization_id, deal.organization_name),
          contact: picked(deal.contact_id, deal.contact_name),
          stage: deal.stage,
          value: centsToInput(deal.value_cents),
          probability: String(deal.probability),
          close_date: deal.close_date,
        }
      : {
          name: "",
          organization: null,
          contact: null,
          stage,
          value: "",
          probability: String(USUAL_PROBABILITY[stage]),
          close_date: isOpen(stage) ? "" : today(),
        },
  });
  const { errors } = form.formState;
  const organization = useWatch({ control: form.control, name: "organization" });

  const chosenStage = useRef<Stage>(deal?.stage ?? stage);
  /** The close date before Won or Lost filled in today, and the today it filled in. */
  const beforeClosing = useRef<{ date: string; filled: string }>(undefined);

  /**
   * A new stage brings its usual probability, and closing brings today's date. Both can be typed over.
   * Going back to an open stage before saving brings back the date closing replaced, unless it was typed over.
   */
  function stageChosen(next: Stage) {
    const was = chosenStage.current;
    chosenStage.current = next;
    form.setValue("probability", String(USUAL_PROBABILITY[next]));
    if (!isOpen(next)) {
      const filled = today();
      if (isOpen(was)) beforeClosing.current = { date: form.getValues("close_date"), filled };
      form.setValue("close_date", filled);
    } else if (!isOpen(was) && beforeClosing.current) {
      if (form.getValues("close_date") === beforeClosing.current.filled) {
        form.setValue("close_date", beforeClosing.current.date);
      }
      beforeClosing.current = undefined;
    }
  }

  const submit = form.handleSubmit(async (data) => {
    try {
      await save.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, form.setError, form.getValues(), {
        organization_id: "organization",
        contact_id: "contact",
        value_cents: "value",
      });
      return;
    }
    toast.success("Deal saved");
    onClose();
  });

  return (
    <SlideOver title={deal ? "Edit deal" : "New deal"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label="Name" error={errors.name?.message}>
          {(input) => <input {...input} {...form.register("name")} />}
        </Field>
        <Controller
          control={form.control}
          name="organization"
          render={({ field }) => (
            <EntityPicker
              label="Organization"
              value={field.value}
              onChange={field.onChange}
              searchKey={["organizations"]}
              search={searchOrganizations}
              error={errors.organization?.message}
            />
          )}
        />
        <Controller
          control={form.control}
          name="contact"
          render={({ field }) => (
            <EntityPicker
              label="Main contact"
              value={field.value}
              onChange={(contact) => {
                field.onChange(contact && { id: contact.id as number, name: contact.name });
                // A contact brings their organization, unless one is already chosen.
                const theirs = contact && "organization" in contact ? (contact.organization as Picked | null) : null;
                if (theirs && !form.getValues("organization")) form.setValue("organization", theirs);
              }}
              searchKey={["contacts", organization?.id ?? null]}
              search={(text) => searchContacts(text, organization?.id)}
              error={errors.contact?.message}
            />
          )}
        />
        <FormRow>
          <Field label="Stage" error={errors.stage?.message}>
            {(input) => (
              <select
                {...input}
                {...form.register("stage", { onChange: (event) => stageChosen(event.target.value as Stage) })}
              >
                {STAGES.map((value) => (
                  <option key={value} value={value}>
                    {STAGE_LABELS[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Probability (%)" error={errors.probability?.message}>
            {(input) => <input {...input} inputMode="numeric" className="num" {...form.register("probability")} />}
          </Field>
        </FormRow>
        <FormRow>
          <Field label="Value ($)" error={errors.value?.message}>
            {(input) => <input {...input} inputMode="decimal" className="num" {...form.register("value")} />}
          </Field>
          <Field label="Close date" error={errors.close_date?.message}>
            {(input) => <input {...input} type="date" className="num" {...form.register("close_date")} />}
          </Field>
        </FormRow>
        <FormActions error={errors.root?.message} saving={form.formState.isSubmitting} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
