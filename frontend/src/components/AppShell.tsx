import type { ReactNode } from "react";
import styles from "./AppShell.module.css";
import { IconRail, type RailItem } from "./IconRail";
import { TopBar } from "./TopBar";

type Props = { items: RailItem[]; search: ReactNode; children: ReactNode };

export function AppShell({ items, search, children }: Props) {
  return (
    <div className={styles.shell}>
      <IconRail items={items} />
      <main className={styles.main}>
        <TopBar search={search} />
        {children}
      </main>
    </div>
  );
}
