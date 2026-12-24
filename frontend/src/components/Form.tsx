import { type ChangeEvent, type InputHTMLAttributes, type ReactNode, useId, useState } from "react";
import type { FieldValues, Path, UseFormReturn, UseFormSetError } from "react-hook-form";
import { ApiError } from "../api/client";
import styles from "./Form.module.css";

/** The type of the form's own error when the record has changed since the form was opened. */
const CONFLICT = "conflict";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

type FieldProps = {
  label: string;
  error?: string;
  /** Renders the input, with the id and attributes that tie it to the label and error. */
  children: (input: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
};

export function Field({ label, error, children }: FieldProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <span id={`${id}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

/** A field of `form`, by its name: it shows the field's error from the form's state. */
type Registered<Values extends FieldValues, Output> = {
  form: UseFormReturn<Values, unknown, Output>;
  name: Path<Values>;
  label: string;
};

const errorOf = <Values extends FieldValues, Output>(
  form: UseFormReturn<Values, unknown, Output>,
  name: Path<Values>,
) => form.getFieldState(name, form.formState).error?.message;

export function Input<Values extends FieldValues, Output>({
  form,
  name,
  label,
  ...attributes
}: Registered<Values, Output> & Omit<InputHTMLAttributes<HTMLInputElement>, keyof Registered<Values, Output>>) {
  return (
    <Field label={label} error={errorOf(form, name)}>
      {(input) => <input {...input} {...attributes} {...form.register(name)} />}
    </Field>
  );
}

export function TextArea<Values extends FieldValues, Output>({ form, name, label }: Registered<Values, Output>) {
  return (
    <Field label={label} error={errorOf(form, name)}>
      {(input) => <textarea {...input} {...form.register(name)} />}
    </Field>
  );
}

type SelectProps<Values extends FieldValues, Output, Option extends string> = Registered<Values, Output> & {
  options: readonly Option[];
  labels: Record<Option, string>;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
};

export function Select<Values extends FieldValues, Output, Option extends string>({
  form,
  name,
  label,
  options,
  labels,
  onChange,
}: SelectProps<Values, Output, Option>) {
  return (
    <Field label={label} error={errorOf(form, name)}>
      {(input) => (
        <select {...input} {...form.register(name, { onChange })}>
          {options.map((option) => (
            <option key={option} value={option}>
              {labels[option]}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function FormRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

type ActionsProps<Values extends FieldValues, Output> = {
  form: UseFormReturn<Values, unknown, Output>;
  onCancel: () => void;
  /** Replaces what is in the form with the record as it is now, once someone else has changed it. */
  loadLatest?: () => Promise<void>;
};

/** Why saving failed, if it did, above Cancel and Save. */
export function FormActions<Values extends FieldValues, Output>({
  form,
  onCancel,
  loadLatest,
}: ActionsProps<Values, Output>) {
  const { errors, isSubmitting } = form.formState;
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      await loadLatest!();
    } catch (error) {
      form.setError("root", { type: CONFLICT, message: messageOf(error) });
    }
    setLoading(false);
  }

  return (
    <>
      {errors.root && (
        <div className={styles.saveError}>
          <p role="alert" className={styles.error}>
            {errors.root.message}
          </p>
          {loadLatest && errors.root.type === CONFLICT && (
            <button type="button" className="btn btn-quiet" onClick={load} disabled={loading || isSubmitting}>
              Load the latest version
            </button>
          )}
        </div>
      )}
      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={isSubmitting || loading}>
          Save
        </button>
      </div>
    </>
  );
}

/**
 * Puts the server's errors next to their fields. `fields` maps a name the server
 * uses to the form's name for it; an error for no field goes above the buttons.
 */
export function showServerErrors<Values extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<Values>,
  values: Values,
  fields: Record<string, string> = {},
) {
  const errors = error instanceof ApiError ? error.errors : {};
  let placed = false;
  for (const [name, message] of Object.entries(errors)) {
    const field = fields[name] ?? name;
    if (field in values) {
      setError(field as Path<Values>, { message });
      placed = true;
    }
  }
  if (!placed)
    setError("root", {
      type: error instanceof ApiError && error.status === 409 ? CONFLICT : "server",
      message: messageOf(error),
    });
}
