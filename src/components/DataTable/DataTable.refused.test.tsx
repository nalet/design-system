import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { DataTable, type DataTableColumn } from './DataTable';
import { expectNoAxeViolations } from '../../test/axe';

interface Item {
  id: string;
  code: string;
  state: 'open' | 'locked';
}

const ITEMS: Item[] = [
  { id: 'a', code: 'item a', state: 'open' },
  { id: 'b', code: 'item b', state: 'locked' },
  { id: 'c', code: 'item c', state: 'open' },
];

const COLUMNS: DataTableColumn<Item>[] = [{ id: 'code', header: 'item', cell: (r) => r.code }];

function Harness(props: Partial<React.ComponentProps<typeof DataTable<Item>>>) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  return (
    <DataTable<Item>
      aria-label="items"
      columns={COLUMNS}
      rows={ITEMS}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.code}
      selectable
      selected={selected}
      onSelectionChange={setSelected}
      isRowSelectable={(r) => r.state === 'open'}
      {...props}
    />
  );
}

const live = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-nc-announce]')!;
const locked = () => screen.getByRole('row', { name: /item b/ });

describe('DataTable: space on a row that cannot be selected', () => {
  it('says so, selects nothing and keeps the focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<Harness onSelectionChange={onChange} />);
    locked().focus();
    await user.keyboard(' ');
    expect(live(container)).toHaveTextContent('item b, cannot be selected');
    expect(live(container).textContent).toBe('item b, cannot be selected');
    expect(onChange).not.toHaveBeenCalled();
    expect(locked()).toHaveFocus();
  });

  it('says it again for a second press, as a new node', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    locked().focus();
    await user.keyboard(' ');
    const first = live(container).firstElementChild;
    await user.keyboard(' ');
    const second = live(container).firstElementChild;
    expect(live(container).childElementCount).toBe(1);
    expect(live(container).textContent).toBe('item b, cannot be selected');
    expect(second).not.toBe(first);
  });

  it('answers shift+space too', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<Harness onSelectionChange={onChange} />);
    locked().focus();
    await user.keyboard('{Shift>} {/Shift}');
    expect(live(container)).toHaveTextContent('item b, cannot be selected');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('says nothing for a selectable row, which is toggled as before', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<Harness onSelectionChange={onChange} />);
    screen.getByRole('row', { name: /item a/ }).focus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(live(container).textContent).toBe('');
  });

  it('uses the text the application gives', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness rowNotSelectableLabel={(r) => `${r.code} is locked`} />);
    locked().focus();
    await user.keyboard(' ');
    expect(live(container).textContent).toBe('item b is locked');
  });

  it('says the words alone for a table without row names', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness rowLabel={undefined} />);
    locked().focus();
    await user.keyboard(' ');
    expect(live(container).textContent).toBe('cannot be selected');
  });

  it('a row that cannot be selected has no aria-disabled and no aria-selected; it stays focusable and tab-managed', () => {
    render(<Harness />);
    expect(locked()).not.toHaveAttribute('aria-disabled');
    expect(locked()).not.toHaveAttribute('aria-selected');
    expect(screen.getByRole('row', { name: /item a/ })).toHaveAttribute('aria-selected', 'false');
    expect(locked().tabIndex).toBe(-1);
    locked().focus();
    expect(locked()).toHaveFocus();
  });

  it('keeps Enter working on a row that cannot be selected', async () => {
    const user = userEvent.setup();
    const onRowPress = vi.fn();
    render(<Harness onRowPress={onRowPress} />);
    locked().focus();
    await user.keyboard('{Enter}');
    expect(onRowPress).toHaveBeenCalledWith(ITEMS[1]);
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    locked().focus();
    await user.keyboard(' ');
    await expectNoAxeViolations(container);
  });
});
