import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { TableHead } from "@/components/ui/table";

export type SortDir = "asc" | "desc";
export type SortState = { sortBy?: string; sortOrder?: SortDir };

// Click a column once for ascending, again for descending, a third time to clear.
export function useSort(initial: SortState = {}) {
  const [sort, setSort] = useState<SortState>(initial);
  const toggle = (key: string) =>
    setSort((s) => {
      if (s.sortBy !== key) return { sortBy: key, sortOrder: "asc" };
      if (s.sortOrder === "asc") return { sortBy: key, sortOrder: "desc" };
      return {};
    });
  return { sort, toggle, setSort };
}

// Sorts rows in the browser, for lists that are loaded in full.
export function sortRows<T>(rows: T[], sort: SortState, get: (row: T, key: string) => unknown): T[] {
  if (!sort.sortBy) return rows;
  const dir = sort.sortOrder === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = get(a, sort.sortBy!);
    const y = get(b, sort.sortBy!);
    if (x == null || x === "") return 1;
    if (y == null || y === "") return -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" }) * dir;
  });
}

type Props = React.ThHTMLAttributes<HTMLTableCellElement> & {
  sortKey: string;
  sort: SortState;
  onSort: (key: string) => void;
};

export function SortableTh({ sortKey, sort, onSort, className, children, ...rest }: Props) {
  const active = sort.sortBy === sortKey;
  const Icon = !active ? ArrowUpDown : sort.sortOrder === "desc" ? ArrowDown : ArrowUp;
  return (
    <th
      {...rest}
      className={cn(className, "cursor-pointer select-none")}
      aria-sort={active ? (sort.sortOrder === "desc" ? "descending" : "ascending") : "none"}
      onClick={() => onSort(sortKey)}
    >
      <span className="inline-flex items-center gap-1 hover:text-foreground">
        {children}
        <Icon className={cn("h-3 w-3", active ? "opacity-100" : "opacity-40")} />
      </span>
    </th>
  );
}

// Same as SortableTh, but renders the shadcn <TableHead> so it matches those tables.
export function SortableHead({ sortKey, sort, onSort, className, children, ...rest }: Props) {
  const active = sort.sortBy === sortKey;
  const Icon = !active ? ArrowUpDown : sort.sortOrder === "desc" ? ArrowDown : ArrowUp;
  return (
    <TableHead
      {...rest}
      className={cn(className, "cursor-pointer select-none")}
      aria-sort={active ? (sort.sortOrder === "desc" ? "descending" : "ascending") : "none"}
      onClick={() => onSort(sortKey)}
    >
      <span className="inline-flex items-center gap-1 hover:text-foreground">
        {children}
        <Icon className={cn("h-3 w-3", active ? "opacity-100" : "opacity-40")} />
      </span>
    </TableHead>
  );
}
