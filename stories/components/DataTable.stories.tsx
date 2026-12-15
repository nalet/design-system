import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState } from 'react';
import {
  ActionMenu,
  Button,
  DataTable,
  EmptyState,
  Facts,
  DateCell,
  IdentifierCell,
  NumberCell,
  StatusCell,
  Text,
  type State,
  type DataTableColumn,
  type DataTableProps,
  type DataTableSort,
} from '../../src';
import { makeBacklog, code, type BacklogItem } from '../_data/backlog';
import { BACKLOG_COLUMNS, backlogGroup, backlogGroupLabel, backlogReason, backlogStep, hasBacklogDetails, onItsWay } from '../_data/status';

const ALL = makeBacklog();
const SERIES_40 = ALL.filter((b) => b.kind === 'series').slice(0, 40);

const meta: Meta<DataTableProps<BacklogItem>> = {
  title: 'Components/data display/data table',
  component: DataTable,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The interactive table: sorting, selection, grouping, growing, pop-in and a row-focus keyboard model.',
      },
    },
  },
  argTypes: {
    columns: { control: false },
    rows: { control: false },
    rowKey: { control: false },
    sort: { control: false },
    onSortChange: { control: false },
    selected: { control: false },
    onSelectionChange: { control: false },
    isRowSelectable: { control: false },
    rowLabel: { control: false },
    groupBy: { control: false },
    groupHeader: { control: false },
    groupAction: { control: false },
    collapsedGroups: { control: false },
    onCollapsedGroupsChange: { control: false },
    defaultCollapsedGroups: { control: false },
    formatGrowing: { control: false },
    rowDetails: { control: false },
    hasRowDetails: { control: false },
    openRows: { control: false },
    onOpenRowsChange: { control: false },
    defaultOpenRows: { control: false },
    popinBelow: { control: false },
    onRowPress: { control: false },
    rowHighlight: { control: false },
    empty: { control: false },
    growingResetKey: { control: false },
    dense: { control: 'boolean' },
    loading: { control: 'boolean' },
    stickyHeader: { control: 'boolean' },
    growing: { control: 'number' },
    growingStart: { control: 'number' },
  },
};
export default meta;

type Story = StoryObj<DataTableProps<BacklogItem>>;

const withActions = (onPick: (b: BacklogItem) => void): DataTableColumn<BacklogItem>[] => [
  ...BACKLOG_COLUMNS,
  {
    id: 'actions',
    header: <span className="nc-sr-only">actions</span>,
    align: 'right',
    width: 44,
    cell: (b) => (
      <ActionMenu
        label={`actions for ${b.kind === 'movie' ? b.title : code(b)}`}
        items={[
          { id: 'pick', label: 'pick a release', onSelect: () => onPick(b) },
          { id: 'grab', label: 'grab now', onSelect: () => onPick(b), disabled: onItsWay(b) },
        ]}
      />
    ),
  },
];

function useTable(rows: readonly BacklogItem[]) {
  const [sort, setSort] = useState<DataTableSort | null>({ columnId: 'aired', direction: 'descending' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  return { sort, onSortChange: setSort, selected, onSelectionChange: setSelected, rows };
}

export const Playground: Story = {
  args: { dense: false, loading: false, stickyHeader: true },
  render: function Playground(args) {
    const t = useTable(SERIES_40);
    const [pressed, setPressed] = useState('');
    const columns = useMemo(() => withActions((b) => setPressed(`${b.title} ${code(b)}`)), []);
    return (
      <div style={{ display: 'grid', gap: 'var(--s-2)' }}>
        <DataTable<BacklogItem>
          {...args}
          aria-label="missing episodes"
          columns={columns}
          rowKey={(b) => b.id}
          rowLabel={code}
          selectable
          isRowSelectable={(b) => !onItsWay(b)}
          rowHighlight={(b) => (b.state === 'failed' ? 'error' : undefined)}
          {...t}
        />
        <Facts
          aria-label="what the page heard"
          columns={2}
          items={[
            { name: 'selected', value: t.selected.size },
            { name: 'last action', value: pressed || null },
          ]}
        />
      </div>
    );
  },
};

export const Sorting: Story = {
  render: function Sorting() {
    const t = useTable(SERIES_40.slice(0, 12));
    return <DataTable<BacklogItem> aria-label="missing episodes" columns={BACKLOG_COLUMNS} rowKey={(b) => b.id} {...t} />;
  },
};

export const Selection: Story = {
  render: function Selection() {
    const t = useTable(SERIES_40.slice(0, 12));
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        isRowSelectable={(b) => !onItsWay(b)}
        {...t}
      />
    );
  },
};

// four rows, two of them selected: in forced colours only those two show a ticked box.
export const SelectionForcedColours: Story = {
  name: 'selection, forced colours',
  render: function SelectionForcedColours() {
    const rows = SERIES_40.filter((b) => !onItsWay(b)).slice(0, 4);
    const t = useTable(rows);
    const [chosen, setChosen] = useState<Set<string>>(new Set([rows[0].id, rows[2].id]));
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        {...t}
        selected={chosen}
        onSelectionChange={setChosen}
      />
    );
  },
};

export const Grouped: Story = {
  render: function Grouped() {
    const t = useTable(ALL.slice(0, 160));
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        groupBy={backlogGroup}
        groupHeader={(g) => backlogGroupLabel(g.key)}
        groupAction={(g) => (
          <Button size="sm" variant="ghost" onClick={() => t.onSelectionChange(new Set([...t.selected, ...g.rows.map((b) => b.id)]))}>
            select all {g.rows.length}
          </Button>
        )}
        {...t}
      />
    );
  },
};

export const Growing: Story = {
  render: function Growing() {
    const t = useTable(ALL);
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        groupBy={backlogGroup}
        groupHeader={(g) => backlogGroupLabel(g.key)}
        growing={100}
        {...t}
      />
    );
  },
};

export const GrowingBroughtBack: Story = {
  name: 'growing, a list brought back',
  parameters: {
    docs: {
      description: {
        story:
          '`growing={20}` is the step and `growingStart={230}` the count of the first draw: 230 rows at first, then “show more” adds 20. A new `growingResetKey` goes back to one page of 20.',
      },
    },
  },
  render: function GrowingBroughtBack() {
    const t = useTable(ALL);
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        growing={20}
        growingStart={230}
        {...t}
      />
    );
  },
};

export const PopIn: Story = {
  name: 'pop-in (narrow)',
  render: function PopIn() {
    const t = useTable(SERIES_40.slice(0, 10));
    return (
      <div style={{ width: 380 }}>
        <DataTable<BacklogItem>
          aria-label="missing episodes"
          columns={BACKLOG_COLUMNS}
          rowKey={(b) => b.id}
          rowLabel={code}
          selectable
          {...t}
        />
      </div>
    );
  },
};

/**
 * What a row's columns do not hold, under the row: where an item on its way
 * stands, as a fact, and why an item needs attention, as a sentence.
 */
const backlogDetails = (b: BacklogItem) => (
  <div style={{ display: 'grid', gap: 'var(--s-2)' }}>
    {backlogStep(b) ? <Facts items={[{ name: 'step', value: backlogStep(b) }]} /> : null}
    {backlogReason(b) ? (
      <Text as="p" variant="body" style={{ margin: 0 }}>
        {backlogReason(b)}
      </Text>
    ) : null}
  </div>
);

/** the first of these rows that has details: the one a story shows open. */
const firstWithDetails = (rows: readonly BacklogItem[]) => {
  const row = rows.find(hasBacklogDetails);
  return row ? [row.id] : [];
};

export const RowDetails: Story = {
  name: 'a row’s details',
  render: function RowDetails() {
    const t = useTable(SERIES_40.slice(0, 8));
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        rowDetails={backlogDetails}
        hasRowDetails={hasBacklogDetails}
        defaultOpenRows={firstWithDetails(SERIES_40.slice(0, 8))}
        {...t}
      />
    );
  },
};

export const RowDetailsNarrow: Story = {
  name: 'a row’s details (narrow)',
  render: function RowDetailsNarrow() {
    const t = useTable(SERIES_40.slice(0, 8));
    return (
      <div style={{ width: 380 }}>
        <DataTable<BacklogItem>
          aria-label="missing episodes"
          columns={BACKLOG_COLUMNS}
          rowKey={(b) => b.id}
          rowLabel={code}
          selectable
          rowDetails={backlogDetails}
          hasRowDetails={hasBacklogDetails}
          defaultOpenRows={firstWithDetails(SERIES_40.slice(0, 8))}
          {...t}
        />
      </div>
    );
  },
};

/** one line that must not wrap: 260 characters of output. */
const LONG_LINE = Array.from({ length: 26 }, (_, i) => `step-${String(i + 1).padStart(2, '0')} ok`).join(' ');

export const RowDetailsWide: Story = {
  name: 'a row’s details (wide content)',
  parameters: {
    docs: {
      description: {
        story:
          'Content with a width of its own, such as a line of output that must not wrap, scrolls sideways inside the details. The table and the page keep their width.',
      },
    },
  },
  render: function RowDetailsWide() {
    const t = useTable(SERIES_40.slice(0, 4));
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        rowDetails={() => (
          <pre style={{ margin: 0, fontFamily: 'var(--ff-mono)', fontSize: 12 }}>{LONG_LINE}</pre>
        )}
        defaultOpenRows={[SERIES_40[0].id]}
        {...t}
      />
    );
  },
};

// two rows that need attention, two on their way, two missing: a status of two words in most rows.
const TWO_WORD_ROWS = [
  ...ALL.filter((b) => b.state === 'failed').slice(0, 2),
  ...ALL.filter(onItsWay).slice(0, 2),
  ...ALL.filter((b) => b.state === 'wanted').slice(0, 2),
];

// the sample's columns, with three more of high importance: they stay side by side whatever the width.
const TWO_WORD_COLUMNS: DataTableColumn<BacklogItem>[] = [
  BACKLOG_COLUMNS[0],
  { id: 'kind', header: 'kind', cell: (b) => b.kind },
  { id: 'season', header: 'season', cell: (b) => b.season ?? '', align: 'right' },
  ...BACKLOG_COLUMNS.slice(1),
];

export const TwoWordStatus: Story = {
  name: 'a two-word status on a narrow screen',
  parameters: {
    docs: {
      description: {
        story:
          'The table follows its box. In the narrow layout a status and the label of a moved value wrap between words; the table keeps its box down to the least width its side-by-side columns need.',
      },
    },
  },
  render: function TwoWordStatus() {
    const t = useTable(TWO_WORD_ROWS);
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={TWO_WORD_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        {...t}
      />
    );
  },
};

export const PopInEarlier: Story = {
  name: 'pop-in at the table’s own widths',
  render: function PopInEarlier() {
    const t = useTable(SERIES_40.slice(0, 6));
    return (
      <div style={{ width: 640 }}>
        <DataTable<BacklogItem>
          aria-label="missing episodes"
          columns={BACKLOG_COLUMNS}
          rowKey={(b) => b.id}
          rowLabel={code}
          popinBelow={{ low: 800 }}
          {...t}
        />
      </div>
    );
  },
};

export const Empty: Story = {
  render: () => (
    <DataTable<BacklogItem>
      aria-label="missing episodes"
      columns={BACKLOG_COLUMNS}
      rows={[]}
      rowKey={(b) => b.id}
      empty={<EmptyState illustration="done" size="sm" title="nothing missing" description="Every aired episode is in the library." headingLevel={3} />}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <DataTable<BacklogItem> aria-label="missing episodes" columns={BACKLOG_COLUMNS} rows={SERIES_40.slice(0, 6)} rowKey={(b) => b.id} loading />
  ),
};

const THREE_THOUSAND = makeBacklog({ episodes: 2860, series: 120, movies: 140, seed: 11 });

/**
 * Every row rendered at once — no growing — to measure the worst case. The a11y
 * panel is off here: axe over ~80,000 nodes takes seconds and would be measured
 * instead of the table. The same table is checked at 100 rows in "growing".
 */
export const ThreeThousandRows: Story = {
  name: '3,000 rows, grouped, no growing',
  parameters: { a11y: { disable: true } },
  render: function Large() {
    const t = useTable(THREE_THOUSAND);
    return (
      <DataTable<BacklogItem>
        aria-label="missing episodes"
        columns={BACKLOG_COLUMNS}
        rowKey={(b) => b.id}
        rowLabel={code}
        selectable
        groupBy={backlogGroup}
        groupHeader={(g) => backlogGroupLabel(g.key)}
        {...t}
      />
    );
  },
};

interface TextRow {
  id: string;
  name: string;
  group: string;
  note: string;
}

const LONG_TEXT_ROWS: TextRow[] = [
  { id: 't1', name: 'unit-01', group: 'a', note: 'short' },
  { id: 't2', name: 'unit-02', group: 'a', note: 'short' },
  { id: 't3', name: 'unit-03', group: 'b', note: 'short' },
  { id: 't4', name: 'unit-04', group: 'b', note: 'short' },
];

const LONG_TEXT_COLUMNS: DataTableColumn<TextRow>[] = [
  { id: 'name', header: 'unit', cell: (r) => r.name, sortValue: (r) => r.name },
  { id: 'note', header: 'note', cell: (r) => r.note, importance: 'medium' },
];

const LONG_WORD_COLUMNS: DataTableColumn<TextRow>[] = [
  { id: 'name', header: 'unit', cell: (r) => <IdentifierCell title={r.name} />, sortValue: (r) => r.name },
  ...LONG_TEXT_COLUMNS.slice(1),
];

const LABEL_60 = 'scheduled inspection of the brake system in the north depots';
const VALUE_80 = 'an attribute value that is written out in full and has no short form at all here';
const WORD_40 = 'extraordinarilylongidentifierwithoutspac';

export const LongGroupLabel: Story = {
  name: 'a group with a long label',
  parameters: {
    docs: {
      description: {
        story:
          'A group row’s label wraps onto more lines. The count and the action stay on its first line, at the row’s end.',
      },
    },
  },
  render: function LongGroupLabel() {
    return (
      <DataTable<TextRow>
        aria-label="units"
        columns={LONG_TEXT_COLUMNS}
        rows={LONG_TEXT_ROWS}
        rowKey={(r) => r.id}
        groupBy={(r) => r.group}
        groupHeader={(g) => (g.key === 'a' ? LABEL_60 : 'short label')}
        groupAction={(g) => (
          <Button size="sm" variant="ghost">
            select all {g.rows.length}
          </Button>
        )}
      />
    );
  },
};

export const RowDetailsLongValue: Story = {
  name: 'a row’s details with a long value',
  parameters: {
    docs: {
      description: {
        story: 'Text in a row’s details wraps; the page needs no rule of its own.',
      },
    },
  },
  render: function RowDetailsLongValue() {
    // a page that sets `white-space: nowrap` around its table: the details do not inherit it.
    return (
      <div style={{ whiteSpace: 'nowrap' }}>
        <DataTable<TextRow>
          aria-label="units"
          columns={LONG_TEXT_COLUMNS}
          rows={LONG_TEXT_ROWS}
          rowKey={(r) => r.id}
          rowDetails={() => <span>{VALUE_80}</span>}
          defaultOpenRows={['t1']}
        />
      </div>
    );
  },
};

interface Linked {
  id: string;
  name: string;
  owner: string;
}
const LINKED: Linked[] = [
  { id: 'l1', name: 'volume-1', owner: 'team a' },
  { id: 'l2', name: 'volume-2', owner: 'team b' },
  { id: 'l3', name: 'volume-3', owner: 'team a' },
];

export const LinksInCells: Story = {
  name: 'a link in a cell',
  parameters: {
    docs: {
      description: {
        story:
          'A plain link in a cell, in the row’s first cell and in another one, takes the system’s link blue, an underline and its focus ring. A link that carries a class of the system keeps its own look.',
      },
    },
  },
  render: () => (
    <DataTable<Linked>
      aria-label="volumes"
      stickyHeader={false}
      rows={LINKED}
      rowKey={(r) => r.id}
      columns={[
        { id: 'name', header: 'volume', cell: (r) => <a href={`https://example.org/${r.id}`}>{r.name}</a> },
        { id: 'owner', header: 'owner', cell: (r) => r.owner },
        { id: 'page', header: 'page', cell: (r) => <a href={`https://example.org/${r.id}/page`}>open</a> },
      ]}
    />
  ),
};

interface Volume {
  id: string;
  name: string;
  note: string;
  state: State;
  stateText: string;
  owner: string;
  region: string;
  items: number;
  missing: number | null;
  next: string | null;
  check: string;
  size: number;
  created: string;
  changed: string;
}
const VOLUME_NOW = new Date('2026-10-17T12:00:00Z');
const VOLUMES: Volume[] = [
  { id: 'v1', name: 'volume-1', note: 'the first volume of the set', state: 'success', stateText: 'held', owner: 'team a', region: 'zone north', items: 2500, missing: 0, next: '2026-10-21T09:00:00Z', check: 'all found', size: 812, created: '2025-03-02T08:00:00Z', changed: '2026-10-16T08:00:00Z' },
  { id: 'v2', name: 'volume-2', note: 'the second volume of the set', state: 'error', stateText: 'needs attention', owner: 'team b', region: 'zone south', items: 18, missing: 3, next: '2026-10-19T09:00:00Z', check: 'two not found', size: 64, created: '2025-06-11T08:00:00Z', changed: '2026-10-12T08:00:00Z' },
  { id: 'v3', name: 'volume-3', note: 'the third volume of the set', state: 'neutral', stateText: 'missing', owner: 'team a', region: 'zone north', items: 0, missing: null, next: null, check: 'not checked', size: 0, created: '2026-01-20T08:00:00Z', changed: '2026-08-30T08:00:00Z' },
];

function VolumeTable({ wrap }: { wrap: boolean }) {
  const [sort, setSort] = useState<DataTableSort | null>({ columnId: 'missing', direction: 'descending' });
  const columns: DataTableColumn<Volume>[] = [
    { id: 'name', header: 'volume', cell: (r) => <IdentifierCell title={r.name} text={r.note} />, sortValue: (r) => r.name },
    { id: 'state', header: 'state', cell: (r) => <StatusCell state={r.state} text={r.stateText} />, sortValue: (r) => r.stateText },
    { id: 'owner', header: 'owner', cell: (r) => r.owner, sortValue: (r) => r.owner },
    { id: 'region', header: 'region', cell: (r) => r.region, sortValue: (r) => r.region },
    { id: 'items', header: 'items', align: 'right', cell: (r) => <NumberCell value={r.items} />, sortValue: (r) => r.items },
    { id: 'missing', header: 'items missing', align: 'right', wrapHeader: wrap, cell: (r) => <NumberCell value={r.missing} />, sortValue: (r) => r.missing },
    { id: 'next', header: 'next check date', wrapHeader: wrap, cell: (r) => <DateCell value={r.next} now={VOLUME_NOW} />, sortValue: (r) => r.next },
    { id: 'check', header: 'last check result', wrapHeader: wrap, cell: (r) => r.check, sortValue: (r) => r.check },
    { id: 'size', header: 'size (gb)', align: 'right', cell: (r) => <NumberCell value={r.size} />, sortValue: (r) => r.size },
    { id: 'created', header: 'created', cell: (r) => <DateCell value={r.created} now={VOLUME_NOW} />, sortValue: (r) => r.created },
    { id: 'changed', header: 'changed', cell: (r) => <DateCell value={r.changed} now={VOLUME_NOW} />, sortValue: (r) => r.changed },
  ];
  return (
    <DataTable<Volume>
      aria-label="volumes"
      stickyHeader={false}
      rows={VOLUMES}
      rowKey={(r) => r.id}
      columns={columns}
      sort={sort}
      onSortChange={setSort}
    />
  );
}

export const LongHeadersOnOneLine: Story = {
  name: 'eleven columns, long headers on one line',
  parameters: {
    docs: {
      description: {
        story:
          'Without `wrapHeader` a header never wraps: “items missing”, “next check date” and “last check result” each set the width of their column.',
      },
    },
  },
  render: () => <VolumeTable wrap={false} />,
};

export const LongHeadersWrapping: Story = {
  name: 'eleven columns, long headers that wrap',
  parameters: {
    docs: {
      description: {
        story:
          '`wrapHeader: true` on the three columns with a long header: the label takes one line or two, never more, the sort arrow stays on the first line, and no line break element or CSS of the page is needed.',
      },
    },
  },
  render: () => <VolumeTable wrap />,
};

interface Way {
  id: string;
  name: string;
  way: number;
  date: string;
}
const WAYS: Way[] = [
  { id: 'w1', name: 'volume-1', way: 3, date: '2026-10-21' },
  { id: 'w2', name: 'volume-2', way: 0, date: '2026-10-19' },
  { id: 'w3', name: 'volume-3', way: 7, date: '2026-10-23' },
];

function WayTable({ wrap, sortable }: { wrap: boolean; sortable?: boolean }) {
  const [sort, setSort] = useState<DataTableSort | null>(null);
  return (
    <DataTable<Way>
      aria-label="volumes on the way"
      stickyHeader={false}
      rows={WAYS}
      rowKey={(r) => r.id}
      sort={sortable ? sort : undefined}
      onSortChange={sortable ? setSort : undefined}
      columns={[
        { id: 'name', header: 'volume', cell: (r) => r.name, sortValue: (r) => r.name },
        { id: 'way', header: 'on the way', align: 'right', wrapHeader: wrap, cell: (r) => <NumberCell value={r.way} />, sortValue: (r) => r.way },
        { id: 'date', header: 'next air date', align: 'right', wrapHeader: wrap, cell: (r) => r.date, sortValue: (r) => r.date },
      ]}
    />
  );
}

export const ThreeWordHeader: Story = {
  name: 'a header of three words over single digits',
  parameters: {
    docs: {
      description: {
        story:
          'A header of three words over single digits takes two lines at most: “on the” and “way”. A wide column shows it on one line.',
      },
    },
  },
  render: () => <WayTable wrap />,
};

export const ThreeWordHeaderSortable: Story = {
  name: 'a header of three words, sortable',
  parameters: {
    docs: { description: { story: 'The same with sorting: the sort arrow stays on the first line and the button’s name is the whole label.' } },
  },
  render: () => <WayTable wrap sortable />,
};

export const LongFirstWord: Story = {
  name: 'a long word in the first column',
  parameters: {
    docs: {
      description: {
        story:
          'In a box this narrow the table is in its narrow layout: a word longer than the first cell’s room breaks, and the table keeps its box. An everyday word, such as “configuration”, stays whole.',
      },
    },
  },
  render: () => {
    const rows = [
      ...LONG_TEXT_ROWS.map((r, i) => (i === 0 ? { ...r, name: WORD_40 } : r)),
      { id: 't5', name: 'configuration', group: 'b', note: 'short' },
    ];
    return (
      <div style={{ width: 360, maxWidth: '100%' }}>
        <DataTable<TextRow>
          aria-label="units"
          columns={LONG_WORD_COLUMNS}
          rows={rows}
          rowKey={(r) => r.id}
          rowLabel={(r) => r.id}
          selectable
        />
      </div>
    );
  },
};

