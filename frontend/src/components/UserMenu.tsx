import * as Dialog from "@radix-ui/react-dialog";
import { LogOut } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { session, signOut, subscribe } from "../auth/session";
import { Segmented } from "./Segmented";
import { currentTheme, setTheme, type Theme } from "./theme";
import styles from "./UserMenu.module.css";

const themes: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

/** Who is signed in, the theme and signing out, under the first letter of their email. */
export function UserMenu() {
  const { account } = useSyncExternalStore(subscribe, session);
  const [theme, setChosen] = useState(currentTheme);
  if (!account) return null;

  function choose(next: Theme) {
    setTheme(next);
    setChosen(next);
  }

  return (
    <Dialog.Root modal={false}>
      <div className={styles.anchor}>
        <Dialog.Trigger className={styles.button} aria-label={`Menu for ${account.email}`}>
          {account.email.charAt(0).toUpperCase()}
        </Dialog.Trigger>
        <Dialog.Content className={styles.menu} aria-describedby={undefined}>
          <Dialog.Title className={styles.email} title={account.email}>
            {account.email}
          </Dialog.Title>
          <Segmented label="Theme" options={themes} value={theme} onChange={choose} />
          <button type="button" className={styles.signOut} onClick={() => signOut()}>
            <LogOut size={16} aria-hidden />
            Sign out
          </button>
        </Dialog.Content>
      </div>
    </Dialog.Root>
  );
}
