import { Draggable } from "@hello-pangea/dnd";
import { Calendar } from "lucide-react";
import { memo } from "react";
import { Tag } from "../../components/Tag";
import { today } from "../../lib/dates";
import { formatDate, formatMoney } from "../../lib/format";
import { ProbabilityPill } from "../deals/ProbabilityPill";
import { isLate, isOpen } from "../deals/stages";
import type { Card as Deal } from "./board";
import styles from "./Card.module.css";

type Props = { deal: Deal; index: number; held?: number; onOpen: (id: number) => void };

export const Card = memo(function Card({ deal, index, held, onOpen }: Props) {
  const late = isLate(deal, today());
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(drag, snapshot) => (
        // The whole card is the drag handle, and a button that opens the deal.
        <div
          role="button"
          tabIndex={0}
          ref={drag.innerRef}
          {...drag.draggableProps}
          {...drag.dragHandleProps}
          style={
            held ? { ...drag.draggableProps.style, transform: `translate(0px, ${held}px)` } : drag.draggableProps.style
          }
          className={styles.holder}
          onClick={() => onOpen(deal.id)}
          // During a keyboard drag the library claims Enter, which then doesn't open the deal.
          onKeyDown={(event) => event.key === "Enter" && !event.defaultPrevented && onOpen(deal.id)}
        >
          {/* The inner box tilts: the outer one is positioned by the library. */}
          <article
            className={[
              styles.card,
              snapshot.isDragging && !snapshot.isDropAnimating ? styles.lifted : "",
              deal.stage === "lost" ? styles.muted : "",
            ].join(" ")}
          >
            <h3 className={styles.name}>{deal.name}</h3>
            <p className={styles.organization}>{deal.organization_name}</p>
            <div className={styles.row}>
              <span className={`num ${styles.value}`}>{formatMoney(deal.value_cents)}</span>
              {isOpen(deal.stage) && <ProbabilityPill probability={deal.probability} />}
            </div>
            <div className={late ? `${styles.date} ${styles.late}` : styles.date}>
              <Calendar size={13} strokeWidth={1.8} aria-hidden />
              <span className="num">{formatDate(deal.close_date)}</span>
              {late && (
                <span className={styles.tag}>
                  <Tag>Late</Tag>
                </span>
              )}
            </div>
          </article>
        </div>
      )}
    </Draggable>
  );
});
