import { Droppable } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { useId } from "react";
import { formatMoney } from "../../lib/format";
import { StageDot } from "../deals/StagePill";
import { isOpen, STAGE_LABELS } from "../deals/stages";
import type { Column as Stack, Totals } from "./board";
import { Card } from "./Card";
import styles from "./Column.module.css";

/** Where the dragged card will land, measured down from the top of the column's cards. */
export type Slot = { top: number; height: number };

type Props = {
  column: Stack;
  totals: Totals;
  slot?: Slot;
  onAdd: () => void;
  onOpen: (id: number) => void;
};

export function Column({ column: { stage, deals }, totals, slot, onAdd, onOpen }: Props) {
  const id = useId();
  return (
    <section className={styles.column} aria-labelledby={id}>
      <header className={`panel ${styles.header}`}>
        <div className={styles.title}>
          <StageDot stage={stage} />
          <h2 id={id}>{STAGE_LABELS[stage]}</h2>
          <span className={`num ${styles.count}`}>{totals.count}</span>
        </div>
        <p className={`num ${styles.value}`}>{formatMoney(totals.value_cents)}</p>
        <p className={styles.note}>
          {isOpen(stage) ? (
            <>
              Expected <span className="num">{formatMoney(totals.expected_cents)}</span>
            </>
          ) : (
            "Closed in the last 30 days"
          )}
        </p>
        <button type="button" className={styles.add} onClick={onAdd}>
          <Plus size={14} aria-hidden /> Add deal
        </button>
      </header>
      <Droppable droppableId={stage}>
        {(drop, snapshot) => (
          <div ref={drop.innerRef} {...drop.droppableProps} className={styles.cards}>
            {slot && <div className={styles.slot} style={slot} aria-hidden />}
            {deals.map((deal, index) => (
              <Card key={deal.id} deal={deal} index={index} onOpen={onOpen} />
            ))}
            {/* The space the card came from stays as a faint gap. */}
            <div className={snapshot.draggingFromThisWith && !snapshot.isDraggingOver ? styles.gap : undefined}>
              {drop.placeholder}
            </div>
            {deals.length === 0 && !snapshot.isDraggingOver && (
              <p className={styles.empty}>No deals at this stage yet.</p>
            )}
          </div>
        )}
      </Droppable>
    </section>
  );
}
