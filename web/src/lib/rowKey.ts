/** What makes one row of the dataset distinct.
 *
 * An advisory id is not enough. One advisory can cover several packages, and
 * several version ranges of the same package, and each of those is its own row.
 * Using the id alone as a React key leaves stale rows on screen after a filter,
 * and using it as the selection opens every sibling at once.
 */
export const rowKey = (row: { id: string; package: string; affected: string }) =>
  `${row.id}~${row.package}~${row.affected}`;

/** The row a `sel` value refers to. A bare advisory id, as found in links
 *  shared before rows had their own keys, resolves to its first row. */
export function findRow<T extends { id: string; package: string; affected: string }>(
  rows: T[],
  selected: string | null,
): T | undefined {
  if (!selected) return undefined;
  return (
    rows.find((row) => rowKey(row) === selected) ??
    rows.find((row) => row.id === selected)
  );
}
