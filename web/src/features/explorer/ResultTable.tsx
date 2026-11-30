/** The results, as a dense table on desktop and a card feed on a phone.
 *
 * Not a horizontally scrolling table at narrow widths and not a column-toggle
 * menu: both ask the reader to reconstruct a row from fragments. The card
 * leads with the gap in words, because that is the measure this whole piece is
 * about.
 */
import { Fragment, useEffect, useState } from "react";

import type { Advisory } from "@/data/types";
import {
  attackClassLabel,
  count,
  date,
  days,
  exploitProbability,
  gapPhrase,
  gapShort,
  NO_VALUE,
} from "@/lib/format";
import { rowKey } from "@/lib/rowKey";

import { AdvisoryCard } from "./AdvisoryCard";
import type { Group } from "./filter";
import type { SortDirection, SortKey } from "./searchParams";
import { useNarrow } from "./useNarrow";
import styles from "./ResultTable.module.css";

/** Cards added to the phone feed at a time. */
const PAGE = 50;

interface Props {
  rows: Advisory[];
  groups: Group[];
  grouped: boolean;
  sort: SortKey;
  direction: SortDirection;
  /** The row key of the open record. */
  selected: string | null;
  collapsed: string[];
  /** Changes when the filters, order or grouping do, but not on opening a row. */
  viewKey: string;
  onSort: (key: SortKey) => void;
  onSelect: (key: string | null) => void;
  onToggleGroup: (key: string) => void;
}

interface Column {
  key: SortKey | null;
  label: string;
  numeric?: boolean;
}

const COLUMNS: Column[] = [
  { key: "package", label: "Package" },
  { key: "severity", label: "Severity" },
  { key: "published", label: "Published", numeric: true },
  { key: "gap", label: "Gap (days)", numeric: true },
  { key: "cvss", label: "CVSS", numeric: true },
  { key: null, label: "Summary" },
];

/** Shown only while sorting by it, so the order is never unexplained. */
const EPSS_COLUMN: Column = { key: "epss", label: "Exploit prob.", numeric: true };

const gapSide = (gap: number | null) =>
  gap === null ? "none" : gap < 0 ? "after" : "before";

function SeverityChip({ severity }: { severity: Advisory["severity"] }) {
  return (
    <span className={styles.severity} data-severity={severity}>
      {severity}
    </span>
  );
}

function Band({
  group,
  collapsed,
  onToggle,
}: {
  group: Group;
  collapsed: boolean;
  onToggle: (key: string) => void;
}) {
  return (
    <button
      type="button"
      className={styles.band}
      aria-expanded={!collapsed}
      onClick={() => onToggle(group.key)}
    >
      <span aria-hidden="true" className={styles.bandCaret}>
        {collapsed ? "▸" : "▾"}
      </span>
      <span className={styles.bandLabel}>{group.label}</span>
      <span className={styles.bandStats}>
        {count(group.rows.length)}{" "}
        {group.rows.length === 1 ? "advisory" : "advisories"}
        {group.medianGap !== null ? (
          <> · median gap {days(group.medianGap)} days</>
        ) : (
          <> · no measurable gap</>
        )}
        {group.unpatched > 0 ? <> · {count(group.unpatched)} unpatched</> : null}
      </span>
    </button>
  );
}

interface FeedProps {
  rows: Advisory[];
  selected: string | null;
  showEpss: boolean;
  onSelect: (key: string | null) => void;
}

function FeedItems({ rows, selected, showEpss, onSelect }: FeedProps) {
  return rows.map((row) => {
    const key = rowKey(row);
    const open = selected === key;
    return (
      <li key={key} className={styles.feedItem} data-row-key={key}>
        <button
          type="button"
          className={styles.feedButton}
          aria-expanded={open}
          onClick={() => onSelect(open ? null : key)}
        >
          <span className={styles.feedHead}>
            <code className={styles.pkg}>{row.package}</code>
            <SeverityChip severity={row.severity} />
          </span>
          <span className={styles.feedGap} data-direction={gapSide(row.gap)}>
            {gapPhrase(row.gap)}
          </span>
          <span className={styles.feedMeta}>
            {date(row.published)} · {attackClassLabel(row.attackClass)}
            {showEpss ? ` · exploit probability ${exploitProbability(row.epss)}` : ""}
          </span>
          <span className={styles.feedSummaryWrap}>
            <span className={styles.feedSummary}>{row.summary}</span>
          </span>
        </button>
        {open ? <AdvisoryCard row={row} /> : null}
      </li>
    );
  });
}

/** The phone feed: the same rows and grouping, a page at a time. */
function Feed({
  rows,
  groups,
  grouped,
  collapsed,
  viewKey,
  onToggleGroup,
  ...items
}: FeedProps & {
  groups: Group[];
  grouped: boolean;
  collapsed: string[];
  viewKey: string;
  onToggleGroup: (key: string) => void;
}) {
  const [paging, setPaging] = useState({ view: viewKey, size: PAGE });

  // The rows that could be shown, in reading order.
  const open = grouped
    ? groups.flatMap((group) => (collapsed.includes(group.key) ? [] : group.rows))
    : rows;
  // A linked or dot-selected record is always within the shown pages.
  const at = open.findIndex((row) => rowKey(row) === items.selected);
  const needed = Math.ceil((at + 1) / PAGE) * PAGE;
  const size = Math.max(paging.view === viewKey ? paging.size : PAGE, needed);

  // Remember a size the selection forced, so closing the record keeps the place.
  useEffect(() => {
    if (paging.view !== viewKey || paging.size !== size) {
      setPaging({ view: viewKey, size });
    }
  }, [paging.view, paging.size, viewKey, size]);

  const remaining = Math.max(0, open.length - size);
  let budget = size;

  return (
    <>
      {grouped ? (
        groups.map((group) => {
          const isCollapsed = collapsed.includes(group.key);
          if (budget <= 0) return null;
          const shown = isCollapsed ? [] : group.rows.slice(0, budget);
          budget -= shown.length;
          return (
            <div key={group.key}>
              <Band group={group} collapsed={isCollapsed} onToggle={onToggleGroup} />
              <ul className={styles.feed}>
                <FeedItems rows={shown} {...items} />
              </ul>
            </div>
          );
        })
      ) : (
        <ul className={styles.feed}>
          <FeedItems rows={rows.slice(0, size)} {...items} />
        </ul>
      )}
      {remaining > 0 ? (
        <button
          type="button"
          className={styles.more}
          onClick={() => setPaging({ view: viewKey, size: size + PAGE })}
        >
          Show {count(Math.min(PAGE, remaining))} more ({count(remaining)} not shown)
        </button>
      ) : null}
    </>
  );
}

export function ResultTable({
  rows,
  groups,
  grouped,
  sort,
  direction,
  selected,
  collapsed,
  viewKey,
  onSort,
  onSelect,
  onToggleGroup,
}: Props) {
  const narrow = useNarrow();
  const showEpss = sort === "epss";

  if (narrow) {
    return (
      <Feed
        rows={rows}
        groups={groups}
        grouped={grouped}
        collapsed={collapsed}
        viewKey={viewKey}
        selected={selected}
        showEpss={showEpss}
        onSelect={onSelect}
        onToggleGroup={onToggleGroup}
      />
    );
  }

  const columns = showEpss
    ? [...COLUMNS.slice(0, -1), EPSS_COLUMN, ...COLUMNS.slice(-1)]
    : COLUMNS;

  const renderRows = (source: Advisory[]) =>
    source.map((row) => {
      const key = rowKey(row);
      const open = selected === key;
      return (
        <Fragment key={key}>
          {/* The row takes clicks for the mouse; the button in its first cell
              is the control, so the row keeps its meaning as a table row. */}
          <tr
            className={styles.row}
            data-open={open ? "true" : undefined}
            data-row-key={key}
            onClick={() => onSelect(open ? null : key)}
          >
            <td>
              <button
                type="button"
                className={styles.rowButton}
                aria-expanded={open}
                aria-label={`${row.package}: ${row.summary}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(open ? null : key);
                }}
              >
                <code className={styles.pkg}>{row.package}</code>
              </button>
            </td>
            <td>
              <SeverityChip severity={row.severity} />
            </td>
            <td className={styles.num}>{date(row.published)}</td>
            <td className={styles.num} data-direction={gapSide(row.gap)}>
              {gapShort(row.gap)}
            </td>
            <td className={styles.num}>
              {row.cvss !== null ? row.cvss.toFixed(1) : NO_VALUE}
            </td>
            {showEpss ? (
              <td className={styles.num}>{exploitProbability(row.epss)}</td>
            ) : null}
            <td className={styles.summaryCell}>
              <span className={open ? undefined : styles.clamp}>{row.summary}</span>
            </td>
          </tr>
          {open ? (
            <tr className={styles.detailRow}>
              <td colSpan={columns.length}>
                <AdvisoryCard row={row} />
              </td>
            </tr>
          ) : null}
        </Fragment>
      );
    });

  return (
    <table className={styles.table}>
      <thead>
        <tr>
          {columns.map((column) => {
            const active = column.key !== null && column.key === sort;
            return (
              <th
                key={column.label}
                scope="col"
                className={column.numeric ? styles.num : undefined}
                aria-sort={
                  active
                    ? direction === "asc"
                      ? "ascending"
                      : "descending"
                    : undefined
                }
              >
                {column.key ? (
                  <button
                    type="button"
                    className={styles.sortButton}
                    data-active={active ? "true" : undefined}
                    onClick={() => onSort(column.key as SortKey)}
                  >
                    {column.label}
                    <span aria-hidden="true" className={styles.caret}>
                      {active ? (direction === "asc" ? "▲" : "▼") : "•"}
                    </span>
                  </button>
                ) : (
                  column.label
                )}
              </th>
            );
          })}
        </tr>
      </thead>

      {grouped ? (
        groups.map((group) => {
          const isCollapsed = collapsed.includes(group.key);
          return (
            <tbody key={group.key}>
              <tr className={styles.bandRow}>
                <td colSpan={columns.length}>
                  <Band group={group} collapsed={isCollapsed} onToggle={onToggleGroup} />
                </td>
              </tr>
              {isCollapsed ? null : renderRows(group.rows)}
            </tbody>
          );
        })
      ) : (
        <tbody>{renderRows(rows)}</tbody>
      )}
    </table>
  );
}
