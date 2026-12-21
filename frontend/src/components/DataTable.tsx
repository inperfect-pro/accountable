import { type ColumnDef, tableFeatures, useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import styles from "./DataTable.module.css";
import type { Order } from "./useListParams";

export type Column<Row> = {
  /** The name the server sorts by. */
  key: string;
  title: string;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
};

type Props<Row> = {
  columns: Column<Row>[];
  rows: Row[];
  sort: string;
  order: Order;
  onSort: (key: string) => void;
  onOpen: (row: Row) => void;
  onEdit: (row: Row) => void;
  onDelete: (row: Row) => void;
};

// Sorting and paging happen on the server, so the table needs none of the optional features.
const features = tableFeatures({});

export function DataTable<Row extends { id: number; name: string }>({
  columns,
  rows,
  sort,
  order,
  onSort,
  onOpen,
  onEdit,
  onDelete,
}: Props<Row>) {
  const definitions: ColumnDef<typeof features, Row>[] = columns.map((column) => ({
    id: column.key,
    header: column.title,
    cell: ({ row }) => column.cell(row.original),
  }));
  const table = useTable({ features, columns: definitions, data: rows, getRowId: (row) => String(row.id) });
  const numeric = new Set(columns.filter((column) => column.numeric).map((column) => column.key));

  function open(event: MouseEvent, row: Row) {
    // Links and buttons in the row do their own thing; selecting text shouldn't open anything.
    if ((event.target as HTMLElement).closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    onOpen(row);
  }

  return (
    <table className={styles.table}>
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const sorted = header.column.id === sort;
              const Arrow = order === "asc" ? ArrowUp : ArrowDown;
              return (
                <th
                  key={header.id}
                  className={numeric.has(header.column.id) ? styles.numeric : undefined}
                  aria-sort={sorted ? (order === "asc" ? "ascending" : "descending") : undefined}
                >
                  <button type="button" onClick={() => onSort(header.column.id)}>
                    <table.FlexRender header={header} />
                    {sorted && <Arrow size={13} aria-hidden />}
                  </button>
                </th>
              );
            })}
            <th>
              <span className={styles.hidden}>Actions</span>
            </th>
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id} onClick={(event) => open(event, row.original)}>
            {row.getAllCells().map((cell) => (
              <td key={cell.id} className={numeric.has(cell.column.id) ? `${styles.numeric} num` : undefined}>
                <table.FlexRender cell={cell} />
              </td>
            ))}
            <td className={styles.actions}>
              <button
                type="button"
                aria-label={`Edit ${row.original.name}`}
                title="Edit"
                onClick={() => onEdit(row.original)}
              >
                <Pencil size={15} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Delete ${row.original.name}`}
                title="Delete"
                onClick={() => onDelete(row.original)}
              >
                <Trash2 size={15} aria-hidden />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
