import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./SearchBox.module.css";

type Props = { value: string; onChange: (value: string) => void; label: string };

/** Searches 250 ms after typing stops. */
export function SearchBox({ value, onChange, label }: Props) {
  const [text, setText] = useState(value);
  const sent = useRef(value);
  const report = useRef(onChange);

  useEffect(() => {
    report.current = onChange;
  });

  // The URL changed some other way, such as the back button.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = text;
      report.current(text);
    }, 250);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <label className={styles.box}>
      <Search size={16} aria-hidden />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </label>
  );
}
