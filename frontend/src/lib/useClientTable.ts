"use client";

import { useMemo, useState } from "react";
import type { SortState } from "@/components/ui/DataTable";

type Options<T> = {
  /** The text a search should look through */
  searchText: (row: T) => string;
  /** How to read the value each sortable column sorts by */
  sortValue: Record<string, (row: T) => string | number>;
  initialSort: SortState;
  /** Extra filtering from the page's own filter controls */
  filter?: (row: T) => boolean;
};

/**
 * Search, sort and paging done in the browser, for lists small enough to load
 * whole. Returns exactly the props <DataTable> needs, plus `matching`: every
 * row that passes the search and filters, for export.
 */
export function useClientTable<T>(all: T[], { searchText, sortValue, initialSort, filter }: Options<T>) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortState>(initialSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const matching = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const rows = all.filter(
      (row) => (!filter || filter(row)) && (!needle || searchText(row).toLowerCase().includes(needle)),
    );
    const read = sortValue[sort.key];
    if (read) {
      const direction = sort.order === "asc" ? 1 : -1;
      rows.sort((a, b) => {
        const x = read(a);
        const y = read(b);
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * direction;
      });
    }
    return rows;
    // searchText / sortValue / filter are recreated each render; their inputs are listed instead
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, search, sort, filter]);

  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const current = Math.min(page, pages);

  return {
    matching,
    table: {
      rows: matching.slice((current - 1) * pageSize, current * pageSize),
      total: matching.length,
      search,
      onSearch: (value: string) => {
        setSearch(value);
        setPage(1);
      },
      sort,
      onSort: setSort,
      page: current,
      pageSize,
      onPage: setPage,
      onPageSize: (size: number) => {
        setPageSize(size);
        setPage(1);
      },
    },
    resetSearch: () => {
      setSearch("");
      setPage(1);
    },
    resetPage: () => setPage(1),
  };
}
