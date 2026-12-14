import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { DataTable, type DataTableColumn, type DataTableSelectionChange, type DataTableSort } from './DataTable';
import { Language } from '../../lib/language';
import { expectNoAxeViolations } from '../../test/axe';

// the table's measured width: null is "not measured yet", as in jsdom.
const measured = vi.hoisted(() => ({ width: null as number | null }));
vi.mock('../../lib/useElementWidth', () => ({ useElementWidth: () => measured.width }));

interface Ep {
  id: string;
  show: string;
  code: string;
  aired: string | null;
  size: string;
  note: string;
}

const EPS: Ep[] = [
  { id: 'a1', show: 'The Example Show', code: 'S04E07', aired: '12 Oct', size: '1.2 GB', note: 'no release passed the profile' },
  { id: 'a2', show: 'The Example Show', code: 'S04E08', aired: null, size: '1.4 GB', note: '' },
  { id: 'b1', show: 'Copper Valley', code: 'S01E02', aired: '1 Sep', size: '0.9 GB', note: 'waiting for its turn' },
  { id: 'b2', show: 'Copper Valley', code: 'S01E03', aired: '8 Sep', size: '1.1 GB', note: 'waiting for its turn' },
];

const COLUMNS: DataTableColumn<Ep>[] = [
  { id: 'code', header: 'episode', cell: (r) => r.code, sortValue: (r) => r.code },
  { id: 'aired', header: 'aired', cell: (r) => r.aired, sortValue: (r) => r.aired, importance: 'low' },
  { id: 'size', header: 'size', cell: (r) => r.size, importance: 'medium', popinLabel: '' },
  { id: 'actions', header: <span className="nc-sr-only">actions</span>, cell: (r) => <button type="button">retry {r.code}</button>, sortable: false },
];

type Props = Partial<React.ComponentProps<typeof DataTable<Ep>>> & {
  onChange?: (next: Set<string>, change: DataTableSelectionChange) => void;
};

function Harness({ onChange, ...rest }: Props) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [sort, setSort] = React.useState<DataTableSort | null>(null);
  return (
    <DataTable<Ep>
      aria-label="missing episodes"
      columns={COLUMNS}
      rows={EPS}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.code}
      selectable
      selected={selected}
      onSelectionChange={(next, change) => {
        setSelected(next);
        onChange?.(next, change);
      }}
      sort={sort}
      onSortChange={setSort}
      {...rest}
    />
  );
}

const details = (r: Ep) => (
  <p>
    {r.note} <a href="#why">why {r.code}</a>
  </p>
);
const dataRows = () => screen.getAllByRole('row').filter((r) => r.hasAttribute('data-nc-item'));

beforeEach(() => {
  measured.width = null;
});

describe('DataTable: what was pressed when the selection changes', () => {
  it('says a row, a range, and every visible row, with the rows the press changed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const last = () => onChange.mock.calls[onChange.mock.calls.length - 1] as [Set<string>, DataTableSelectionChange];

    await user.click(screen.getByRole('checkbox', { name: 'select S04E07' }));
    expect(last()[1]).toEqual({ source: 'row', keys: ['a1'], selected: true });

    // a range from the last row toggled: only the rows it changed are named.
    fireEvent.click(screen.getByRole('checkbox', { name: 'select S01E02' }), { shiftKey: true });
    expect(last()[1]).toEqual({ source: 'range', keys: ['a2', 'b1'], selected: true });
    expect([...last()[0]]).toEqual(['a1', 'a2', 'b1']);

    const all = screen.getByRole('checkbox', { name: 'select every visible row' });
    await user.click(all);
    expect(last()[1]).toEqual({ source: 'all', keys: ['b2'], selected: true });

    // the header's checkbox, unticked: the set is empty, and the rows it unticked are named.
    await user.click(all);
    expect(last()[0].size).toBe(0);
    expect(last()[1]).toEqual({ source: 'all', keys: ['a1', 'a2', 'b1', 'b2'], selected: false });

    await user.click(screen.getByRole('checkbox', { name: 'select S01E03' }));
    await user.click(screen.getByRole('checkbox', { name: 'select S01E03' }));
    expect(last()[1]).toEqual({ source: 'row', keys: ['b2'], selected: false });
  });

  it('says every visible row for ctrl+a, and a row for space', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} isRowSelectable={(r) => r.id !== 'a2'} />);
    dataRows()[0].focus();
    await user.keyboard(' ');
    expect(onChange.mock.calls[0][1]).toEqual({ source: 'row', keys: ['a1'], selected: true });
    await user.keyboard('{Control>}a{/Control}');
    expect(onChange.mock.calls[1][1]).toEqual({ source: 'all', keys: ['b1', 'b2'], selected: true });
  });

  it('lets a view tell the one row shown from the header: the hidden ticked rows are its own to keep', async () => {
    const user = userEvent.setup();
    // a view that keeps what a filter hides: it applies the change, not the set.
    function Filtered() {
      const [kept, setKept] = React.useState<Set<string>>(new Set(['a1', 'b1', 'b2']));
      return (
        <>
          <DataTable<Ep>
            aria-label="missing episodes"
            columns={COLUMNS}
            rows={EPS.slice(0, 1)}
            rowKey={(r) => r.id}
            rowLabel={(r) => r.code}
            selectable
            selected={kept}
            onSelectionChange={(_next, change) =>
              setKept((now) => {
                const next = new Set(now);
                for (const k of change.keys) change.selected ? next.add(k) : next.delete(k);
                return next;
              })
            }
          />
          <output>{[...kept].join(' ')}</output>
        </>
      );
    }
    render(<Filtered />);
    await user.click(screen.getByRole('checkbox', { name: 'select S04E07' }));
    expect(screen.getByRole('status')).toHaveTextContent('b1 b2');
  });
});

describe('DataTable: columns that do not sort', () => {
  it('gives a column with sortable false no sort button, also when the rows arrive sorted', () => {
    const { rerender } = render(<Harness />);
    expect(screen.getByRole('button', { name: 'episode' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'actions' })).toBeNull();
    // size has nothing to sort by.
    expect(screen.queryByRole('button', { name: 'size' })).toBeNull();

    rerender(<Harness manualSort />);
    expect(screen.getByRole('button', { name: 'size' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'actions' })).toBeNull();

    const columns = COLUMNS.map((c) => (c.id === 'code' ? { ...c, sortable: false } : c));
    rerender(<Harness columns={columns} />);
    expect(screen.queryByRole('button', { name: 'episode' })).toBeNull();
  });
});

describe('DataTable: columns moved under the row header', () => {
  it('moves them at the widths the table is given', () => {
    measured.width = 900;
    const { rerender } = render(<Harness />);
    expect(screen.getByRole('columnheader', { name: 'aired' })).toBeInTheDocument();
    rerender(<Harness popinBelow={{ low: 1000 }} />);
    expect(screen.queryByRole('columnheader', { name: 'aired' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'size' })).toBeInTheDocument();
    rerender(<Harness popinBelow={{ low: 1000, medium: 900 }} />);
    expect(screen.queryByRole('columnheader', { name: 'size' })).toBeNull();
    // the smaller padding of a narrow table stays with 480, whatever moves the columns.
    expect(document.querySelector('.nc-dt')).not.toHaveClass('nc-dt--narrow');
  });

  it('leaves out a moved column with nothing to say, and an empty label', () => {
    measured.width = 400;
    render(<Harness />);
    const [first, second] = dataRows();
    expect(within(first).getByText('aired')).toHaveClass('nc-dt__popin-label');
    expect(within(first).getByText('12 Oct')).toBeInTheDocument();
    // S04E08 has no date: no label stands alone.
    expect(within(second).queryByText('aired')).toBeNull();
    // size is moved with an empty label: the value alone.
    expect(within(second).getByText('1.4 GB')).toHaveClass('nc-dt__popin-value');
    expect(second.querySelectorAll('.nc-dt__popin-label')).toHaveLength(0);
    expect(second.querySelectorAll('.nc-dt__popin')).toHaveLength(1);
  });

  it('names the row by its own content; the moved values describe it', () => {
    measured.width = 400;
    render(<Harness />);
    const header = screen.getByRole('rowheader', { name: 'S04E07' });
    expect(header).toHaveAccessibleDescription('aired 12 Oct 1.2 GB');
    expect(screen.getAllByRole('rowheader').map((h) => h.getAttribute('aria-labelledby')?.length ? 'own' : 'whole')).toEqual([
      'own',
      'own',
      'own',
      'own',
    ]);
  });

  it('a wide table names its rows as before, with nothing added', () => {
    render(<Harness />);
    const header = screen.getByRole('rowheader', { name: 'S04E07' });
    expect(header).not.toHaveAttribute('aria-labelledby');
    expect(header).not.toHaveAttribute('aria-describedby');
    expect(header.children).toHaveLength(0);
  });
});

describe('DataTable: a row’s details', () => {
  it('opens them under the row from the toggle, in a row of their own', async () => {
    const user = userEvent.setup();
    render(<Harness rowDetails={details} />);
    const grid = screen.getByRole('grid');
    expect(grid).toHaveAttribute('aria-colcount', '6');
    expect(grid).toHaveAttribute('aria-rowcount', '5');
    expect(screen.getByRole('columnheader', { name: 'details' })).toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: 'details: S04E07' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).not.toHaveAttribute('aria-controls');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const group = screen.getByRole('group', { name: 'details: S04E07' });
    expect(toggle).toHaveAttribute('aria-controls', group.id);
    expect(group).toHaveTextContent('no release passed the profile');
    // right under its row, across every column, and a row of the grid.
    const row = dataRows()[0];
    const under = row.nextElementSibling as HTMLElement;
    expect(under).toContainElement(group);
    expect(under.querySelector('td')).toHaveAttribute('colspan', '6');
    expect(grid).toHaveAttribute('aria-rowcount', '6');
    expect(row).toHaveAttribute('aria-rowindex', '2');
    expect(under).toHaveAttribute('aria-rowindex', '3');
    expect(dataRows()[1]).toHaveAttribute('aria-rowindex', '4');
    // the title alone names the row.
    expect(screen.getByRole('rowheader', { name: 'S04E07' })).toBeInTheDocument();

    await user.click(toggle);
    expect(screen.queryByRole('group', { name: 'details: S04E07' })).toBeNull();
    expect(grid).toHaveAttribute('aria-rowcount', '5');
    expect(dataRows()[1]).toHaveAttribute('aria-rowindex', '3');
  });

  it('neither selects nor presses the row from the toggle or from inside the details', async () => {
    const user = userEvent.setup();
    const onRowPress = vi.fn();
    const onChange = vi.fn();
    const { rerender } = render(<Harness rowDetails={details} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'details: S04E07' }));
    await user.click(screen.getByRole('group', { name: 'details: S04E07' }));
    await user.click(screen.getByText(/no release passed the profile/));
    expect(onChange).not.toHaveBeenCalled();
    rerender(<Harness rowDetails={details} onChange={onChange} onRowPress={onRowPress} />);
    await user.click(screen.getByText(/no release passed the profile/));
    await user.click(screen.getByRole('button', { name: 'details: S04E08' }));
    expect(onRowPress).not.toHaveBeenCalled();
    expect(dataRows().some((r) => r.getAttribute('aria-selected') === 'true')).toBe(false);
  });

  it('keeps the open rows itself, or leaves them to the page', async () => {
    const user = userEvent.setup();
    const first = render(<Harness rowDetails={details} defaultOpenRows={['b1']} />);
    expect(screen.getByRole('group', { name: 'details: S01E02' })).toBeInTheDocument();
    first.unmount();

    const onOpenRowsChange = vi.fn();
    const page = (openRows: Set<string>) => <Harness rowDetails={details} openRows={openRows} onOpenRowsChange={onOpenRowsChange} />;
    const second = render(page(new Set()));
    await user.click(screen.getByRole('button', { name: 'details: S04E07' }));
    expect([...onOpenRowsChange.mock.calls[0][0]]).toEqual(['a1']);
    // controlled: nothing opens until the page says so.
    expect(screen.queryByRole('group', { name: 'details: S04E07' })).toBeNull();
    second.rerender(page(new Set(['a1', 'b2'])));
    expect(screen.getByRole('group', { name: 'details: S04E07' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'details: S01E03' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'details: S04E07' }));
    expect([...onOpenRowsChange.mock.calls[1][0]]).toEqual(['b2']);
  });

  it('gives a row with nothing more to say no toggle, and never opens it', () => {
    render(<Harness rowDetails={details} hasRowDetails={(r) => r.note !== ''} defaultOpenRows={['a2', 'b1']} />);
    expect(screen.queryByRole('button', { name: 'details: S04E08' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^details: / })).toHaveLength(3);
    expect(screen.queryByRole('group', { name: 'details: S04E08' })).toBeNull();
    expect(screen.getByRole('group', { name: 'details: S01E02' })).toBeInTheDocument();
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '6');
  });

  it('is reached with the keyboard from its row, and its controls follow the row’s tab stop', async () => {
    const user = userEvent.setup();
    render(<Harness rowDetails={details} defaultOpenRows={['a2']} />);
    const rows = dataRows();
    const link = screen.getByRole('link', { name: 'why S04E08' });
    // the second row is not the tab stop: neither are the controls in its details.
    expect(link.tabIndex).toBe(-1);
    rows[0].focus();
    await user.keyboard('{Tab}{Tab}');
    expect(screen.getByRole('button', { name: 'details: S04E07' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('group', { name: 'details: S04E07' })).toBeInTheDocument();
    // arrows move between data rows; the rows of details are not stops.
    rows[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(rows[1]).toHaveFocus();
    expect(link.tabIndex).toBe(0);
    expect(screen.getByRole('link', { name: 'why S04E07' }).tabIndex).toBe(-1);
    // a click into another row's details makes that row the tab stop.
    await user.click(screen.getByRole('link', { name: 'why S04E07' }));
    expect(rows[0].tabIndex).toBe(0);
    expect(rows[1].tabIndex).toBe(-1);
  });

  it('counts details in a grouped table, and only those of rows that are shown', async () => {
    const user = userEvent.setup();
    render(<Harness rowDetails={details} groupBy={(r) => r.show} defaultOpenRows={['a1', 'b2']} growing={3} />);
    const grid = screen.getByRole('treegrid');
    // header, two groups, four rows, and the details of a1; b2 is past the three rows shown.
    expect(grid).toHaveAttribute('aria-rowcount', '8');
    expect(screen.queryByRole('group', { name: 'details: S01E03' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'show 1 more' }));
    expect(screen.getByRole('group', { name: 'details: S01E03' })).toBeInTheDocument();
    expect(grid).toHaveAttribute('aria-rowcount', '9');
  });

  it('comes after the moved values on a narrow table', () => {
    measured.width = 400;
    render(<Harness rowDetails={details} defaultOpenRows={['a1']} />);
    const row = dataRows()[0];
    expect(within(row).getByText('12 Oct')).toBeInTheDocument();
    expect(row.nextElementSibling).toContainElement(screen.getByRole('group', { name: 'details: S04E07' }));
    expect(row.nextElementSibling?.querySelector('td')).toHaveAttribute('colspan', '4');
  });

  it('a table that is no longer grouped leaves no place in a set on its rows', () => {
    const { rerender } = render(<Harness groupBy={(r) => r.show} />);
    expect(dataRows()[0]).toHaveAttribute('aria-setsize', '2');
    rerender(<Harness />);
    expect(dataRows().some((r) => r.hasAttribute('aria-setsize') || r.hasAttribute('aria-posinset'))).toBe(false);
  });

  it('reads in German, and without a name for the rows', () => {
    const { rerender } = render(
      <Language lang="de">
        <Harness rowDetails={details} defaultOpenRows={['a1']} />
      </Language>,
    );
    expect(screen.getByRole('button', { name: 'details: S04E07' })).toBeInTheDocument();
    rerender(<Harness rowDetails={details} defaultOpenRows={['a1']} rowLabel={undefined} />);
    expect(screen.getAllByRole('button', { name: 'details' })).toHaveLength(4);
    expect(screen.getByRole('group', { name: 'details' })).toBeInTheDocument();
  });

  it('has no axe violations: open and closed, grouped, narrow', async () => {
    const { container, rerender } = render(<Harness rowDetails={details} defaultOpenRows={['a1', 'b1']} />);
    await expectNoAxeViolations(container);
    rerender(<Harness rowDetails={details} groupBy={(r) => r.show} hasRowDetails={(r) => r.note !== ''} />);
    await expectNoAxeViolations(container);
    measured.width = 400;
    rerender(<Harness rowDetails={details} />);
    await expectNoAxeViolations(container);
  });
});
