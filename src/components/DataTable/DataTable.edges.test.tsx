// the edges a review found untested: ids, empty values, what a range reports,
// a row without details, a details row in a tree, a press in the details.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import * as React from 'react';
import { DataTable, type DataTableColumn, type DataTableSelectionChange, type DataTableSort } from './DataTable';

const measured = vi.hoisted(() => ({ width: null as number | null }));
vi.mock('../../lib/useElementWidth', () => ({ useElementWidth: () => measured.width }));

interface Episode {
  id: string;
  show: string;
  code: string;
  aired: string | null;
  size: string;
}
// the first key holds a space: an id built from it must still be one id.
const EPISODES: Episode[] = [
  { id: 'a 1', show: 'A', code: 'S04E07', aired: '12 Oct', size: '1.2 GB' },
  { id: 'a2', show: 'A', code: 'S04E08', aired: null, size: '1.4 GB' },
  { id: 'b1', show: 'B', code: 'S01E02', aired: '1 Sep', size: '0.9 GB' },
  { id: 'b2', show: 'B', code: 'S01E03', aired: '8 Sep', size: '1.1 GB' },
];
const COLUMNS: DataTableColumn<Episode>[] = [
  { id: 'code', header: 'episode', cell: (r) => r.code, sortValue: (r) => r.code },
  { id: 'aired', header: 'aired', cell: (r) => r.aired, sortValue: (r) => r.aired, importance: 'low' },
  { id: 'size', header: 'size', cell: (r) => r.size, importance: 'medium' },
];
type Props = Partial<React.ComponentProps<typeof DataTable<Episode>>> & {
  onChange?: (next: Set<string>, change: DataTableSelectionChange) => void;
  sorts?: boolean;
};
function Harness({ onChange, sorts = true, ...rest }: Props) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [sort, setSort] = React.useState<DataTableSort | null>(null);
  return (
    <DataTable<Episode>
      aria-label="episodes"
      columns={COLUMNS}
      rows={EPISODES}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.code}
      selectable
      selected={selected}
      onSelectionChange={(next, change) => {
        setSelected(next);
        onChange?.(next, change);
      }}
      sort={sort}
      onSortChange={sorts ? setSort : undefined}
      rowDetails={(r) => <p>more on {r.code}</p>}
      {...rest}
    />
  );
}
const rows = () => Array.from(document.querySelectorAll<HTMLTableRowElement>('tbody > tr[data-nc-item]'));
const detailsRows = () => Array.from(document.querySelectorAll<HTMLTableRowElement>('tbody > tr[data-nc-details]'));
const box = (name: string) => screen.getByRole('checkbox', { name: `select ${name}` });
/** what the page heard last: the next selection, and what was pressed. */
const last = (heard: ReturnType<typeof vi.fn>) =>
  heard.mock.calls[heard.mock.calls.length - 1] as [Set<string>, DataTableSelectionChange];

beforeEach(() => {
  measured.width = null;
});

describe('DataTable: a row’s details, the edges', () => {
  it('keeps the toggle’s cell, empty, in a row without details, so the columns stay in line', () => {
    render(<Harness hasRowDetails={(r) => r.id !== 'a2'} openRows={new Set(['a2'])} />);
    const [, without] = rows();
    expect(within(without).queryByRole('button', { name: /details/ })).toBeNull();
    const cell = without.querySelector('td.nc-dt__toggle');
    expect(cell).not.toBeNull();
    expect(cell).toBeEmptyDOMElement();
    // every row has as many cells as the header.
    const headers = document.querySelectorAll('thead th').length;
    for (const row of rows()) expect(row.children).toHaveLength(headers);
    expect(detailsRows()).toHaveLength(0);
  });

  it('builds one id from a key with a space, and two tables on a page share none', () => {
    render(
      <>
        <Harness defaultOpenRows={['a 1']} />
        <Harness defaultOpenRows={['a 1']} />
      </>,
    );
    const toggles = screen.getAllByRole('button', { name: 'details: S04E07' });
    expect(toggles).toHaveLength(2);
    const ids = toggles.map((t) => t.getAttribute('aria-controls') as string);
    expect(ids[0]).not.toBe(ids[1]);
    for (const id of ids) {
      // one id, not a list of two: a space would make it two.
      expect(id).not.toMatch(/\s/);
      expect(document.getElementById(id)).toHaveAttribute('role', 'group');
    }
    expect(new Set(Array.from(document.querySelectorAll('[id]')).map((el) => el.id)).size).toBe(
      document.querySelectorAll('[id]').length,
    );
  });

  it('gives a details row in a tree its row’s level, and none in a flat table', () => {
    const { unmount } = render(<Harness groupBy={(r) => r.show} openRows={new Set(['a2'])} />);
    expect(detailsRows()[0]).toHaveAttribute('aria-level', '2');
    expect(detailsRows()[0].previousElementSibling).toHaveAttribute('aria-level', '2');
    unmount();
    render(<Harness openRows={new Set(['a2'])} />);
    expect(detailsRows()[0]).not.toHaveAttribute('aria-level');
  });

  it('leaves a shift press in the details to the browser, so text there can be selected', () => {
    render(<Harness openRows={new Set(['a2'])} />);
    const inDetails = createEvent.mouseDown(screen.getByText('more on S04E08'), { shiftKey: true });
    fireEvent(screen.getByText('more on S04E08'), inDetails);
    expect(inDetails.defaultPrevented).toBe(false);
    // in a row the same press belongs to the range.
    const cell = rows()[0].querySelector('td:last-child') as HTMLElement;
    const inRow = createEvent.mouseDown(cell, { shiftKey: true });
    fireEvent(cell, inRow);
    expect(inRow.defaultPrevented).toBe(true);
  });
});

describe('DataTable: what a range reports', () => {
  it('reports a range that unticks as unticked, with the rows it unticked', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(box('S04E07'));
    fireEvent.click(box('S01E02'), { shiftKey: true });
    expect(last(onChange)[1]).toEqual({ source: 'range', keys: ['a2', 'b1'], selected: true });
    // unticking the anchor, then shift on the third row: the range between them is unticked.
    fireEvent.click(box('S04E07'));
    expect(last(onChange)[1]).toEqual({ source: 'row', keys: ['a 1'], selected: false });
    fireEvent.click(box('S01E02'), { shiftKey: true });
    const [next, change] = last(onChange);
    expect(change).toEqual({ source: 'range', keys: ['a2', 'b1'], selected: false });
    expect(Array.from(next)).toEqual([]);
  });

  it('reports nothing for a range that changes nothing', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(box('S04E07'));
    fireEvent.click(box('S01E02'), { shiftKey: true });
    const calls = onChange.mock.calls.length;
    // every row from the first to the second is ticked already.
    rows()[0].focus();
    fireEvent.keyDown(rows()[0], { key: 'ArrowDown', shiftKey: true });
    expect(onChange).toHaveBeenCalledTimes(calls);
  });
});

describe('DataTable: a moved value', () => {
  it('keeps 0 as a value, and leaves out an empty text', () => {
    measured.width = 400;
    const values: Record<string, React.ReactNode> = { 'a 1': 0, a2: '', b1: 'x', b2: null };
    const columns: DataTableColumn<Episode>[] = [
      COLUMNS[0],
      { id: 'count', header: 'count', cell: (r) => values[r.id], importance: 'low' },
    ];
    render(<Harness columns={columns} />);
    const moved = rows().map((row) => Array.from(row.querySelectorAll('.nc-dt__popin-value')).map((el) => el.textContent));
    expect(moved).toEqual([['0'], [], ['x'], []]);
    // a row with nothing moved is not described by an empty line.
    expect(rows().map((row) => row.querySelector('th')?.hasAttribute('aria-describedby'))).toEqual([true, false, true, false]);
  });
});

describe('DataTable: sorting', () => {
  it('has no sort buttons in a table that is not told how to change its sort', () => {
    render(<Harness sorts={false} />);
    expect(document.querySelectorAll('.nc-dt__sort')).toHaveLength(0);
    for (const header of document.querySelectorAll('thead th')) expect(within(header as HTMLElement).queryByRole('button')).toBeNull();
  });

  it('has them once it is', () => {
    render(<Harness />);
    expect(document.querySelectorAll('.nc-dt__sort').length).toBeGreaterThan(0);
  });

  const header = (text: string) =>
    Array.from(document.querySelectorAll<HTMLElement>('thead th')).find((th) => th.textContent?.includes(text)) as HTMLElement;

  it('sorts a column that only says how two rows compare', () => {
    const columns: DataTableColumn<Episode>[] = COLUMNS.map((c) =>
      c.id === 'size' ? { ...c, compare: (a, b) => a.size.localeCompare(b.size) } : c,
    );
    render(<Harness columns={columns} />);
    expect(header('size').querySelector('.nc-dt__sort')).not.toBeNull();
  });

  it('leaves a column alone that says neither', () => {
    render(<Harness />);
    expect(header('size').querySelector('.nc-dt__sort')).toBeNull();
    expect(header('aired').querySelector('.nc-dt__sort')).not.toBeNull();
  });
});
