/** The explorer: 456 advisories, filterable, sortable, groupable, linkable.
 *
 * The whole pipeline is a `useMemo` over an array of 456, microseconds, so
 * there is no virtualization, no index and no state library here. The URL is
 * the state; this component only reads it and renders.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLoaderData, useLocation, useNavigate } from "react-router";

import { useDocumentTitle } from "@/app/useDocumentTitle";
import type { AdvisoryIndex } from "@/data/types";
import { count } from "@/lib/format";
import { findRow, rowKey } from "@/lib/rowKey";

import { applyFilters, facetCounts, groupRows, sortRows } from "./filter";
import { EmptyState } from "./EmptyState";
import { FilterPanel } from "./FilterPanel";
import { FilterSheet } from "./FilterSheet";
import { GapStrip } from "./GapStrip";
import { DIRECTION_LABELS, GROUP_LABELS, SORT_LABELS } from "./facetLabels";
import { ResultTable } from "./ResultTable";
import { SummaryStrip } from "./SummaryStrip";
import {
  activeFilterCount,
  hasActiveFilters,
  serializeFilters,
  type Filters,
  type GroupKey,
  type SortKey,
} from "./searchParams";
import { useFilters } from "./useFilters";
import styles from "./Explorer.module.css";

type CopyState = "idle" | "copied" | "failed";

export function Explorer() {
  const index = useLoaderData() as AdvisoryIndex;
  const { filters, update, toggle, clearFacet, reset, commit } = useFilters();
  const location = useLocation();
  const navigate = useNavigate();

  // The phone filter sheet is a history entry, so Back closes it rather than
  // leaving the explorer.
  const sheetOpen = Boolean(
    (location.state as { filterSheet?: boolean } | null)?.filterSheet,
  );
  const pending = useRef<Filters | null>(null);
  useDocumentTitle("Explore advisories");

  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [copy, setCopy] = useState<CopyState>("idle");
  /** A record picked on the strip, waiting to be scrolled to. */
  const [reveal, setReveal] = useState<string | null>(null);

  const categoryLabels = useMemo(
    () =>
      Object.fromEntries(
        index.facets.categories.map((category) => [category.id, category.label]),
      ),
    [index.facets.categories],
  );

  const filtered = useMemo(
    () => applyFilters(index.rows, filters),
    [index.rows, filters],
  );

  const sorted = useMemo(
    () => sortRows(filtered, filters.sort, filters.direction),
    [filtered, filters.sort, filters.direction],
  );

  const groups = useMemo(
    () => groupRows(sorted, filters.group, categoryLabels),
    [sorted, filters.group, categoryLabels],
  );

  const counts = useMemo(
    () => facetCounts(index.rows, filters),
    [index.rows, filters],
  );

  const selectedRow = findRow(sorted, filters.selected);
  const selected = selectedRow ? rowKey(selectedRow) : null;

  const select = useCallback(
    (key: string | null) => update({ selected: key }),
    [update],
  );

  const selectFromStrip = useCallback(
    (key: string | null) => {
      select(key);
      setReveal(key);
      // The record may sit inside a collapsed group.
      const holder = groups.find((group) =>
        group.rows.some((row) => rowKey(row) === key),
      );
      if (holder) {
        setCollapsed((current) => current.filter((entry) => entry !== holder.key));
      }
    },
    [groups, select],
  );

  // A dot opens a record that may be thousands of pixels away: go to it.
  useEffect(() => {
    if (!reveal || reveal !== selected) return;
    const row = document.querySelector(`[data-row-key="${CSS.escape(reveal)}"]`);
    if (!row) return;
    row.scrollIntoView({ block: "start" });
    row.querySelector("button")?.focus({ preventScroll: true });
    setReveal(null);
  }, [reveal, selected, collapsed]);

  const onSort = useCallback(
    (key: SortKey) => {
      // Clicking the active column flips it; a new column starts descending,
      // which is what a reader wants for every measure here except package.
      if (key === filters.sort) {
        update({ direction: filters.direction === "asc" ? "desc" : "asc" });
      } else {
        update({ sort: key, direction: key === "package" ? "asc" : "desc" });
      }
    },
    [filters.direction, filters.sort, update],
  );

  const onCopyLink = useCallback(async () => {
    // The address bar already holds this view, so copying adds no history.
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }, []);

  useEffect(() => {
    if (copy === "idle") return;
    const timer = window.setTimeout(
      () => setCopy("idle"),
      copy === "failed" ? 6000 : 2000,
    );
    return () => window.clearTimeout(timer);
  }, [copy]);

  const openSheet = () =>
    navigate(
      { search: location.search },
      { state: { filterSheet: true }, replace: false, preventScrollReset: true },
    );

  // Apply only once the sheet's history entry is gone, so one Back from the
  // results leaves the explorer, as it did before the sheet was opened.
  useEffect(() => {
    if (sheetOpen || !pending.current) return;
    const next = pending.current;
    pending.current = null;
    commit(next);
  }, [sheetOpen, commit]);

  const onToggleGroup = useCallback((key: string) => {
    setCollapsed((current) =>
      current.includes(key)
        ? current.filter((entry) => entry !== key)
        : [...current, key],
    );
  }, []);

  const active = activeFilterCount(filters);
  const directionLabel = DIRECTION_LABELS[filters.sort][filters.direction];

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className={styles.title}>Every advisory in the study</h1>
        <p className={styles.standfirst}>
          {count(index.summary.rows)} advisory-package rows across{" "}
          {index.facets.packages.length} libraries. Filter it, sort it, open a
          row for the full record. The address bar keeps your view, so you can
          send it to someone.
        </p>
      </header>

      <div className={styles.layout}>
        <aside className={styles.rail} aria-label="Filters">
          <FilterPanel
            idPrefix="rail"
            facets={index.facets}
            counts={counts}
            filters={filters}
            onToggle={toggle}
            onUpdate={update}
            onReset={reset}
          />
        </aside>

        <section className={styles.results} aria-label="Results">
          <div className={styles.toolbar}>
            {/* Stays on screen while a phone scrolls the results. */}
            <div className={styles.primary}>
              <button
                type="button"
                className={styles.filterButton}
                onClick={openSheet}
              >
                Filter{active > 0 ? ` (${active})` : ""}
              </button>

              <label className={styles.control}>
                <span>Sort</span>
                <select
                  value={filters.sort}
                  onChange={(event) => onSort(event.target.value as SortKey)}
                >
                  {Object.entries(SORT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className={styles.direction}
                aria-label={`Order: ${directionLabel}. Reverse it`}
                onClick={() => onSort(filters.sort)}
              >
                {directionLabel}
              </button>
            </div>

            <div className={styles.secondary}>
              <label className={styles.control}>
                <span>Group by</span>
                <select
                  value={filters.group}
                  onChange={(event) => {
                    setCollapsed([]);
                    update({ group: event.target.value as GroupKey });
                  }}
                >
                  {Object.entries(GROUP_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className={styles.copy}
                onClick={() => void onCopyLink()}
              >
                {copy === "copied" ? "Link copied" : "Copy link to this view"}
              </button>

              <span className={styles.copyStatus} role="status">
                {copy === "failed"
                  ? "Couldn't copy. Copy the address from the address bar."
                  : ""}
              </span>
            </div>
          </div>

          <SummaryStrip
            rows={sorted}
            total={index.summary.rows}
            filtered={hasActiveFilters(filters)}
          />

          {sorted.length > 0 ? (
            <>
              <GapStrip
                rows={sorted}
                selected={selected}
                onSelect={selectFromStrip}
              />
              <ResultTable
                rows={sorted}
                groups={groups}
                grouped={filters.group !== "none"}
                sort={filters.sort}
                direction={filters.direction}
                selected={selected}
                collapsed={collapsed}
                viewKey={serializeFilters({ ...filters, selected: null }).toString()}
                onSort={onSort}
                onSelect={select}
                onToggleGroup={onToggleGroup}
              />
            </>
          ) : (
            <EmptyState
              rows={index.rows}
              filters={filters}
              onClearFacet={(facet: keyof Filters) => clearFacet(facet)}
              onReset={reset}
            />
          )}
        </section>
      </div>

      {sheetOpen ? (
        <FilterSheet
          index={index}
          filters={filters}
          onClose={() => navigate(-1)}
          onApply={(next) => {
            pending.current = next;
            navigate(-1);
          }}
        />
      ) : null}
    </div>
  );
}
