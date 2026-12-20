import { type ReactNode, useId } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../api/client";
import styles from "./Form.module.css";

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

export function FormRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

type ActionsProps = { error?: string; saving: boolean; onCancel: () => void };

export function FormActions({ error, saving, onCancel }: ActionsProps) {
  return (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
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
  if (!placed) setError("root", { message: error instanceof Error ? error.message : "Something went wrong." });
}
