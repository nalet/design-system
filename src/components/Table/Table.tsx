import * as React from 'react';
import { cx } from '../../lib/cx';
import { useLanguage } from '../../lib/language';
import { useOverflowX } from '../../lib/useOverflowX';
import { useElementWidth } from '../../lib/useElementWidth';
import { rem } from '../../lib/rem';
import '../../lib/link.css';
import './Table.css';

export interface TableColumn<Row> {
  /** Column key, used for the cell value when no `render` is given. */
  key: keyof Row & string;
  /** Header label, lowercase. */
  header: React.ReactNode;
  /** Custom cell renderer. */
  render?: (row: Row, index: number) => React.ReactNode;
  /** Text alignment. Default left. */
  align?: 'left' | 'right' | 'center';
  /** fixed/min width. */
  width?: string | number;
}

export interface TableProps<Row> extends React.TableHTMLAttributes<HTMLTableElement> {
  columns: TableColumn<Row>[];
  rows: Row[];
  /** Stable key per row. Defaults to the row index. */
  rowKey?: (row: Row, index: number) => React.Key;
  /** Tighter cell padding. */
  dense?: boolean;
  /** Shown when rows is empty. Default "no rows", in the page's language. */
  empty?: React.ReactNode;
}

/**
 * Table — a hairline-grid data table with mono headers. Square, no zebra by
 * default (terminal rows). Pass `columns` + `rows`, or use the primitives.
 */
export function Table<Row>({
  columns,
  rows,
  rowKey,
  dense,
  empty,
  className,
  ...rest
}: TableProps<Row>) {
  const { words } = useLanguage();
  // a table wider than its frame scrolls sideways; while it does, the frame is a
  // focusable, named region so the keyboard can scroll it too.
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const overflowing = useOverflowX(scrollRef);
  // an empty table can still be wider than its frame, by its headers: what it
  // says then is as wide as the frame and stays in it while the frame scrolls.
  const frameWidth = useElementWidth(scrollRef);
  const said = empty === undefined ? words.table.empty : empty;
  const region = overflowing
    ? {
        tabIndex: 0,
        role: 'region',
        'aria-label': rest['aria-labelledby'] ? undefined : (rest['aria-label'] ?? words.table.region),
        'aria-labelledby': rest['aria-labelledby'],
      }
    : {};
  return (
    <div ref={scrollRef} className="nc-table__scroll" {...region}>
      <table className={cx('nc-table', dense && 'nc-table--dense', className)} {...rest}>
        <thead className="nc-table__head">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className="nc-table__th"
                style={{ textAlign: c.align ?? 'left', width: c.width }}
                scope="col"
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="nc-table__empty" colSpan={columns.length}>
                {said == null || said === false || said === '' ? null : (
                  <div
                    className="nc-table__empty-in"
                    style={overflowing && frameWidth != null ? { inlineSize: rem(frameWidth) } : undefined}
                  >
                    {said}
                  </div>
                )}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={rowKey ? rowKey(row, i) : i} className="nc-table__tr">
                {columns.map((c) => (
                  <td key={c.key} className="nc-table__td" style={{ textAlign: c.align ?? 'left' }}>
                    {c.render ? c.render(row, i) : (row[c.key] as React.ReactNode)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/* low-level primitives for hand-built tables */
export const Thead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <thead {...p} className={cx('nc-table__head', p.className)} />
);
export const Tbody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <tbody {...p} />;
export const Tr = (p: React.HTMLAttributes<HTMLTableRowElement>) => (
  <tr {...p} className={cx('nc-table__tr', p.className)} />
);
export const Th = (p: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th {...p} className={cx('nc-table__th', p.className)} />
);
export const Td = (p: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td {...p} className={cx('nc-table__td', p.className)} />
);
