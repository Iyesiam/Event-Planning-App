"use client";

import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download, Inbox, Rows3, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { Button } from "./Button";
import { Select } from "./Field";
import { IconCircle } from "./IconCircle";
import { EmptyState, ErrorState } from "./States";

export type SortState = { key: string; order: "asc" | "desc" };

export type Column<T> = {
  key: string;
  header: string;
  /** Click the header to sort by this column */
  sortable?: boolean;
  align?: "left" | "right";
  /** Extra classes for the cells, e.g. a width or "hidden md:table-cell" */
  className?: string;
  render: (row: T) => ReactNode;
};

const PAGE_SIZES = [10, 20, 50, 100];

type Props<T> = {
  /** Names the table for screen readers, e.g. "Users" */
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading: boolean;
  error?: string;
  onRetry?: () => void;

  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  /** Filter controls shown next to the search box */
  filters?: ReactNode;
  /** True when a search or filter is narrowing the list */
  filtered?: boolean;
  onClearFilters?: () => void;

  sort: SortState;
  onSort: (sort: SortState) => void;

  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;

  /** Exports every record that matches the current search and filters */
  onExport?: () => Promise<void> | void;
  emptyTitle: string;
  emptyHint?: string;

  /** Clicking anywhere on a row opens this page (Ctrl/⌘-click: a new tab) */
  rowHref?: (row: T) => string;
  /** Or does this, for records without a page of their own */
  onRowClick?: (row: T) => void;
};

// Clicks on these inside a row do their own thing, not open the row
const INTERACTIVE = "a, button, input, select, textarea, label, [role=menu], [role=menuitem], [role=switch], [role=listbox], [role=option]";

/** A row's number, in its own small container */
export function RowNumber({ n }: { n: number }) {
  return (
    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-subtle px-1.5 text-xs font-semibold text-ink-2 tabular-nums transition-colors group-hover:bg-surface">
      {formatNumber(n)}
    </span>
  );
}

/**
 * The list view every module uses: search, filters, sortable columns,
 * rows per page, pagination and export. It holds no data itself, so it works
 * the same whether the page sorts and pages on the server or in the browser.
 */
export function DataTable<T>(props: Props<T>) {
  const { columns, rows, loading, error, sort, page, pageSize, total } = props;
  const [exporting, setExporting] = useState(false);
  const router = useRouter();
  const clickable = !!(props.rowHref || props.onRowClick);

  const openRow = (row: T, e: MouseEvent<HTMLTableRowElement>) => {
    const target = e.target as HTMLElement;
    // menus and dialogs opened from a row live elsewhere in the page; links and buttons act themselves
    if (!e.currentTarget.contains(target) || target.closest(INTERACTIVE)) return;
    // selecting text to copy is not a click
    if (window.getSelection()?.toString()) return;
    const href = props.rowHref?.(row);
    if (href) {
      if (e.metaKey || e.ctrlKey) window.open(href, "_blank", "noopener");
      else router.push(href);
    } else props.onRowClick?.(row);
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const toggleSort = (key: string) =>
    props.onSort({ key, order: sort.key === key && sort.order === "asc" ? "desc" : "asc" });

  const runExport = async () => {
    setExporting(true);
    try {
      await props.onExport?.();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="rounded-card bg-surface shadow-card">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 p-4 sm:p-5">
        <SearchBox value={props.search} onChange={props.onSearch} placeholder={props.searchPlaceholder} />
        {props.filters}
        {props.filtered && props.onClearFilters && (
          <Button variant="ghost" size="sm" icon={X} className="h-10" onClick={props.onClearFilters}>
            Clear
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Select
            label="Rows per page"
            icon={Rows3}
            value={pageSize}
            onChange={(e) => props.onPageSize(Number(e.target.value))}
            className="w-[8.75rem]"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} rows
              </option>
            ))}
          </Select>
          {props.onExport && (
            <Button variant="secondary" size="sm" icon={Download} className="h-10" onClick={runExport} loading={exporting} disabled={total === 0}>
              Export
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto px-2 sm:px-3">
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm" aria-label={props.label} aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col" className="w-14 rounded-l-full bg-subtle py-3 pr-2 pl-5 text-left text-xs font-semibold text-muted">
                No.
              </th>
              {columns.map((column, index) => {
                const active = sort.key === column.key;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={column.sortable ? (active ? (sort.order === "asc" ? "ascending" : "descending") : "none") : undefined}
                    className={cn(
                      "bg-subtle px-3 py-3 text-xs font-semibold text-muted",
                      index === columns.length - 1 && "rounded-r-full pr-5",
                      column.align === "right" ? "text-right" : "text-left",
                      column.className,
                    )}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={cn("-mx-1.5 inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 hover:text-ink", active && "text-ink")}
                      >
                        {column.header}
                        <IconCircle
                          icon={active ? (sort.order === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown}
                          size="xs"
                          tone={active ? "ink" : "surface"}
                        />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={cn("transition-opacity", loading && rows.length > 0 && "opacity-50")}>
            {!error &&
              rows.map((row, rowIndex) => (
                <tr key={props.rowKey(row)} className={cn("group", clickable && "cursor-pointer")} onClick={clickable ? (e) => openRow(row, e) : undefined}>
                  {/* counts on across pages: page 2 of 10 rows starts at 11 */}
                  <td className="border-b border-line py-3.5 pr-2 pl-5 align-middle group-last:border-b-0 group-hover:bg-subtle/60">
                    <RowNumber n={from + rowIndex} />
                  </td>
                  {columns.map((column, index) => (
                    <td
                      key={column.key}
                      className={cn(
                        "border-b border-line px-3 py-3.5 align-middle text-ink-2 group-last:border-b-0 group-hover:bg-subtle/60",
                        index === columns.length - 1 && "pr-3",
                        column.align === "right" && "text-right",
                        column.className,
                      )}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            {!error &&
              loading &&
              rows.length === 0 &&
              Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>
                  <td className="border-b border-line py-4 pr-2 pl-5">
                    <div className="h-4 w-6 animate-pulse rounded-full bg-subtle" />
                  </td>
                  {columns.map((column, index) => (
                    <td key={column.key} className={cn("border-b border-line px-3 py-4", column.className)}>
                      <div className="h-4 animate-pulse rounded-full bg-subtle" style={{ width: `${index === 0 ? 70 : 45}%` }} />
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={props.onRetry} />
      ) : !loading && rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={props.filtered ? "Nothing matches your search or filters" : props.emptyTitle}
          hint={props.filtered ? "Try a different search, or clear the filters." : props.emptyHint}
          action={
            props.filtered &&
            props.onClearFilters && (
              <Button variant="secondary" size="sm" icon={X} onClick={props.onClearFilters}>
                Clear search and filters
              </Button>
            )
          }
        />
      ) : null}

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <p className="text-sm text-muted" aria-live="polite">
          {total === 0 ? "No records" : `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)}`}
        </p>
        <Pagination page={page} pages={pages} onPage={props.onPage} />
      </div>
    </div>
  );
}

/** Keeps typing instant and tells the page 300 ms after the user stops. */
function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // The page can reset the search (Clear filters)
  useEffect(() => setText(value), [value]);

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onChangeRef.current(text), 300);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <div className="relative w-full sm:w-72">
      <IconCircle icon={Search} size="sm" className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border border-line bg-surface pr-4 pl-10 text-sm text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-ink focus:ring-4 focus:ring-ink/5 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
      />
    </div>
  );
}

/** 1 … 4 5 6 … 12 */
function pageList(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const list: (number | "gap")[] = [1];
  const start = Math.max(2, Math.min(page - 1, pages - 4));
  const end = Math.min(pages - 1, Math.max(page + 1, 5));
  if (start > 2) list.push("gap");
  for (let p = start; p <= end; p++) list.push(p);
  if (end < pages - 1) list.push("gap");
  list.push(pages);
  return list;
}

function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const step = "inline-flex size-9 items-center justify-center rounded-full text-sm font-semibold transition-colors";
  return (
    <nav aria-label="Pagination" className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={cn(step, "bg-subtle text-ink-2 hover:bg-line disabled:pointer-events-none disabled:opacity-40")}
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      {pageList(page, pages).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-faint" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPage(item)}
            aria-current={item === page ? "page" : undefined}
            aria-label={`Page ${item}`}
            className={cn(step, item === page ? "bg-ink text-on-ink" : "bg-subtle text-ink-2 hover:bg-line")}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onPage(page + 1)}
        disabled={page >= pages}
        aria-label="Next page"
        className={cn(step, "bg-subtle text-ink-2 hover:bg-line disabled:pointer-events-none disabled:opacity-40")}
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </nav>
  );
}
