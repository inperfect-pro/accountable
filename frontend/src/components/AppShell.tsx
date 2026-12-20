import type { ReactNode } from "react";
import styles from "./AppShell.module.css";
import { IconRail, type RailItem } from "./IconRail";

export function AppShell({ items, children }: { items: RailItem[]; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <IconRail items={items} />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
