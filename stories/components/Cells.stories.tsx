import type { Meta, StoryObj } from '@storybook/react-vite';
import { DataTable, type DataTableColumn, DateCell, IdentifierCell, Language, NumberCell, StatusCell, type DateCellProps } from '../../src';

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

interface Year {
  id: string;
  year: string;
  total: number | null;
  missing: number | null;
}
const YEARS: Year[] = [
  { id: 'a', year: '2024', total: 2500, missing: 0 },
  { id: 'b', year: '2025', total: 18, missing: 3 },
  { id: 'c', year: '2026', total: 111, missing: null },
];
const YEAR_COLUMNS: DataTableColumn<Year>[] = [
  { id: 'name', header: 'volume', cell: (r) => <IdentifierCell title={`volume-${r.id}`} /> },
  { id: 'year', header: 'year', cell: (r) => r.year },
  { id: 'total', header: 'items', align: 'right', cell: (r) => <NumberCell value={r.total} /> },
  { id: 'missing', header: 'missing', align: 'right', cell: (r) => <NumberCell value={r.missing} /> },
];

/** A number takes the text style of its cell: a plain year and the counts beside it are one family, one size and one colour. Only the dash is dim. */
export const NumbersBesideText: Story = {
  name: 'numbers beside text',
  parameters: { layout: 'padded' },
  render: () => (
    <DataTable<Year> aria-label="years" stickyHeader={false} rows={YEARS} rowKey={(r) => r.id} columns={YEAR_COLUMNS} />
  ),
};

/** The same in the dense table. */
export const NumbersBesideTextDense: Story = {
  name: 'numbers beside text, dense',
  parameters: { layout: 'padded' },
  render: () => (
    <DataTable<Year> aria-label="years" dense stickyHeader={false} rows={YEARS} rowKey={(r) => r.id} columns={YEAR_COLUMNS} />
  ),
};

/** In a table 480px wide or less, a year and the counts move under the row header together: a plain value and a number stand in one style. */
export const NumbersBesideTextMoved: Story = {
  name: 'numbers beside text, moved under the row header',
  parameters: { layout: 'padded' },
  render: () => (
    <DataTable<Year>
      aria-label="years"
      stickyHeader={false}
      rows={YEARS}
      rowKey={(r) => r.id}
      columns={YEAR_COLUMNS.map((c, i) => (i === 0 ? c : { ...c, importance: 'low' as const }))}
    />
  ),
};

/** Figures of one width: 111 and 000 take the same room in the cell's font. */
export const NumbersEqualWidth: Story = {
  name: 'numbers of equal width',
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--s-2)', width: 120 }}>
      <NumberCell value={111} />
      <NumberCell value={0} />
      <NumberCell value={1000} />
      <NumberCell value={999} />
    </div>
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
