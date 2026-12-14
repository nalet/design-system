// the sample backlog's status vocabulary — written once, as the status
// vocabulary pattern asks — and the columns every backlog story shares.
import { DateCell, IdentifierCell, StatusCell, defineStates, type DataTableColumn } from '../../src';
import { STORY_NOW, code, type BacklogItem, type BacklogState } from './backlog';

export const BACKLOG_STATES = defineStates<BacklogState>({
  wanted: { state: 'neutral', text: 'missing' },
  queued: { state: 'information', text: 'on its way' },
  grabbed: { state: 'information', text: 'on its way' },
  downloaded: { state: 'information', text: 'on its way' },
  waiting: { state: 'information', text: 'on its way' },
  failed: { state: 'error', text: 'needs attention' },
});

/** the last search of an item that is still missing: one value from a short list. */
export const BACKLOG_SEARCH: Record<NonNullable<BacklogItem['search']>, string> = {
  none: 'not searched',
  found: 'found',
  nothing: 'nothing found',
  error: 'failed',
};

const HOUR = 3_600_000;

/** when a missing item is searched again: a date, in a column of its own. */
export function nextSearch(b: BacklogItem): Date | null {
  if (b.state !== 'wanted') return null;
  const hours = b.search === 'nothing' ? 6 : b.search === 'error' ? 2 : null;
  return hours == null ? null : new Date(STORY_NOW.getTime() + hours * HOUR);
}

const STEP: Record<BacklogState, string> = {
  wanted: '',
  queued: 'queued',
  grabbed: 'grabbed',
  downloaded: 'downloaded',
  waiting: 'waiting for the catalog',
  failed: '',
};

/** where an item that is on its way stands: a fact for the row's details. */
export const backlogStep = (b: BacklogItem): string => STEP[b.state];

/** why an item needs attention: a sentence for the row's details. '' where there is none. */
export function backlogReason(b: BacklogItem): string {
  if (b.state !== 'failed' || !b.reason) return '';
  return `${b.reason.charAt(0).toUpperCase()}${b.reason.slice(1)}.`;
}

/** whether a row has more to say than its columns hold. */
export const hasBacklogDetails = (b: BacklogItem) => backlogStep(b) !== '' || backlogReason(b) !== '';

const DAY_AND_TIME: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };

export const onItsWay = (b: BacklogItem) => BACKLOG_STATES[b.state].state === 'information';

export const BACKLOG_COLUMNS: DataTableColumn<BacklogItem>[] = [
  {
    id: 'item',
    header: 'episode',
    cell: (b) => <IdentifierCell title={b.kind === 'movie' ? b.title : code(b)} />,
    sortValue: (b) => (b.kind === 'movie' ? b.title : `${b.title} ${code(b)}`),
  },
  {
    id: 'aired',
    header: 'aired',
    cell: (b) => <DateCell value={b.aired} now={STORY_NOW} />,
    sortValue: (b) => b.aired,
    firstSortDirection: 'descending',
    importance: 'low',
  },
  {
    id: 'state',
    header: 'state',
    // one value from the vocabulary: no count, no reason, no second status.
    cell: (b) => <StatusCell {...BACKLOG_STATES[b.state]} />,
    sortValue: (b) => b.state,
  },
  {
    id: 'search',
    header: 'last search',
    cell: (b) => (b.state === 'wanted' && b.search ? BACKLOG_SEARCH[b.search] : ''),
    sortValue: (b) => (b.state === 'wanted' && b.search ? BACKLOG_SEARCH[b.search] : ''),
    importance: 'medium',
  },
  {
    id: 'next',
    header: 'next search',
    cell: (b) => {
      const next = nextSearch(b);
      return next ? <DateCell value={next} now={STORY_NOW} relative={false} format={DAY_AND_TIME} /> : '';
    },
    sortValue: (b) => nextSearch(b)?.toISOString() ?? '',
    importance: 'low',
  },
];

/** Series and season, or "movies": the sample backlog's groups. */
export const backlogGroup = (b: BacklogItem) =>
  b.kind === 'movie' ? 'movies' : `${b.title}\u0000S${String(b.season).padStart(2, '0')}`;

/** the group's name. how many rows it holds is the table's to write, after the name. */
export const backlogGroupLabel = (key: string) => {
  if (key === 'movies') return 'movies';
  const [title, season] = key.split('\u0000');
  return `${title} ${season}`;
};
