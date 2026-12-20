import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { DataTable, type DataTableColumn } from './DataTable';

interface Item {
  id: string;
  name: string;
}
const ITEMS: Item[] = Array.from({ length: 300 }, (_, i) => ({ id: `i${i}`, name: `item ${i + 1}` }));
const COLUMNS: DataTableColumn<Item>[] = [{ id: 'name', header: 'name', cell: (r) => r.name }];

type Props = Partial<React.ComponentProps<typeof DataTable<Item>>>;
function Table(props: Props) {
  return <DataTable<Item> aria-label="items" columns={COLUMNS} rows={ITEMS} rowKey={(r) => r.id} {...props} />;
}

const shown = () => screen.getAllByRole('row').length - 1;
const more = () => screen.queryByRole('button', { name: /show \d+ more/ });

describe('data table: growingStart, the first count apart from the step', () => {
  it('shows that many rows at the first draw, and "show more" adds the step', async () => {
    const user = userEvent.setup();
    render(<Table growing={20} growingStart={230} />);
    expect(shown()).toBe(230);
    expect(screen.getByText('230 of 300')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'show 20 more' }));
    expect(shown()).toBe(250);
    expect(screen.getByText('250 of 300')).toBeInTheDocument();
  });

  it('starts over at one page when the reset key changes, and does not use the start again', async () => {
    const { rerender } = render(<Table growing={20} growingStart={230} growingResetKey="a" />);
    expect(shown()).toBe(230);
    rerender(<Table growing={20} growingStart={230} growingResetKey="b" />);
    expect(shown()).toBe(20);
    rerender(<Table growing={20} growingStart={230} growingResetKey="a" />);
    expect(shown()).toBe(20);
  });

  it('starts over at one page when growing changes, and does not use the start again', () => {
    const { rerender } = render(<Table growing={20} growingStart={230} />);
    expect(shown()).toBe(230);
    rerender(<Table growing={25} growingStart={230} />);
    expect(shown()).toBe(25);
    // taken away and given again: one page, not the start
    rerender(<Table growingStart={230} />);
    expect(shown()).toBe(300);
    rerender(<Table growing={20} growingStart={230} />);
    expect(shown()).toBe(20);
  });

  it('does nothing when growingStart changes after the first draw', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Table growing={20} growingStart={230} />);
    rerender(<Table growing={20} growingStart={100} />);
    expect(shown()).toBe(230);
    rerender(<Table growing={20} growingStart={280} />);
    expect(shown()).toBe(230);
    await user.click(screen.getByRole('button', { name: 'show 20 more' }));
    rerender(<Table growing={20} growingStart={50} />);
    expect(shown()).toBe(250);
  });

  it('does not use a start given after a first draw without one', () => {
    const { rerender } = render(<Table growing={20} />);
    expect(shown()).toBe(20);
    rerender(<Table growing={20} growingStart={230} />);
    expect(shown()).toBe(20);
  });

  it.each([
    ['missing', undefined],
    ['not finite', Number.POSITIVE_INFINITY],
    ['not a number', Number.NaN],
    ['zero', 0],
    ['below zero', -5],
    ['below the step', 10],
    ['equal to the step', 20],
  ])('shows one step when the start is %s', (_name, start) => {
    render(<Table growing={20} growingStart={start} />);
    expect(shown()).toBe(20);
    expect(screen.getByText('20 of 300')).toBeInTheDocument();
  });

  it('shows every row and no "show more" when the start is above the number of rows', () => {
    render(<Table growing={20} growingStart={1000} />);
    expect(shown()).toBe(300);
    expect(screen.getByText('300 of 300')).toBeInTheDocument();
    expect(more()).toBeNull();
  });

  it('shows the rest, with the step on the button, when the start leaves less than a step', () => {
    render(<Table growing={20} growingStart={290} />);
    expect(shown()).toBe(290);
    expect(screen.getByRole('button', { name: 'show 10 more' })).toBeInTheDocument();
  });

  it('does nothing without growing', () => {
    const { rerender } = render(<Table growingStart={230} />);
    expect(shown()).toBe(300);
    expect(screen.queryByText(/ of 300/)).toBeNull();
    rerender(<Table growing={0} growingStart={230} />);
    expect(shown()).toBe(300);
  });

  describe.each([
    ['plain', (node: React.ReactElement) => node],
    ['strict mode', (node: React.ReactElement) => <React.StrictMode>{node}</React.StrictMode>],
  ])('the start count (%s)', (_mode, wrap) => {
    it('stays on a rerender with the same props, and one page follows a key change', () => {
      const { rerender } = render(wrap(<Table growing={20} growingStart={230} growingResetKey="a" />));
      expect(shown()).toBe(230);
      rerender(wrap(<Table growing={20} growingStart={230} growingResetKey="a" />));
      expect(shown()).toBe(230);
      rerender(wrap(<Table growing={20} growingStart={230} growingResetKey="b" />));
      expect(shown()).toBe(20);
    });
  });

  it('holds in strict mode', () => {
    render(
      <React.StrictMode>
        <Table growing={20} growingStart={230} />
      </React.StrictMode>,
    );
    expect(shown()).toBe(230);
  });
});
