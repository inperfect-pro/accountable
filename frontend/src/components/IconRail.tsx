import type { LucideIcon } from "lucide-react";
import { Check } from "lucide-react";
import { NavLink } from "react-router";
import styles from "./IconRail.module.css";
import { ModeToggle } from "./ModeToggle";

export type RailItem = { path: string; label: string; icon: LucideIcon };

export function IconRail({ items }: { items: RailItem[] }) {
  return (
    <aside className={styles.rail}>
      <div className={styles.pinned}>
        <span className={styles.mark} role="img" aria-label="Accountable">
          <Check size={16} strokeWidth={3} aria-hidden />
        </span>
        <nav className={styles.items} aria-label="Sections">
          {items.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) => (isActive ? `${styles.item} ${styles.active}` : styles.item)}
            >
              <Icon size={20} strokeWidth={1.8} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <ModeToggle />
      </div>
    </aside>
  );
}
