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
  /**
   * Column indexes holding money or counts. They are right-aligned and set in
   * tabular figures so a column of amounts lines up on the decimal.
   */
  numericColumns?: number[];
  className?: string;
};

/**
 * Shared record list.
 *
 * Renders a table from md up and a stack of labelled cards below it. The table
 * is 760px wide at minimum, so on a 360px phone it previously forced horizontal
 * scrolling through eight or more columns; the card view pairs each cell with
 * its column heading instead, which is readable without scrolling sideways.
 *
 * Rows are 48px so a dense list stays scannable and stays a comfortable touch
 * target, and the header sticks while the body scrolls.
 */
export function CrmTable({
  columns,
  rows,
  cardTitleIndex = 0,
  hiddenOnCard = [],
  numericColumns = [],
  className,
}: CrmTableProps) {
  const hidden = new Set(hiddenOnCard);
  const numeric = new Set(numericColumns);

  return (
    <div className={className}>
      {/* Table — md and up */}
      <div className="hidden max-h-[70vh] overflow-auto md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-muted text-muted-foreground">
            <tr>
              {columns.map((column, columnIndex) => (
                <th
                  key={column}
                  scope="col"
                  className={cn(
                    "h-11 border-b border-border px-4 font-semibold whitespace-nowrap",
                    numeric.has(columnIndex) && "text-right",
                  )}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="transition-colors duration-150 hover:bg-brand-50"
              >
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    data-numeric={numeric.has(cellIndex) ? "" : undefined}
                    className={cn(
                      "h-12 px-4 text-foreground",
                      numeric.has(cellIndex) && "text-right",
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards — below md */}
      <ul className="divide-y divide-border md:hidden">
        {rows.map((row, rowIndex) => (
          <li key={rowIndex} className="p-4">
            {row[cardTitleIndex] !== undefined && (
              <div className="mb-2 text-sm font-semibold text-foreground">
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
                    <dt className="self-center text-xs font-medium text-muted-foreground">
                      {columns[cellIndex] ?? ""}
                    </dt>
                    <dd
                      data-numeric={numeric.has(cellIndex) ? "" : undefined}
                      className="min-w-0 self-center text-sm text-foreground"
                    >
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
