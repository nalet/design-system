import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { DataTable, type DataTableColumn, type DataTableSort } from './DataTable';
import css from './DataTable.css?raw';

// jsdom cannot measure a width, so the rule is held as text. a real browser measured
// the widths (see the pull request).
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\}|\\*/)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return match ? match[1] : null;
};

interface Row {
  id: string;
  name: string;
  missing: number;
}
const ROWS: Row[] = [
  { id: 'a', name: 'one', missing: 3 },
  { id: 'b', name: 'two', missing: 0 },
];

function columns(wrap: boolean | undefined): DataTableColumn<Row>[] {
  return [
    { id: 'name', header: 'volume', cell: (r) => r.name, sortValue: (r) => r.name },
    { id: 'missing', header: 'items missing', wrapHeader: wrap, cell: (r) => r.missing, sortValue: (r) => r.missing },
  ];
}

function Harness({ wrap }: { wrap?: boolean }) {
  const [sort, setSort] = React.useState<DataTableSort | null>(null);
  return (
    <DataTable<Row>
      aria-label="volumes"
      columns={columns(wrap)}
      rows={ROWS}
      rowKey={(r) => r.id}
      sort={sort}
      onSortChange={setSort}
    />
  );
}

describe('data table: a header that may wrap', () => {
  it('sets the class on the header of the column that asks, and on no other', () => {
    render(<Harness wrap />);
    expect(screen.getByRole('columnheader', { name: 'items missing' })).toHaveClass('nc-dt__th', 'nc-dt__th--wrap');
    expect(screen.getByRole('columnheader', { name: 'volume' })).not.toHaveClass('nc-dt__th--wrap');
  });

  it('changes nothing without the option', () => {
    for (const wrap of [undefined, false]) {
      const { container, unmount } = render(<Harness wrap={wrap} />);
      expect(container.querySelector('.nc-dt__th--wrap')).toBeNull();
      for (const th of container.querySelectorAll('thead th')) expect(th.className).toBe('nc-dt__th');
      unmount();
    }
  });

  it('keeps the whole label as the header’s name, and the sort button works as before', () => {
    render(<Harness wrap />);
    const button = screen.getByRole('button', { name: 'items missing' });
    expect(button.querySelector('span')?.textContent).toBe('items missing');
    fireEvent.click(button);
    expect(screen.getByRole('columnheader', { name: 'items missing' })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('draws the sort arrow as before, once, after the label', () => {
    const { container } = render(<Harness wrap />);
    const button = screen.getByRole('button', { name: 'items missing' });
    expect(button.querySelectorAll('svg.nc-dt__sortglyph')).toHaveLength(1);
    expect(button.lastElementChild).toBe(button.querySelector('svg'));
    expect(container.querySelectorAll('.nc-dt__sort')).toHaveLength(2);
  });
});

describe('data table stylesheet: a header that may wrap', () => {
  it('lets the label wrap between words and never inside one', () => {
    const body = rule('.nc-dt__th--wrap');
    expect(body).not.toBeNull();
    expect(body).toMatch(/white-space:\s*normal/);
    expect(body).toMatch(/overflow-wrap:\s*normal/);
    expect(body).toMatch(/word-break:\s*normal/);
    expect(body).not.toMatch(/anywhere|break-all|break-word/);
  });

  it('keeps the sort arrow on the first line', () => {
    expect(rule('.nc-dt__th--wrap .nc-dt__sort')).toMatch(/align-items:\s*flex-start/);
    expect(rule('.nc-dt__th--wrap .nc-dt__sort')).toMatch(/white-space:\s*normal/);
    expect(rule('.nc-dt__th--wrap .nc-dt__sortglyph')).toMatch(/margin-top/);
  });

  it('puts every header of a row with a wrapping one on its bottom edge, and no other row', () => {
    const body = rule('.nc-dt__head tr:has(> .nc-dt__th--wrap) > .nc-dt__th');
    expect(body).toMatch(/vertical-align:\s*bottom/);
    expect(rule('.nc-dt__th')).toMatch(/white-space:\s*nowrap/);
    expect(rule('.nc-dt__th')).toMatch(/vertical-align:\s*middle/);
  });

  it('is an opt-in: the header’s own rule still has no wrapping', () => {
    expect(rule('.nc-dt__th')).not.toMatch(/white-space:\s*normal/);
  });
});
