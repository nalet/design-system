import type { Meta, StoryObj } from '@storybook/react-vite';
import { DataTable, DateCell, IdentifierCell, Language, NumberCell, StatusCell, type DateCellProps } from '../../src';

const NOW = new Date('2026-10-17T12:00:00Z');

const meta: Meta<DateCellProps> = {
  title: 'Components/data display/table cells',
  component: DateCell,
  args: { value: '2026-10-12T20:00:00Z', now: NOW, relative: true },
  argTypes: {
    value: { control: 'text' },
    now: { control: false },
    format: { control: false },
    relative: { control: 'boolean' },
    locale: { control: 'text' },
  },
  parameters: {
    docs: { description: { component: 'Semantic cells for tables: status with a reason, dates both ways, identifiers.' } },
  },
};
export default meta;

type Story = StoryObj<DateCellProps>;

export const Playground: Story = {};

export const Dates: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-2)' }}>
      <DateCell value="2026-10-17T08:00:00Z" now={NOW} />
      <DateCell value="2026-10-16T08:00:00Z" now={NOW} />
      <DateCell value="2026-10-12T08:00:00Z" now={NOW} />
      <DateCell value="2026-08-30T08:00:00Z" now={NOW} />
      <DateCell value="2025-03-02T08:00:00Z" now={NOW} />
      <DateCell value="2026-10-21T08:00:00Z" now={NOW} />
      <DateCell value={null} />
    </div>
  ),
};

/** The same dates inside German: the cell writes in the language it is in. */
export const DatesInGerman: Story = {
  name: 'dates in german',
  render: () => (
    <Language lang="de">
      <div style={{ display: 'grid', gap: 'var(--s-2)' }}>
        <DateCell value="2026-10-17T08:00:00Z" now={NOW} />
        <DateCell value="2026-10-16T08:00:00Z" now={NOW} />
        <DateCell value="2026-10-12T08:00:00Z" now={NOW} />
        <DateCell value="2026-08-30T08:00:00Z" now={NOW} />
        <DateCell value="2025-03-02T08:00:00Z" now={NOW} />
        <DateCell value="2026-10-21T08:00:00Z" now={NOW} />
        <DateCell value={null} />
      </div>
    </Language>
  ),
};

/** A count, a zero that was counted, a large number and a value that is not known. */
export const Numbers: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-2)', width: 120 }}>
      <NumberCell value={12} />
      <NumberCell value={0} />
      <NumberCell value={2500} />
      <NumberCell value={1234567} />
      <NumberCell value={null} />
    </div>
  ),
};

/** The same numbers inside German: the separators and “kein wert” are the language's own. */
export const NumbersInGerman: Story = {
  name: 'numbers in german',
  render: () => (
    <Language lang="de">
      <div style={{ display: 'grid', gap: 'var(--s-2)', width: 120 }}>
        <NumberCell value={12} />
        <NumberCell value={0} />
        <NumberCell value={2500} />
        <NumberCell value={1234567} />
        <NumberCell value={null} />
      </div>
    </Language>
  ),
};

interface Count {
  id: string;
  name: string;
  total: number | null;
  missing: number | null;
}
const COUNTS: Count[] = [
  { id: 'a', name: 'volume-1', total: 2500, missing: 0 },
  { id: 'b', name: 'volume-2', total: 18, missing: 3 },
  { id: 'c', name: 'volume-3', total: 0, missing: 0 },
  { id: 'd', name: 'volume-4', total: null, missing: null },
];

/** A number column sets `align: 'right'`, so the header sits over the figures; the unit, if any, goes in the header. */
export const NumbersInATable: Story = {
  name: 'numbers in a table',
  parameters: { layout: 'padded' },
  render: () => (
    <DataTable<Count>
      aria-label="counts"
      stickyHeader={false}
      rows={COUNTS}
      rowKey={(r) => r.id}
      columns={[
        { id: 'name', header: 'volume', cell: (r) => <IdentifierCell title={r.name} /> },
        { id: 'total', header: 'items', align: 'right', cell: (r) => <NumberCell value={r.total} /> },
        { id: 'missing', header: 'missing', align: 'right', cell: (r) => <NumberCell value={r.missing} /> },
      ]}
    />
  ),
};

/** In a table 480px wide or less, the columns of lower importance move under the row's first cell as a label and a value; a number stands right after its label. */
export const NumbersMovedUnderTheRowHeader: Story = {
  name: 'numbers moved under the row header',
  parameters: { layout: 'padded' },
  render: () => (
    <DataTable<Count>
      aria-label="counts"
      stickyHeader={false}
      rows={COUNTS}
      rowKey={(r) => r.id}
      columns={[
        { id: 'name', header: 'volume', cell: (r) => <IdentifierCell title={r.name} /> },
        { id: 'total', header: 'items', align: 'right', importance: 'low', cell: (r) => <NumberCell value={r.total} /> },
        { id: 'missing', header: 'missing', align: 'right', importance: 'low', cell: (r) => <NumberCell value={r.missing} /> },
      ]}
    />
  ),
};

export const Statuses: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-3)', width: 320 }}>
      <StatusCell state="neutral" text="missing" />
      <StatusCell state="information" text="on its way" />
      <StatusCell state="error" text="needs attention" />
      <StatusCell state="success" text="held" />
      <StatusCell state="error" text="needs attention" appearance="text" />
      <StatusCell state="success" text="held" appearance="text" />
    </div>
  ),
};

export const Identifiers: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
      <IdentifierCell title="S04E07" text="The Long Way Round" />
      <IdentifierCell title="S04E08" />
      <IdentifierCell title="vol-2" text="Media library" />
    </div>
  ),
};
