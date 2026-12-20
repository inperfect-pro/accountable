import * as Dialog from "@radix-ui/react-dialog";
import styles from "./ConfirmDelete.module.css";

type Props = {
  name: string;
  /** What will happen to linked records; undefined while it is being counted. */
  message: string | undefined;
  error?: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDelete({ name, message, error, pending, onConfirm, onCancel }: Props) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog}>
          <Dialog.Title className={styles.title}>Delete {name}?</Dialog.Title>
          <Dialog.Description className={styles.message}>{message ?? "Checking linked records…"}</Dialog.Description>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <Dialog.Close className="btn btn-quiet">Cancel</Dialog.Close>
            <button type="button" className="btn btn-danger" disabled={!message || pending} onClick={onConfirm}>
              Delete
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
