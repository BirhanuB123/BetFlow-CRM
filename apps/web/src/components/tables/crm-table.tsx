import { cn } from "@/lib/utils";

type CrmTableProps = {
  columns: string[];
  rows: Array<Array<React.ReactNode>>;
  /**
   * Column indexes to use as the card heading below md. Defaults to the first
   * column, which is the record's name or number in every current caller.
   */
  cardTitleIndex?: number;
  /** Columns to leave off the card, e.g. a redundant id column. */
  hiddenOnCard?: number[];
  className?: string;
};

/**
 * Shared record list.
 *
 * Renders a table from md up and a stack of labelled cards below it. The table
 * is 760px wide at minimum, so on a 360px phone it previously forced horizontal
 * scrolling through eight or more columns; the card view pairs each cell with
 * its column heading instead, which is readable without scrolling sideways.
 */
export function CrmTable({
  columns,
  rows,
  cardTitleIndex = 0,
  hiddenOnCard = [],
  className,
}: CrmTableProps) {
  const hidden = new Set(hiddenOnCard);

  return (
    <div className={className}>
      {/* Table — md and up */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {columns.map((column) => (
                <th key={column} className="px-4 py-3 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="hover:bg-slate-50/60">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="px-4 py-3">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards — below md */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {rows.map((row, rowIndex) => (
          <li key={rowIndex} className="p-3">
            {row[cardTitleIndex] !== undefined && (
              <div className="mb-2 text-sm font-bold text-slate-900">
                {row[cardTitleIndex]}
              </div>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              {row.map((cell, cellIndex) => {
                if (cellIndex === cardTitleIndex || hidden.has(cellIndex)) {
                  return null;
                }
                // An empty cell adds nothing on a small screen.
                if (cell === null || cell === undefined || cell === "") {
                  return null;
                }
                return (
                  <div key={cellIndex} className="contents">
                    <dt
                      className={cn(
                        "text-[11px] font-semibold uppercase tracking-wide text-slate-400",
                        "self-center",
                      )}
                    >
                      {columns[cellIndex] ?? ""}
                    </dt>
                    <dd className="min-w-0 self-center text-xs text-slate-700">
                      {cell}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
