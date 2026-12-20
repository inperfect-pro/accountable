import { DragDropContext, type DraggableLocation, type DropResult } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { formatMoney, plural } from "../../lib/format";
import { DealForm } from "../deals/DealForm";
import type { Stage } from "../deals/stages";
import { useBoard, useMoveCard } from "./api";
import { totals } from "./board";
import { Column, type Gap, type Slot } from "./Column";
import styles from "./PipelinePage.module.css";

/** Measures where a card would land, from the heights of the cards above the drop point. */
function slotAt(dealId: string, to: DraggableLocation): (Slot & { stage: Stage }) | undefined {
  const dragged = document.querySelector<HTMLElement>(`[data-rfd-draggable-id="${dealId}"]`);
  const list = document.querySelector(`[data-rfd-droppable-id="${to.droppableId}"]`);
  if (!dragged || !list) return;
  const gap = parseFloat(getComputedStyle(dragged).marginBottom);
  const others = [...list.querySelectorAll<HTMLElement>("[data-rfd-draggable-id]")].filter((card) => card !== dragged);
  // Exact heights: offsetHeight rounds, which leaves the cards a pixel out.
  const heightOf = (card: HTMLElement) => card.getBoundingClientRect().height;
  const top = others.slice(0, to.index).reduce((height, card) => height + heightOf(card) + gap, 0);
  return { stage: to.droppableId as Stage, top, height: heightOf(dragged) };
}

export function PipelinePage() {
  const { data: board, error } = useBoard();
  const move = useMoveCard();
  const navigate = useNavigate();
  const [adding, setAdding] = useState<Stage>();
  const [slot, setSlot] = useState<ReturnType<typeof slotAt>>();
  const [origin, setOrigin] = useState<Gap & { stage: Stage }>();
  const open = useCallback((id: number) => navigate(`/deals/${id}`), [navigate]);

  function drop({ draggableId, source, destination }: DropResult) {
    setSlot(undefined);
    setOrigin(undefined);
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    move(Number(draggableId), destination.droppableId as Stage, destination.index);
  }

  if (!board) return <>{error && <EmptyState message={error.message} />}</>;

  const figures = totals(board);

  return (
    <>
      <PageHeader title="Pipeline" subtitle={plural(figures.open.count, "open deal")}>
        <div className={styles.figure} role="group" aria-label="Total value">
          <span>Total value</span>
          <b className="num">{formatMoney(figures.open.value_cents)}</b>
        </div>
        <div className={styles.figure} role="group" aria-label="Expected revenue">
          <span>Expected revenue</span>
          <b className="num">{formatMoney(figures.open.expected_cents)}</b>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding("new")}>
          <Plus size={16} aria-hidden /> New deal
        </button>
      </PageHeader>
      <DragDropContext
        onDragStart={({ draggableId, source }) => {
          const from = slotAt(draggableId, source);
          setSlot(from);
          setOrigin(from && { ...from, index: source.index });
        }}
        onDragUpdate={({ draggableId, destination }) =>
          setSlot(destination ? slotAt(draggableId, destination) : undefined)
        }
        onDragEnd={drop}
      >
        <div className={styles.board}>
          {board.columns.map((column) => (
            <Column
              key={column.stage}
              column={column}
              totals={figures.byStage[column.stage]}
              slot={slot?.stage === column.stage ? slot : undefined}
              gap={origin?.stage === column.stage && slot?.stage !== column.stage ? origin : undefined}
              onAdd={() => setAdding(column.stage)}
              onOpen={open}
            />
          ))}
        </div>
      </DragDropContext>
      {adding && <DealForm stage={adding} onClose={() => setAdding(undefined)} />}
    </>
  );
}
