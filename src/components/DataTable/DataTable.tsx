import * as React from 'react';
import { cx } from '../../lib/cx';
import { counted, fill, formatCount, useLanguage } from '../../lib/language';
import { useElementWidth } from '../../lib/useElementWidth';
import type { State } from '../../lib/StateGlyph';
import { Checkbox } from '../Checkbox/Checkbox';
import { Button } from '../Button/Button';
import '../../lib/a11y.css';
import '../../lib/link.css';
import './DataTable.css';
import { splitHeader } from './splitHeader';

export type SortDirection = 'ascending' | 'descending';

export interface DataTableSort {
  columnId: string;
  direction: SortDirection;
}

export type SortValue = string | number | Date | boolean | null | undefined;

export interface DataTableColumn<Row> {
  id: string;
  /** Lowercase label. */
  header: React.ReactNode;
  /** The cell's content. */
  cell: (row: Row) => React.ReactNode;
  /** Makes the column sortable by this value (strings compare naturally, nulls last). */
  sortValue?: (row: Row) => SortValue;
  /** Or by a full comparator. */
  compare?: (a: Row, b: Row) => number;
  /** The direction a first click sorts in. Default ascending; dates usually want descending. */
  firstSortDirection?: SortDirection;
  /**
   * `false` takes the column's sort button away. Default: a column sorts when
   * it has `sortValue` or `compare`, and every column does under `manualSort`.
   */
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  /**
   * Lets this column's header take at most two lines, so a label of two or
   * three words does not set the column's width. A plain string of two or more
   * words is split once, at the word boundary that makes the longer part
   * shortest; a header of one word or one that is not a string is unchanged.
   * A word is never broken, the sort arrow stays on the first line, and the
   * header's name for a screen reader is the whole label. Default: the header
   * is on one line.
   */
  wrapHeader?: boolean;
  width?: number | string;
  /**
   * Responsive priority, by the table's own width. High always shows; low
   * pops in under the row's first column at 720px and below, medium at 480px
   * and below (`popinBelow` moves both). A popped-in column is not rendered
   * as a column at all, and a row for which its cell renders nothing leaves
   * it out.
   */
  importance?: 'high' | 'medium' | 'low';
  /** The label a popped-in value carries. Default: the header, when it is a string. An empty one shows the value alone. */
  popinLabel?: string;
  /** The cell names the row (th scope=row). Default: the first column. */
  rowHeader?: boolean;
}

export interface DataTableGroup<Row> {
  key: string;
  rows: Row[];
}

/** What was pressed when the selection changed. */
export interface DataTableSelectionChange {
  /**
   * `row`: one row, by its checkbox, a click on it or space. `range`: rows
   * from the last one toggled to this one, with shift. `all`: every visible
   * row, by the header's checkbox or ctrl+a.
   */
  source: 'row' | 'range' | 'all';
  /** The visible rows the press ticked or unticked, in the table's order. */
  keys: string[];
  /** Whether it ticked them (true) or unticked them. */
  selected: boolean;
}

export interface DataTableProps<Row> {
  columns: DataTableColumn<Row>[];
  rows: readonly Row[];
  /** A stable, unique key per row. */
  rowKey: (row: Row) => string;
  /** The table's accessible name (or pass aria-labelledby). */
  'aria-label'?: string;
  'aria-labelledby'?: string;

  /** Controlled sort. The table sorts `rows` itself unless `manualSort`. */
  sort?: DataTableSort | null;
  onSortChange?: (sort: DataTableSort) => void;
  /** `rows` arrive sorted (e.g. by a server); the table only shows the sort state. */
  manualSort?: boolean;

  /** Adds the checkbox column. Selection is controlled. */
  selectable?: boolean;
  selected?: ReadonlySet<string>;
  /**
   * The next set, and what was pressed. The header's checkbox, unticked,
   * empties the set; `change.keys` are the visible rows it unticked, for a
   * view that keeps rows a filter hides.
   */
  onSelectionChange?: (next: Set<string>, change: DataTableSelectionChange) => void;
  /** Rows that cannot be selected get a disabled checkbox. */
  isRowSelectable?: (row: Row) => boolean;
  /** Names a row for its checkbox: "S04E07" gives "select S04E07", in the page's language. */
  rowLabel?: (row: Row) => string;
  /**
   * What is said when space is pressed on a row that cannot be selected, whole,
   * in the page's language. Default: "cannot be selected", after the row's
   * `rowLabel` when there is one ("S04E08, cannot be selected").
   */
  rowNotSelectableLabel?: (row: Row) => string;

  /** Groups rows under header rows, in order of first appearance after sorting. */
  groupBy?: (row: Row) => string;
  /** The group row's label: the group's name, "The Example Show S04". Default: the group's key. The count is not part of it: the table writes it after the name. */
  groupHeader?: (group: DataTableGroup<Row>) => React.ReactNode;
  /**
   * How many the group holds, written after its name as a value of its own.
   * Default: the number of its rows. Give the true number where the table
   * holds only a part of the group, or `null` for a group that shows none.
   */
  groupCount?: (group: DataTableGroup<Row>) => number | null;
  /** An action on the whole group (one ghost button). */
  groupAction?: (group: DataTableGroup<Row>) => React.ReactNode;
  /** Controlled collapsed groups; omit to let the table keep them. */
  collapsedGroups?: ReadonlySet<string>;
  onCollapsedGroupsChange?: (next: Set<string>) => void;
  defaultCollapsedGroups?: Iterable<string>;

  /** Show this many rows, then "show more" adds as many again. Omit to show every row. */
  growing?: number;
  /**
   * How many rows the first draw shows, when that is more than one step: a
   * list that comes back as it was left. "Show more" still adds `growing`. Read
   * at the first draw only; a change of `growingResetKey` or of `growing` starts
   * over at one page. Without `growing` it does nothing. Missing, not finite,
   * zero or below, or below `growing`: the first draw shows one step.
   */
  growingStart?: number;
  /** A change of this value (e.g. the active filters) starts growing over. */
  growingResetKey?: unknown;
  /** How the growing count reads. Default "100 of 2,500", in the page's language. */
  formatGrowing?: (shown: number, total: number) => string;

  /**
   * More about a row than its columns hold, shown under the row while it is
   * open, in a row of its own as wide as the table. Adds a column with the
   * toggle before the first column.
   */
  rowDetails?: (row: Row) => React.ReactNode;
  /** Rows with nothing more to say get no toggle. Default: every row has details. */
  hasRowDetails?: (row: Row) => boolean;
  /** Controlled open rows, by `rowKey`; omit to let the table keep them. */
  openRows?: ReadonlySet<string>;
  onOpenRowsChange?: (next: Set<string>) => void;
  defaultOpenRows?: Iterable<string>;

  /**
   * The table widths (px) at and below which low and medium columns pop in.
   * Default 720 and 480. A table with many columns moves them earlier
   * instead of scrolling sideways.
   */
  popinBelow?: { low?: number; medium?: number };

  /** Enter on a row, or a click outside its controls. Without it a click toggles selection. */
  onRowPress?: (row: Row) => void;
  /** A state rule on the row's leading edge; the row must also say it in words. */
  rowHighlight?: (row: Row) => State | undefined;

  /** The header row sticks while the page scrolls. Default true. Offset it with --nc-dt-sticky-top. */
  stickyHeader?: boolean;
  dense?: boolean;
  /** Shown in the body when there are no rows. */
  empty?: React.ReactNode;
  /** Marks the table busy (aria-busy) and shows a progress rule. */
  loading?: boolean;
  className?: string;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

/** The table widths (px) at and below which low and medium columns pop in. */
const LOW_BELOW = 720;
const MEDIUM_BELOW = 480;

type Item<Row> =
  | {
      kind: 'group';
      key: string;
      group: DataTableGroup<Row>;
      collapsed: boolean;
      posinset: number;
      rowIndex: number;
    }
  | {
      kind: 'row';
      key: string;
      row: Row;
      posinset: number;
      setsize: number;
      rowIndex: number;
      /** Its details are shown, in a row of their own right under it. */
      detailsOpen: boolean;
    };

// natural order ("E2" before "E10"), case-insensitive. one collator: building
// one per comparison (what localeCompare with options does) makes a sort of a
// few thousand rows take hundreds of milliseconds.
// the order is the language's own: the table's language, as its counts are.
const collators = new Map<string, Intl.Collator>();
function collatorFor(lang: string): Intl.Collator {
  let c = collators.get(lang);
  if (!c) {
    try {
      c = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' });
    } catch {
      c = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
    }
    collators.set(lang, c);
  }
  return c;
}

function compareValues(a: SortValue, b: SortValue, collator: Intl.Collator): number {
  if (a instanceof Date) a = a.getTime();
  if (b instanceof Date) b = b.getTime();
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b);
  return (a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0;
}

function sortRows<Row>(rows: readonly Row[], column: DataTableColumn<Row>, direction: SortDirection, lang: string): Row[] {
  const dir = direction === 'descending' ? -1 : 1;
  const collator = collatorFor(lang);
  const indexed = rows.map((row, i) => ({ row, i }));
  if (column.compare) {
    const cmp = column.compare;
    indexed.sort((x, y) => cmp(x.row, y.row) * dir || x.i - y.i);
  } else if (column.sortValue) {
    const get = column.sortValue;
    const values = indexed.map((x) => get(x.row));
    indexed.sort((x, y) => {
      const va = values[x.i];
      const vb = values[y.i];
      // empty values sort last in either direction.
      const na = va == null || va === '';
      const nb = vb == null || vb === '';
      if (na || nb) return na === nb ? x.i - y.i : na ? 1 : -1;
      return compareValues(va, vb, collator) * dir || x.i - y.i;
    });
  } else {
    return rows.slice();
  }
  return indexed.map((x) => x.row);
}

function groupInOrder<Row>(rows: readonly Row[], groupBy: (row: Row) => string): DataTableGroup<Row>[] {
  const map = new Map<string, Row[]>();
  for (const row of rows) {
    const k = groupBy(row);
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return Array.from(map, ([key, list]) => ({ key, rows: list }));
}

function useLatest<T>(value: T) {
  const ref = React.useRef(value);
  React.useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

const INTERACTIVE = 'button, a[href], input, label, select, textarea, summary, [role="menuitem"], [data-nc-stop]';

// controls inside rows that the roving tab stop has not taken over yet. one
// scan per commit: about 6 ms over 3,000 rendered rows (77,000 nodes).
const UNMANAGED = ['button', 'a[href]', 'input', 'select', 'textarea', 'summary', '[tabindex]']
  .flatMap((s) => [`tr[data-nc-item] ${s}:not([data-nc-tab])`, `tr[data-nc-details] ${s}:not([data-nc-tab])`])
  .join(', ');

/** A row and, while they are open, the row of its details under it. */
function rowParts(tr: HTMLTableRowElement): Element[] {
  const next = tr.nextElementSibling;
  return next && next.hasAttribute('data-nc-details') ? [tr, next] : [tr];
}

/** The data row an element belongs to: its own, or the one its details hang under. */
function owningRow(el: HTMLElement): HTMLTableRowElement | null {
  const tr = el.closest<HTMLTableRowElement>('tr[data-nc-item]');
  if (tr) return tr;
  const prev = el.closest('tr[data-nc-details]')?.previousElementSibling;
  return prev instanceof HTMLTableRowElement && prev.hasAttribute('data-nc-item') ? prev : null;
}

/** A cell that renders nothing: a moved column leaves it out. */
function isEmptyNode(node: React.ReactNode): boolean {
  return node == null || typeof node === 'boolean' || node === '';
}

function setAttr(el: Element, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** Put a row (its own controls, and those in its open details) in or out of the tab order. */
function setRowTabbable(tr: HTMLTableRowElement, on: boolean) {
  tr.tabIndex = on ? 0 : -1;
  for (const part of rowParts(tr)) {
    for (const el of Array.from(part.querySelectorAll<HTMLElement>('[data-nc-tab]'))) {
      if (!on) {
        el.tabIndex = -1;
        continue;
      }
      const orig = el.getAttribute('data-nc-tab');
      if (orig) el.setAttribute('tabindex', orig);
      else el.removeAttribute('tabindex');
    }
  }
}

const Caret = () => (
  <svg viewBox="0 0 12 12" width="0.75rem" height="0.75rem" fill="none" aria-hidden="true" className="nc-dt__caret">
    <path d="M4 2.5 L7.5 6 L4 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
  </svg>
);

const SortGlyph = ({ direction }: { direction?: SortDirection }) => (
  <svg viewBox="0 0 10 12" width="0.625rem" height="0.75rem" fill="none" aria-hidden="true" className="nc-dt__sortglyph">
    <path
      d="M2 4.5 L5 1.5 L8 4.5"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="square"
      opacity={direction === 'ascending' ? 1 : 0.35}
    />
    <path
      d="M2 7.5 L5 10.5 L8 7.5"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="square"
      opacity={direction === 'descending' ? 1 : 0.35}
    />
  </svg>
);

interface CellsProps<Row> {
  row: Row;
  columns: DataTableColumn<Row>[];
  primaryId: string;
  popins: DataTableColumn<Row>[];
  /** The start of the ids of the row's own parts. */
  partId: string;
}

function popinLabel<Row>(c: DataTableColumn<Row>) {
  return c.popinLabel ?? (typeof c.header === 'string' ? c.header : c.id);
}

// a row's cells, memoised on the row and the columns alone: selecting a row,
// moving focus, sorting or collapsing a group never re-renders them.
const RowCells = React.memo(function RowCells<Row>({ row, columns, primaryId, popins, partId }: CellsProps<Row>) {
  return (
    <>
      {columns.map((c) => {
        const content = c.cell(row);
        const style = { textAlign: c.align ?? 'left' } as const;
        if (c.id === primaryId) {
          const moved = popins
            .map((p) => ({ p, value: p.cell(row) }))
            .filter((m) => !isEmptyNode(m.value));
          if (!moved.length) {
            return (
              <th key={c.id} scope="row" className="nc-dt__cell nc-dt__primary" style={style}>
                {content}
              </th>
            );
          }
          // the cell's own content names the row; the moved values describe it.
          return (
            <th
              key={c.id}
              scope="row"
              className="nc-dt__cell nc-dt__primary"
              style={style}
              aria-labelledby={`${partId}-n`}
              aria-describedby={`${partId}-v`}
            >
              <div id={`${partId}-n`} className="nc-dt__primary-own">
                {content}
              </div>
              <div id={`${partId}-v`} className="nc-dt__popins">
                {moved.map(({ p, value }) => {
                  const label = popinLabel(p);
                  return (
                    <div key={p.id} className="nc-dt__popin">
                      {label ? <span className="nc-dt__popin-label">{label}</span> : null}
                      {/* a space for a screen reader; between the two parts of a flex row it takes no room. */}
                      {label ? ' ' : null}
                      <span className="nc-dt__popin-value">{value}</span>
                    </div>
                  );
                })}
              </div>
            </th>
          );
        }
        return (
          <td key={c.id} className="nc-dt__cell" style={style}>
            {content}
          </td>
        );
      })}
    </>
  );
}) as <Row>(props: CellsProps<Row>) => React.ReactElement;

interface RowProps<Row> extends CellsProps<Row> {
  itemKey: string;
  selectable: boolean;
  isSelected: boolean;
  canSelect: boolean;
  /** The checkbox's name, whole: "select S04E07". */
  selectLabel: string;
  grouped: boolean;
  highlight?: State;
  onToggle: (key: string, shift: boolean) => void;
  /** The table has the details column. */
  detailsColumn: boolean;
  hasDetails: boolean;
  detailsOpen: boolean;
  /** The toggle's name, whole: "details: S04E07". */
  detailsLabel: string;
  onToggleDetails: (key: string) => void;
}

// one data row. its position (aria-rowindex, -posinset, -setsize) is written
// by the table after each commit, so a re-sort only moves rows.
const DataRow = React.memo(function DataRow<Row>({
  row,
  itemKey,
  columns,
  primaryId,
  popins,
  selectable,
  isSelected,
  canSelect,
  selectLabel,
  grouped,
  highlight,
  onToggle,
  partId,
  detailsColumn,
  hasDetails,
  detailsOpen,
  detailsLabel,
  onToggleDetails,
}: RowProps<Row>) {
  return (
    <tr
      data-nc-item=""
      data-kind="row"
      data-key={itemKey}
      tabIndex={-1}
      aria-selected={selectable && canSelect ? isSelected : undefined}
      aria-level={grouped ? 2 : undefined}
      className={cx(
        'nc-dt__row',
        isSelected && 'nc-dt__row--selected',
        detailsOpen && 'nc-dt__row--open',
        highlight && `nc-dt__row--hl nc-dt__row--hl-${highlight}`,
      )}
    >
      {selectable ? (
        <td className="nc-dt__cell nc-dt__select">
          <Checkbox
            aria-label={selectLabel}
            checked={isSelected}
            disabled={!canSelect}
            onChange={() => undefined}
            onClick={(e) => onToggle(itemKey, e.shiftKey)}
          />
        </td>
      ) : null}
      {detailsColumn ? (
        <td className="nc-dt__cell nc-dt__toggle">
          {hasDetails ? (
            <button
              type="button"
              className={cx('nc-dt__disclosure', detailsOpen && 'nc-dt__disclosure--open')}
              aria-expanded={detailsOpen}
              aria-controls={detailsOpen ? `${partId}-d` : undefined}
              aria-label={detailsLabel}
              onClick={() => onToggleDetails(itemKey)}
            >
              <Caret />
            </button>
          ) : null}
        </td>
      ) : null}
      <RowCells<Row> row={row} columns={columns} primaryId={primaryId} popins={popins} partId={partId} />
    </tr>
  );
}) as <Row>(props: RowProps<Row>) => React.ReactElement;

/**
 * DataTable — the interactive table: controlled sorting (aria-sort), row
 * selection with select-all, shift ranges and space, collapsible group rows,
 * a sticky header, growing ("show more", "100 of 2,500"), responsive pop-in,
 * and one tab stop with arrow-key row focus. A grid; a treegrid when grouped.
 *
 * Keyboard on a focused row: ↑ ↓ home end page-up page-down move; space
 * toggles selection, shift+space selects the range from the last toggled row,
 * shift+↑/↓ extend it, ctrl/cmd+a selects every visible row; enter presses the
 * row. On a group row: ← collapses, → expands, enter or space toggles; ← on a
 * row moves to its group. Tab enters the focused row's own controls.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  sort = null,
  onSortChange,
  manualSort = false,
  selectable = false,
  selected = EMPTY_SET,
  onSelectionChange,
  isRowSelectable,
  rowLabel,
  rowNotSelectableLabel,
  groupBy,
  groupHeader,
  groupCount,
  groupAction,
  collapsedGroups,
  onCollapsedGroupsChange,
  defaultCollapsedGroups,
  growing,
  growingStart,
  growingResetKey,
  formatGrowing,
  rowDetails,
  hasRowDetails,
  openRows,
  onOpenRowsChange,
  defaultOpenRows,
  popinBelow,
  onRowPress,
  rowHighlight,
  stickyHeader = true,
  dense = false,
  empty,
  loading = false,
  className,
  ...aria
}: DataTableProps<Row>) {
  const { lang, words } = useLanguage();
  const baseId = React.useId();
  const tbodyRef = React.useRef<HTMLTableSectionElement>(null);
  const activeKey = React.useRef<string | null>(null);
  const anchorKey = React.useRef<string | null>(null);
  const [refusal, setRefusal] = React.useState({ n: 0, text: '' });

  // ---- sort ---------------------------------------------------------------
  const sortColumn = sort ? columns.find((c) => c.id === sort.columnId) : undefined;
  const sortedRows = React.useMemo(
    () => (sort && sortColumn && !manualSort ? sortRows(rows, sortColumn, sort.direction, lang) : rows),
    [rows, sort, sortColumn, manualSort, lang],
  );

  // ---- group --------------------------------------------------------------
  const groups = React.useMemo(
    () => (groupBy ? groupInOrder(sortedRows, groupBy) : null),
    [sortedRows, groupBy],
  );
  const [innerCollapsed, setInnerCollapsed] = React.useState<ReadonlySet<string>>(
    () => new Set(defaultCollapsedGroups ?? []),
  );
  const collapsed = collapsedGroups ?? innerCollapsed;
  const setCollapsed = (next: Set<string>) => {
    if (!collapsedGroups) setInnerCollapsed(next);
    onCollapsedGroupsChange?.(next);
  };
  const toggleGroup = (key: string, open?: boolean) => {
    const isCollapsed = collapsed.has(key);
    const wantOpen = open ?? isCollapsed;
    if (wantOpen === !isCollapsed) return;
    const next = new Set(collapsed);
    if (wantOpen) next.delete(key);
    else next.add(key);
    setCollapsed(next);
  };

  // ---- a row's details ---------------------------------------------------
  const detailsColumn = !!rowDetails;
  const [innerOpen, setInnerOpen] = React.useState<ReadonlySet<string>>(() => new Set(defaultOpenRows ?? []));
  const open = detailsColumn ? (openRows ?? innerOpen) : EMPTY_SET;
  const hasDetails = React.useCallback(
    (row: Row) => detailsColumn && (hasRowDetails ? hasRowDetails(row) : true),
    [detailsColumn, hasRowDetails],
  );
  const latestOpen = useLatest({ open, controlled: !!openRows, onOpenRowsChange });
  const onToggleDetails = React.useCallback(
    (key: string) => {
      const { open: now, controlled, onOpenRowsChange: emit } = latestOpen.current;
      const next = new Set(now);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      if (!controlled) setInnerOpen(next);
      emit?.(next);
    },
    [latestOpen],
  );

  // ---- growing ------------------------------------------------------------
  const pageSize = growing && growing > 0 ? growing : Infinity;
  // the first draw may start further than one step (`growingStart`); nothing
  // after it reads that count again.
  const [limit, setLimit] = React.useState(() =>
    growingStart !== undefined && Number.isFinite(growingStart) && Math.floor(growingStart) > pageSize
      ? Math.floor(growingStart)
      : pageSize,
  );
  // the last seen key and page size are state, so rendering twice with the same
  // props and state gives the same result (StrictMode does exactly that).
  const [seen, setSeen] = React.useState({ key: growingResetKey, pageSize });
  if (!Object.is(seen.key, growingResetKey) || seen.pageSize !== pageSize) {
    // a changed key, or `growing` given, changed or taken away after the first
    // draw, starts over at the first page (every row, without `growing`).
    setSeen({ key: growingResetKey, pageSize });
    setLimit(pageSize);
  }

  // ---- the rendered list: group rows and data rows, cut at the limit -------
  const model = React.useMemo(() => {
    const items: Item<Row>[] = [];
    let shown = 0;
    let available = 0;
    let rowIndex = 2; // aria-rowindex: the header row is 1
    // a shown row's open details are a row of the grid, right under it.
    const isOpen = (row: Row, key: string) => open.size > 0 && open.has(key) && hasDetails(row);
    if (!groups) {
      available = sortedRows.length;
      const n = Math.min(sortedRows.length, limit);
      let detailRows = 0;
      for (let i = 0; i < n; i++) {
        const row = sortedRows[i];
        const key = rowKey(row);
        const detailsOpen = isOpen(row, key);
        items.push({ kind: 'row', key, row, posinset: i + 1, setsize: available, rowIndex: i + 2 + detailRows, detailsOpen });
        if (detailsOpen) detailRows++;
      }
      shown = n;
      return { items, shown, available, rowCount: available + 1 + detailRows };
    }
    groups.forEach((group, gi) => {
      const isCollapsed = collapsed.has(group.key);
      if (shown < limit) {
        items.push({ kind: 'group', key: `group:${group.key}`, group, collapsed: isCollapsed, posinset: gi + 1, rowIndex });
      }
      rowIndex++;
      if (isCollapsed) return;
      available += group.rows.length;
      group.rows.forEach((row, ri) => {
        if (shown < limit) {
          const key = rowKey(row);
          const detailsOpen = isOpen(row, key);
          items.push({ kind: 'row', key, row, posinset: ri + 1, setsize: group.rows.length, rowIndex, detailsOpen });
          shown++;
          if (detailsOpen) rowIndex++;
        }
        rowIndex++;
      });
    });
    return { items, shown, available, rowCount: rowIndex - 1 };
  }, [groups, sortedRows, collapsed, limit, rowKey, open, hasDetails]);

  const { items } = model;
  const grouped = !!groups;

  // ---- selection ----------------------------------------------------------
  const canSelect = React.useCallback(
    (row: Row) => selectable && (isRowSelectable ? isRowSelectable(row) : true),
    [selectable, isRowSelectable],
  );
  const visibleRows = items.filter((i): i is Extract<Item<Row>, { kind: 'row' }> => i.kind === 'row');
  const visibleSelectable = visibleRows.filter((i) => canSelect(i.row));
  const allVisibleSelected = visibleSelectable.length > 0 && visibleSelectable.every((i) => selected.has(i.key));
  const someSelected = selected.size > 0 && !allVisibleSelected;

  const latest = useLatest({ selected, visibleRows, canSelect, onSelectionChange });

  const setRange = React.useCallback((fromKey: string, toKey: string, on: boolean) => {
    const { selected: sel, visibleRows: list, canSelect: can, onSelectionChange: emit } = latest.current;
    const keys = list.map((i) => i.key);
    const a = keys.indexOf(fromKey);
    const b = keys.indexOf(toKey);
    if (a < 0 || b < 0) return false;
    const next = new Set(sel);
    const changed: string[] = [];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
      if (!can(list[i].row)) continue;
      if (next.has(list[i].key) !== on) changed.push(list[i].key);
      if (on) next.add(list[i].key);
      else next.delete(list[i].key);
    }
    // a range that changes nothing is no change: the page hears nothing.
    if (changed.length > 0) emit?.(next, { source: 'range', keys: changed, selected: on });
    return true;
  }, [latest]);

  const onToggle = React.useCallback(
    (key: string, shift: boolean) => {
      const { selected: sel, visibleRows: list, canSelect: can, onSelectionChange: emit } = latest.current;
      const item = list.find((i) => i.key === key);
      if (!item || !can(item.row)) return;
      const on = !sel.has(key);
      if (shift && anchorKey.current && anchorKey.current !== key && setRange(anchorKey.current, key, on)) {
        anchorKey.current = key;
        return;
      }
      const next = new Set(sel);
      if (on) next.add(key);
      else next.delete(key);
      anchorKey.current = key;
      emit?.(next, { source: 'row', keys: [key], selected: on });
    },
    [latest, setRange],
  );

  // every visible row that can be selected: the header's checkbox and ctrl+a.
  const selectAllVisible = () => {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    const added: string[] = [];
    for (const i of visibleSelectable) {
      if (!next.has(i.key)) added.push(i.key);
      next.add(i.key);
    }
    onSelectionChange(next, { source: 'all', keys: added, selected: true });
  };
  const toggleAllVisible = () => {
    if (!onSelectionChange) return;
    if (allVisibleSelected) {
      onSelectionChange(new Set(), { source: 'all', keys: visibleSelectable.map((i) => i.key), selected: false });
      return;
    }
    selectAllVisible();
  };

  // ---- roving focus: one row in the tab order; controls of other rows out --
  // incremental, so it stays cheap with thousands of rows rendered: controls
  // that just appeared leave the tab order once, then only the previous and the
  // current active row change.
  const lastActive = React.useRef<HTMLTableRowElement | null>(null);
  React.useLayoutEffect(() => {
    const body = tbodyRef.current;
    if (!body) return;
    // controls that appeared since the last commit leave the tab order once.
    for (const el of Array.from(body.querySelectorAll<HTMLElement>(UNMANAGED))) {
      el.setAttribute('data-nc-tab', el.getAttribute('tabindex') ?? '');
      el.tabIndex = -1;
    }
    let active: HTMLTableRowElement | null = null;
    let first: HTMLTableRowElement | null = null;
    for (const tr of Array.from(body.children) as HTMLTableRowElement[]) {
      if (!tr.hasAttribute('data-nc-item')) continue;
      if (!first) first = tr;
      if (tr.dataset.key === activeKey.current) {
        active = tr;
        break;
      }
    }
    if (!active) active = first;
    if (!active) return;
    activeKey.current = active.dataset.key ?? null;
    if (lastActive.current && lastActive.current !== active) setRowTabbable(lastActive.current, false);
    setRowTabbable(active, true);
    lastActive.current = active;
  });

  // positions (aria-rowindex, -posinset, -setsize) in one pass after each
  // commit, instead of as row props that would re-render every row.
  React.useLayoutEffect(() => {
    const body = tbodyRef.current;
    if (!body) return;
    let i = 0;
    for (const tr of Array.from(body.children) as HTMLTableRowElement[]) {
      if (!tr.hasAttribute('data-nc-item')) continue;
      const item = items[i++];
      if (!item) break;
      setAttr(tr, 'aria-rowindex', String(item.rowIndex));
      if (item.kind !== 'row') continue;
      if (grouped) {
        setAttr(tr, 'aria-posinset', String(item.posinset));
        setAttr(tr, 'aria-setsize', String(item.setsize));
      } else if (tr.hasAttribute('aria-posinset')) {
        // the table was grouped before: a row of a grid has no place in a set.
        tr.removeAttribute('aria-posinset');
        tr.removeAttribute('aria-setsize');
      }
    }
  });

  // when the row (or the "show more" button) that has focus leaves the list,
  // focus moves to the table's tab stop instead of falling to the page.
  const focusWithin = React.useRef(false);
  const wrapRefForFocus = React.useRef<HTMLDivElement | null>(null);
  React.useLayoutEffect(() => {
    if (!focusWithin.current) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const target =
      lastActive.current && lastActive.current.isConnected
        ? lastActive.current
        : tbodyRef.current?.querySelector<HTMLTableRowElement>('tr[data-nc-item]');
    target?.focus();
  });
  const trackFocus = {
    onFocusCapture: () => {
      focusWithin.current = true;
    },
    onBlurCapture: (e: React.FocusEvent) => {
      // a null relatedTarget is an element removed under the focus: still "within".
      if (e.relatedTarget && !wrapRefForFocus.current?.contains(e.relatedTarget as Node)) focusWithin.current = false;
    },
  };

  const focusItem = (tr: HTMLElement | null | undefined) => {
    if (!tr) return;
    tr.focus();
  };

  const onFocusIn = (e: React.FocusEvent<HTMLTableSectionElement>) => {
    const tr = owningRow(e.target as HTMLElement);
    if (!tr || tr === lastActive.current) return;
    // move the tab stop without a re-render.
    if (lastActive.current) setRowTabbable(lastActive.current, false);
    setRowTabbable(tr, true);
    lastActive.current = tr;
    activeKey.current = tr.dataset.key ?? null;
  };

  const itemOf = (tr: HTMLElement) => items.find((i) => i.key === tr.dataset.key);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTableSectionElement>) => {
    const tr = e.target as HTMLElement;
    if (!tr.matches('tr[data-nc-item]')) return; // a control inside the row keeps its own keys
    const trs = Array.from(tbodyRef.current?.querySelectorAll<HTMLTableRowElement>('tr[data-nc-item]') ?? []);
    const idx = trs.indexOf(tr as HTMLTableRowElement);
    const item = itemOf(tr);
    if (!item) return;
    const move = (to: number) => {
      const target = trs[Math.max(0, Math.min(trs.length - 1, to))];
      if (e.shiftKey && selectable && item.kind === 'row' && target?.dataset.kind === 'row') {
        const anchor = anchorKey.current ?? item.key;
        if (!anchorKey.current) anchorKey.current = item.key;
        setRange(anchor, target.dataset.key as string, true);
      }
      focusItem(target);
    };
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(idx + 1);
        return;
      case 'ArrowUp':
        e.preventDefault();
        move(idx - 1);
        return;
      case 'Home':
        e.preventDefault();
        focusItem(trs[0]);
        return;
      case 'End':
        e.preventDefault();
        focusItem(trs[trs.length - 1]);
        return;
      case 'PageDown':
        e.preventDefault();
        focusItem(trs[Math.min(trs.length - 1, idx + 10)]);
        return;
      case 'PageUp':
        e.preventDefault();
        focusItem(trs[Math.max(0, idx - 10)]);
        return;
    }
    if (item.kind === 'group') {
      if (e.key === 'ArrowRight' && item.collapsed) {
        e.preventDefault();
        toggleGroup(item.group.key, true);
      } else if (e.key === 'ArrowLeft' && !item.collapsed) {
        e.preventDefault();
        toggleGroup(item.group.key, false);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleGroup(item.group.key);
      }
      return;
    }
    if (e.key === ' ' && selectable) {
      e.preventDefault();
      if (!canSelect(item.row)) {
        // a refused key is answered; a new node each press, so the same words are said again.
        const text = rowNotSelectableLabel
          ? rowNotSelectableLabel(item.row)
          : rowLabel
            ? fill(words.dataTable.notSelectableRow, { name: rowLabel(item.row) })
            : words.dataTable.notSelectableUnnamedRow;
        setRefusal((r) => ({ n: r.n + 1, text }));
        return;
      }
      onToggle(item.key, e.shiftKey);
    } else if (e.key === 'Enter' && onRowPress) {
      e.preventDefault();
      onRowPress(item.row);
    } else if (e.key === 'ArrowLeft' && grouped) {
      e.preventDefault();
      for (let i = idx - 1; i >= 0; i--) {
        if (trs[i].dataset.kind === 'group') {
          focusItem(trs[i]);
          break;
        }
      }
    } else if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey) && selectable) {
      e.preventDefault();
      selectAllVisible();
    }
  };

  const onClick = (e: React.MouseEvent<HTMLTableSectionElement>) => {
    const target = e.target as HTMLElement;
    const tr = target.closest<HTMLTableRowElement>('tr[data-nc-item]');
    if (!tr) return;
    const hit = target.closest(INTERACTIVE);
    if (hit && tr.contains(hit)) return; // the row's own controls
    // selecting text, not the row — unless shift, which extends a selection of rows.
    if (!e.shiftKey && window.getSelection?.()?.toString()) return;
    const item = itemOf(tr);
    if (!item) return;
    if (item.kind === 'group') {
      toggleGroup(item.group.key);
      return;
    }
    if (onRowPress) onRowPress(item.row);
    else if (selectable) onToggle(item.key, e.shiftKey);
  };

  // ---- render -------------------------------------------------------------
  // pop-in by the table's own width (it may sit in a narrow panel on a wide
  // screen). until it is measured, every column shows.
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const width = useElementWidth(wrapRef);
  const hideLow = width != null && width <= (popinBelow?.low ?? LOW_BELOW);
  const hideMedium = width != null && width <= (popinBelow?.medium ?? MEDIUM_BELOW);
  const narrow = width != null && width <= MEDIUM_BELOW;
  const primary = columns.find((c) => c.rowHeader) ?? columns[0];
  const { shownColumns, popins } = React.useMemo(() => {
    const popped = (c: DataTableColumn<Row>) =>
      c !== primary && ((c.importance === 'low' && hideLow) || (c.importance === 'medium' && hideMedium));
    return { shownColumns: columns.filter((c) => !popped(c)), popins: columns.filter(popped) };
  }, [columns, primary, hideLow, hideMedium]);
  const colCount = shownColumns.length + (selectable ? 1 : 0) + (detailsColumn ? 1 : 0);

  // how many a group holds: a value of its own after the name, never a part of it.
  const groupSize = (group: DataTableGroup<Row>) => {
    const n = groupCount ? groupCount(group) : group.rows.length;
    if (n == null) return null;
    return (
      <span className="nc-dt__groupcount">
        <span aria-hidden="true">{formatCount(n, lang)}</span>
        <span className="nc-sr-only">, {counted(words.dataTable.groupRows, n, lang)}</span>
      </span>
    );
  };
  const partId = (key: string) => `${baseId}-${encodeURIComponent(key)}`;
  const detailsLabel = (row: Row) =>
    rowLabel ? fill(words.dataTable.rowDetails, { name: rowLabel(row) }) : words.dataTable.unnamedRowDetails;
  const role = grouped ? 'treegrid' : 'grid';

  const header = (c: DataTableColumn<Row>) => {
    const sortable = !!(onSortChange && c.sortable !== false && (c.sortValue || c.compare || manualSort));
    const isSorted = sort?.columnId === c.id;
    const nextSort = (): DataTableSort => ({
      columnId: c.id,
      direction: isSorted
        ? sort!.direction === 'ascending'
          ? 'descending'
          : 'ascending'
        : (c.firstSortDirection ?? 'ascending'),
    });
    // a header that may wrap and is a plain string of words is drawn as two
    // parts, each on one line, so it takes at most two lines.
    const parts = c.wrapHeader && typeof c.header === 'string' ? splitHeader(c.header) : null;
    const label = parts ? (
      <>
        <span className="nc-dt__th-part">{parts[0]}</span> <span className="nc-dt__th-part">{parts[1]}</span>
      </>
    ) : (
      c.header
    );
    return (
      <th
        key={c.id}
        scope="col"
        aria-sort={isSorted ? sort!.direction : undefined}
        className={cx('nc-dt__th', c.wrapHeader && 'nc-dt__th--wrap')}
        style={{ textAlign: c.align ?? 'left', width: c.width }}
      >
        {sortable ? (
          <button
            type="button"
            className={cx('nc-dt__sort', isSorted && 'nc-dt__sort--active')}
            onClick={() => onSortChange!(nextSort())}
          >
            <span>{label}</span>
            <SortGlyph direction={isSorted ? sort!.direction : undefined} />
          </button>
        ) : (
          label
        )}
      </th>
    );
  };

  return (
    <div
      ref={(el) => {
        wrapRef.current = el;
        wrapRefForFocus.current = el;
      }}
      {...trackFocus}
      className={cx(
        'nc-dt',
        narrow && 'nc-dt--narrow',
        dense && 'nc-dt--dense',
        stickyHeader && 'nc-dt--sticky',
        loading && 'nc-dt--loading',
        className,
      )}
    >
      <table
        role={role}
        aria-label={aria['aria-label']}
        aria-labelledby={aria['aria-labelledby']}
        aria-rowcount={model.rowCount}
        aria-colcount={colCount}
        aria-multiselectable={selectable || undefined}
        aria-busy={loading || undefined}
        className="nc-dt__table"
      >
        <thead className="nc-dt__head">
          <tr aria-rowindex={1}>
            {selectable ? (
              <th scope="col" className="nc-dt__th nc-dt__select">
                <Checkbox
                  aria-label={words.dataTable.selectAllVisible}
                  checked={allVisibleSelected}
                  indeterminate={someSelected}
                  disabled={visibleSelectable.length === 0}
                  onChange={toggleAllVisible}
                />
              </th>
            ) : null}
            {detailsColumn ? (
              <th scope="col" className="nc-dt__th nc-dt__toggle">
                <span className="nc-sr-only">{words.dataTable.details}</span>
              </th>
            ) : null}
            {shownColumns.map(header)}
          </tr>
        </thead>
        <tbody
          ref={tbodyRef}
          className="nc-dt__body"
          onKeyDown={onKeyDown}
          onClick={onClick}
          onFocus={onFocusIn}
          onMouseDown={(e) => {
            // shift+click selects a range of rows; keep the browser from selecting text instead.
            const target = e.target as HTMLElement;
            if (e.shiftKey && !target.closest(INTERACTIVE) && !target.closest('tr[data-nc-details]')) e.preventDefault();
          }}
        >
          {items.length === 0 && empty != null ? (
            <tr className="nc-dt__emptyrow">
              <td className="nc-dt__empty" colSpan={colCount}>
                {empty}
              </td>
            </tr>
          ) : null}
          {items.map((item) =>
            item.kind === 'group' ? (
              <tr
                key={item.key}
                data-nc-item=""
                data-kind="group"
                data-key={item.key}
                tabIndex={-1}
                aria-rowindex={item.rowIndex}
                aria-level={1}
                aria-posinset={item.posinset}
                aria-setsize={groups!.length}
                aria-expanded={!item.collapsed}
                className={cx('nc-dt__group', item.collapsed && 'nc-dt__group--collapsed')}
              >
                <td className="nc-dt__groupcell" colSpan={colCount}>
                  <div className="nc-dt__groupbar">
                    <svg viewBox="0 0 12 12" width="0.75rem" height="0.75rem" fill="none" aria-hidden="true" className="nc-dt__caret">
                      <path d="M4 2.5 L7.5 6 L4 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
                    </svg>
                    <span className="nc-dt__groupname">
                      <span className="nc-dt__grouplabel">{groupHeader ? groupHeader(item.group) : item.group.key}</span>
                      {groupSize(item.group)}
                    </span>
                    {groupAction ? <span className="nc-dt__groupaction">{groupAction(item.group)}</span> : null}
                  </div>
                </td>
              </tr>
            ) : (
              <React.Fragment key={item.key}>
                <DataRow<Row>
                  row={item.row}
                  itemKey={item.key}
                  columns={shownColumns}
                  primaryId={primary?.id ?? ''}
                  popins={popins}
                  partId={partId(item.key)}
                  detailsColumn={detailsColumn}
                  hasDetails={hasDetails(item.row)}
                  detailsOpen={item.detailsOpen}
                  detailsLabel={detailsColumn ? detailsLabel(item.row) : ''}
                  onToggleDetails={onToggleDetails}
                  selectable={selectable}
                  isSelected={selected.has(item.key)}
                  canSelect={canSelect(item.row)}
                  selectLabel={
                    !selectable
                      ? ''
                      : rowLabel
                        ? fill(words.dataTable.selectRow, { name: rowLabel(item.row) })
                        : words.dataTable.selectUnnamedRow
                  }
                  grouped={grouped}
                  highlight={rowHighlight?.(item.row)}
                  onToggle={onToggle}
                />
                {item.detailsOpen ? (
                  <tr
                    data-nc-details=""
                    aria-rowindex={item.rowIndex + 1}
                    // in a tree it stands at its row's level, not at a group's.
                    aria-level={grouped ? 2 : undefined}
                    className="nc-dt__detailsrow"
                  >
                    <td className="nc-dt__detailscell" colSpan={colCount}>
                      <div
                        id={`${partId(item.key)}-d`}
                        role="group"
                        aria-label={detailsLabel(item.row)}
                        className="nc-dt__details"
                      >
                        {rowDetails!(item.row)}
                      </div>
                    </td>
                  </tr>
                ) : null}
              </React.Fragment>
            ),
          )}
        </tbody>
      </table>
      {selectable ? (
        <span className="nc-sr-only" aria-live="polite" aria-atomic="true" data-nc-announce="">
          {refusal.n > 0 ? <span key={refusal.n}>{refusal.text}</span> : null}
        </span>
      ) : null}
      {growing && model.available > 0 ? (
        <div className="nc-dt__growing">
          <span className="nc-dt__growing-count" aria-live="polite">
            {formatGrowing
              ? formatGrowing(model.shown, rows.length)
              : fill(words.dataTable.shownOfTotal, {
                  shown: formatCount(model.shown, lang),
                  total: formatCount(rows.length, lang),
                })}
          </span>
          {model.shown < model.available ? (
            <Button size="sm" onClick={() => setLimit((l) => l + pageSize)}>
              {counted(words.dataTable.showMore, Math.min(pageSize, model.available - model.shown), lang)}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
