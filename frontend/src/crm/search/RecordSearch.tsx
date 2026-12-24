import { useCombobox } from "downshift";
import { Search } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { useNavigate } from "react-router";
import box from "../../components/SearchBox.module.css";
import { StagePill } from "../deals/StagePill";
import { type Found, type Matches, useSearch } from "./api";
import styles from "./RecordSearch.module.css";

const HINT = "Find an organization, contact or deal";

const GROUPS = [
  { kind: "organizations", label: "Organizations" },
  { kind: "contacts", label: "Contacts" },
  { kind: "deals", label: "Deals" },
] as const;

type Result = Found & { path: string };

/** What was typed, 250 ms after typing stops. Nothing at once, when the box is emptied. */
function useSettled(text: string) {
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), text ? 250 : 0);
    return () => clearTimeout(timer);
  }, [text]);
  return text && settled;
}

/** Finds any record by its name, and opens the one that is chosen. */
export function RecordSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const { data, isError } = useSearch(useSettled(text.trim()));

  const groups = GROUPS.map(({ kind, label }) => {
    const { items, total }: Matches = data?.results[kind] ?? { items: [], total: 0 };
    return { label, total, results: items.map((item): Result => ({ ...item, path: `/${kind}/${item.id}` })) };
  }).filter((group) => group.results.length > 0);
  const items = groups.flatMap((group) => group.results);

  const combobox = useCombobox<Result>({
    items,
    // Choosing a record opens it, and the box is then ready for the next search.
    selectedItem: null,
    itemToString: (item) => item?.name ?? "",
    itemToKey: (item) => item?.path,
    // Only a copy: Downshift keeps the text itself, so that no letter is lost when typing fast.
    onInputValueChange: ({ inputValue }) => setText(inputValue),
    onSelectedItemChange: ({ selectedItem }) => {
      if (selectedItem) navigate(selectedItem.path);
    },
    stateReducer: (state, { type, changes }) => {
      // Leaving the box would choose the result that the arrows are on.
      if (type === useCombobox.stateChangeTypes.InputBlur)
        return { ...changes, selectedItem: null, inputValue: state.inputValue };
      return changes.selectedItem ? { ...changes, inputValue: "" } : changes;
    },
  });

  const open = combobox.isOpen && (isError || data !== undefined);
  return (
    <div className={styles.search}>
      <div className={box.box}>
        <Search size={16} aria-hidden />
        <input
          {...combobox.getInputProps({ "aria-label": HINT, "aria-expanded": open })}
          type="text"
          placeholder={HINT}
        />
      </div>
      <div className={open ? styles.panel : styles.closed}>
        <div {...combobox.getMenuProps({ "aria-label": "Search results" })} className={styles.results}>
          {open &&
            groups.map((group) => (
              <Group key={group.label} label={group.label} total={group.total} shown={group.results.length}>
                {group.results.map((item) => {
                  const index = items.indexOf(item);
                  return (
                    <li
                      key={item.path}
                      {...combobox.getItemProps({ item, index })}
                      className={combobox.highlightedIndex === index ? styles.highlighted : undefined}
                    >
                      <span className={styles.name}>{item.name}</span>
                      {item.organization_name && <span className={styles.detail}>{item.organization_name}</span>}
                      {item.stage && <StagePill stage={item.stage} />}
                    </li>
                  );
                })}
              </Group>
            ))}
        </div>
        {open && items.length === 0 && (
          <p role="status" aria-label="Search" className={styles.message}>
            {isError ? "Search didn't work. Try again." : `Nothing found for ${data?.text}`}
          </p>
        )}
      </div>
    </div>
  );
}

type GroupProps = { label: string; total: number; shown: number; children: ReactNode };

function Group({ label, total, shown, children }: GroupProps) {
  const id = useId();
  return (
    <ul role="group" aria-labelledby={id} className={styles.group}>
      <li role="presentation" id={id} className={styles.label}>
        {label}
      </li>
      {children}
      {total > shown && (
        <li role="presentation" className={styles.more}>
          First {shown} of {total}. Keep typing to narrow it down.
        </li>
      )}
    </ul>
  );
}
