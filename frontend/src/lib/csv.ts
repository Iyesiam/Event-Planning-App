export type CsvColumn<T> = { header: string; value: (row: T) => string | number | null | undefined };

function cell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet apps from running a cell that starts like a formula.
  // Plain numbers and phone numbers ("+250 788…", "-12.5") are left alone.
  if (/^[=+\-@\t\r]/.test(text) && !/^[+-]?[\d\s.,()-]+$/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Downloads the rows as a CSV file that Excel opens with the right encoding. */
export function downloadCsv<T>(name: string, columns: CsvColumn<T>[], rows: T[]) {
  const lines = [
    ["No.", ...columns.map((c) => cell(c.header))].join(","),
    ...rows.map((row, i) => [i + 1, ...columns.map((c) => cell(c.value(row)))].join(",")),
  ];
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
