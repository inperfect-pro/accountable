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
/** The place a card was picked up from. */
export type Gap = Slot & { index: number };

/** The space under each card, as in Card.module.css. */
const CARD_GAP = 8;

type Props = {
  column: Stack;
  totals: Totals;
  slot?: Slot;
  gap?: Gap;
  onAdd: () => void;
  onOpen: (id: number) => void;
};

export function Column({ column: { stage, deals }, totals, slot, gap, onAdd, onOpen }: Props) {
  const id = useId();
  return (
    <section className={styles.column} aria-labelledby={id}>
      <header className={`panel ${styles.header}`} data-stage={stage}>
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
            {gap && <div className={styles.gap} style={{ top: gap.top, height: gap.height }} data-gap aria-hidden />}
            {deals.map((deal, index) => (
              <Card
                key={deal.id}
                deal={deal}
                index={index}
                // The cards below the gap stay put, where the library would close up.
                held={gap && index > gap.index ? gap.height + CARD_GAP : undefined}
                onOpen={onOpen}
              />
            ))}
            {drop.placeholder}
            {deals.length === 0 && !snapshot.isDraggingOver && (
              <p className={styles.empty}>No deals at this stage yet.</p>
            )}
          </div>
        )}
      </Droppable>
    </section>
  );
}
