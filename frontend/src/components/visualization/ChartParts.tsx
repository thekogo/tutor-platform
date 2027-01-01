import type { ReactNode } from "react";

/** Series colours by position; defined per theme in globals.css. */
export const SERIES = ["var(--viz-1)", "var(--viz-2)", "var(--viz-3)"];

/** `first`: the series colour of the first item. */
export function Legend({ items, mark, first = 0 }: { items: string[]; mark: "line" | "bar"; first?: number }) {
  return (
    <ul className="flex list-none flex-wrap gap-x-4 gap-y-1 !p-0 text-xs text-slate-700">
      {items.map((label, i) => (
        <li key={label} className="m-0 flex items-center gap-1.5 p-0">
          <span aria-hidden="true" className={mark === "line" ? "h-0.5 w-4 rounded" : "size-3 rounded-sm"} style={{ background: SERIES[first + i] }} />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** The chart's numbers as text: for reading exactly, for the keyboard and for screen readers. */
export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <details className="text-sm text-slate-700">
      <summary className="w-fit cursor-pointer text-slate-600">ดูเป็นตาราง</summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full text-right tabular-nums" data-testid="chart-table">
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={h} scope="col" className={i === 0 ? "text-left" : "text-right"}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} className={j === 0 ? "text-left" : "text-right"}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
