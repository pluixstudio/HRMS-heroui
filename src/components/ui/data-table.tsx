"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type RowSelectionState,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";

function resolveUpdater<T>(updater: Updater<T>, state: T): T {
  return typeof updater === "function"
    ? (updater as (prev: T) => T)(state)
    : updater;
}
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

const SKELETON_ROW_COUNT = 6;
const ROW_HEIGHT_CLASS = "h-12";

export type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  loading?: boolean;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (state: RowSelectionState) => void;
  sorting?: SortingState;
  onSortingChange?: (state: SortingState) => void;
  getRowId?: (row: TData, index: number) => string;
  onRowClick?: (row: TData) => void;
  className?: string;
  /** Include leading checkbox column for bulk select */
  enableRowSelection?: boolean;
};

function DataTable<TData, TValue>({
  columns,
  data,
  loading,
  rowSelection,
  onRowSelectionChange,
  sorting,
  onSortingChange,
  getRowId,
  onRowClick,
  className,
  enableRowSelection = true,
}: DataTableProps<TData, TValue>) {
  const [internalSort, setInternalSort] = React.useState<SortingState>([]);
  const [internalSel, setInternalSel] = React.useState<RowSelectionState>({});
  const sortingState = sorting ?? internalSort;
  const rowSelState = rowSelection ?? internalSel;

  const handleSortingChange: OnChangeFn<SortingState> = React.useCallback(
    (updater) => {
      if (onSortingChange) {
        onSortingChange(resolveUpdater(updater, sortingState));
      } else {
        setInternalSort((prev) => resolveUpdater(updater, prev));
      }
    },
    [onSortingChange, sortingState]
  );

  const handleRowSelectionChange: OnChangeFn<RowSelectionState> =
    React.useCallback(
      (updater) => {
        if (onRowSelectionChange) {
          onRowSelectionChange(resolveUpdater(updater, rowSelState));
        } else {
          setInternalSel((prev) => resolveUpdater(updater, prev));
        }
      },
      [onRowSelectionChange, rowSelState]
    );

  const selectionColumn = React.useMemo<ColumnDef<TData, unknown>>(
    () => ({
      id: "select",
      size: 48,
      minSize: 48,
      maxSize: 48,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected()
              ? true
              : table.getIsSomePageRowsSelected()
                ? "indeterminate"
                : false
          }
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          aria-label="Select all rows"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(!!v)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Select row ${row.id}`}
        />
      ),
      enableSorting: false,
    }),
    []
  );

  const tableColumns = React.useMemo((): ColumnDef<TData, TValue>[] => {
    if (!enableRowSelection) return columns;
    return [selectionColumn as ColumnDef<TData, TValue>, ...columns];
  }, [columns, enableRowSelection, selectionColumn]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      sorting: sortingState,
      rowSelection: rowSelState,
    },
    onSortingChange: handleSortingChange,
    onRowSelectionChange: handleRowSelectionChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
    enableRowSelection: enableRowSelection,
    enableSorting: true,
  });

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card shadow-sm",
        className
      )}
    >
      <div className="max-h-[min(70vh,560px)] overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={cn(
                      "whitespace-nowrap text-xs font-medium uppercase tracking-wide text-muted-foreground",
                      header.column.getCanSort() &&
                        "cursor-pointer select-none hover:bg-[#E8F5E9]/40 dark:hover:bg-primary/10"
                    )}
                    style={{ width: header.getSize() }}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    {header.isPlaceholder ? null : (
                      <div className="flex items-center gap-1">
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {header.column.getCanSort() ? (
                          <span className="text-muted-foreground">
                            {header.column.getIsSorted() === "asc" ? (
                              <ArrowUp className="size-3.5" aria-hidden />
                            ) : header.column.getIsSorted() === "desc" ? (
                              <ArrowDown className="size-3.5" aria-hidden />
                            ) : (
                              <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
                            )}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: SKELETON_ROW_COUNT }).map((_, i) => (
                <TableRow key={i} className={ROW_HEIGHT_CLASS}>
                  {tableColumns.map((col, j) => (
                    <TableCell key={j} className="py-3">
                      <Skeleton className={cn("h-4 w-full max-w-[120px]", j === 0 && "w-4 max-w-[1rem]")} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className={cn(
                    ROW_HEIGHT_CLASS,
                    "cursor-pointer transition-colors hover:bg-[#E8F5E9]/50 data-[state=selected]:bg-muted dark:hover:bg-primary/5"
                  )}
                  onClick={() => onRowClick?.(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="py-3">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={tableColumns.length}
                  className="h-24 text-center text-sm text-muted-foreground"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export { DataTable };
