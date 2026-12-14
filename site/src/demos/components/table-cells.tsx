// the three table cells in the data table they are made for. the columns hold
// render functions, so the table is written here, in react, and rendered as
// static html.
import { DataTable, DateCell, IdentifierCell, StatusCell, type DataTableColumn, type State } from '@nalet/design-system';
import { STORY_NOW } from '@stories/_data/backlog';

interface Episode {
  id: string;
  code: string;
  name: string | null;
  aired: string | null;
  state: State;
  text: string;
  /** when it is searched again: a date, in a column of its own. */
  next: string | null;
}

const ROWS: Episode[] = [
  { id: 'a', code: 'S04E07', name: 'The Long Way Round', aired: '2026-10-12T20:00:00Z', state: 'neutral', text: 'missing', next: '2026-10-17T18:00:00Z' },
  { id: 'b', code: 'S04E08', name: 'Low Tide', aired: '2026-10-16T20:00:00Z', state: 'error', text: 'needs attention', next: null },
  { id: 'c', code: 'S04E09', name: null, aired: null, state: 'information', text: 'on its way', next: null },
];

const COLUMNS: DataTableColumn<Episode>[] = [
  { id: 'item', header: 'episode', cell: (r) => <IdentifierCell title={r.code} text={r.name} /> },
  { id: 'aired', header: 'aired', cell: (r) => <DateCell value={r.aired} now={STORY_NOW} /> },
  { id: 'state', header: 'state', cell: (r) => <StatusCell state={r.state} text={r.text} /> },
  { id: 'next', header: 'next search', cell: (r) => <DateCell value={r.next} now={STORY_NOW} relative={false} /> },
];

/** an identifier, a date and a status cell in each row of a data table. */
export function CellsInATable() {
  return <DataTable<Episode> aria-label="missing episodes" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.id} stickyHeader={false} />;
}
