import type { ReactNode } from "react";
import styles from "./TopBar.module.css";
import { UserMenu } from "./UserMenu";

/** Above the header of every page. */
export function TopBar({ search }: { search: ReactNode }) {
  return (
    <div className={styles.bar}>
      {search}
      <UserMenu />
    </div>
  );
}
