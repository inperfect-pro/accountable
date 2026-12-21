import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCombobox } from "downshift";
import { useId, useState } from "react";
import styles from "./EntityPicker.module.css";

export type Entity = { id: number | string; name: string; hint?: string | null };

type Props<Item extends Entity> = {
  label: string;
  /** The chosen record, which needs only an id and a name. */
  value: Entity | null;
  onChange: (item: Item | null) => void;
  /** Identifies what `search` looks through, to keep its results. */
  searchKey: readonly unknown[];
  search: (text: string) => Promise<Item[]>;
  error?: string;
};

/** A searchable picker: type to find a record. */
export function EntityPicker<Item extends Entity>({ label, value, onChange, searchKey, search, error }: Props<Item>) {
  const errorId = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const { data: items = [] } = useQuery({
    queryKey: ["picker", ...searchKey, text],
    queryFn: () => search(text),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const combobox = useCombobox<Entity>({
    items,
    selectedItem: value,
    itemToString: (item) => item?.name ?? "",
    onSelectedItemChange: ({ selectedItem }) => onChange((selectedItem as Item | undefined) ?? null),
    onInputValueChange: ({ inputValue, type }) => {
      if (type !== useCombobox.stateChangeTypes.InputChange) return;
      setText(inputValue);
      if (inputValue === "") onChange(null);
    },
    onIsOpenChange: ({ isOpen }) => {
      setOpen(isOpen ?? false);
      if (!isOpen) setText("");
    },
  });

  return (
    <div className={styles.picker}>
      <label {...combobox.getLabelProps()}>{label}</label>
      <input
        {...combobox.getInputProps({
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? errorId : undefined,
        })}
        placeholder="Type to search"
      />
      <ul {...combobox.getMenuProps()} className={combobox.isOpen ? styles.menu : styles.closed}>
        {combobox.isOpen &&
          items.map((item, index) => (
            <li
              key={item.id}
              {...combobox.getItemProps({ item, index })}
              className={combobox.highlightedIndex === index ? styles.highlighted : undefined}
            >
              {item.name}
              {item.hint && <span>{item.hint}</span>}
            </li>
          ))}
        {combobox.isOpen && items.length === 0 && <li className={styles.none}>No matches</li>}
      </ul>
      {error && (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}
