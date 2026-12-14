import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Activity, BookOpen, Download, Inbox, ScrollText } from 'lucide-react';
import {
  Icon,
  Portal,
  Tile,
  TileGroup,
  TopBar,
  UserMenu,
  type TopBarProps,
  type TopBarResultGroup,
} from '../../src';

const meta: Meta<TopBarProps> = {
  title: 'Components/navigation/top bar',
  component: TopBar,
  args: {
    product: 'platform',
    app: 'downloads',
    searchPlacement: 'end',
    narrowBelow: 600,
    unread: 2,
  },
  argTypes: {
    searchPlacement: { control: 'inline-radio', options: ['end', 'start'] },
    narrowBelow: { control: 'number' },
    unread: { control: 'number' },
    app: { control: 'text' },
    // the stories hold the search's word and the app's answers themselves.
    search: { control: false },
    userMenu: { control: false },
    onNotifications: { control: false },
    onHomeClick: { control: false },
  },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          "The bar across the top of every screen: the product's name, the open app's name, the one search, the notifications bell and the user menu.",
      },
    },
  },
};
export default meta;

type Story = StoryObj<TopBarProps>;

// what the stories' search finds: the apps first, then the things inside them.
const APPS = [
  { id: 'catalog', label: 'catalog', icon: BookOpen },
  { id: 'downloads', label: 'downloads', icon: Download },
  { id: 'requests', label: 'requests', icon: Inbox },
  { id: 'metrics', label: 'metrics', icon: Activity },
  { id: 'logs', label: 'logs', icon: ScrollText },
];
const DOWNLOADS = [
  { id: 'the-quiet-harbour', label: 'The Quiet Harbour', detail: 'queued' },
  { id: 'down-east', label: 'Down East', detail: 'done' },
  { id: 'the-long-way-down', label: 'The Long Way Down', detail: 'failed' },
];

// and what the search of a product for watching films finds.
const FILMS = [
  { id: 'the-quiet-harbour', label: 'The Quiet Harbour', detail: '2019' },
  { id: 'down-east', label: 'Down East', detail: '2021' },
  { id: 'the-long-way-down', label: 'The Long Way Down', detail: '2016' },
];
const SERIES = [
  { id: 'harbour-lights', label: 'Harbour Lights', detail: '3 seasons' },
  { id: 'downstream', label: 'Downstream', detail: '1 season' },
];

type Find = (query: string, open: (what: string) => void) => TopBarResultGroup[];

const matching = <T extends { label: string }>(list: T[], q: string) => list.filter((x) => x.label.toLowerCase().includes(q));

const findInThePlatform: Find = (query, open) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return [
    {
      title: 'apps',
      results: matching(APPS, q).map((a) => ({
        id: a.id,
        label: a.label,
        icon: <Icon icon={a.icon} />,
        onSelect: () => open(`the ${a.label} app`),
      })),
    },
    {
      title: 'in downloads',
      results: matching(DOWNLOADS, q).map((d) => ({ ...d, onSelect: () => open(d.label) })),
    },
  ].filter((group) => group.results.length > 0);
};

const findFilms: Find = (query, open) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return [
    { title: 'films', results: matching(FILMS, q).map((f) => ({ ...f, onSelect: () => open(f.label) })) },
    { title: 'series', results: matching(SERIES, q).map((x) => ({ ...x, onSelect: () => open(x.label) })) },
  ].filter((group) => group.results.length > 0);
};

const frame: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  boxSizing: 'border-box',
  background: 'var(--bg)',
};
const page: CSSProperties = {
  flex: 1,
  padding: 'var(--s-5)',
  color: 'var(--fg-muted)',
  fontFamily: 'var(--ff-mono)',
  fontSize: '0.75rem',
};

/** a screen: the bar, and under it a page that says what the bar last reported. */
function Screen({
  bar,
  width,
  height = '18rem',
  screen,
  children,
}: {
  bar: (report: (what: string) => void) => ReactNode;
  /** the screen's width; without it, the room it is given. */
  width?: string;
  height?: string;
  screen?: 'touch' | 'tv';
  children?: (last: string) => ReactNode;
}) {
  const [last, setLast] = useState('nothing yet');
  return (
    <div data-nc-screen={screen} style={{ ...frame, maxWidth: width, minHeight: height }}>
      {bar(setLast)}
      {children ? (
        children(last)
      ) : (
        <div style={page} role="status">
          last: {last}
        </div>
      )}
    </div>
  );
}

/**
 * the stories' bar: its search holds its own word, and the app's answers come
 * from `find`. each story names its search after what it finds there; a real
 * product has one search, with one name on every screen.
 */
function Bar({
  report,
  label = 'search apps and downloads',
  find = findInThePlatform,
  query: givenQuery,
  onQuery,
  ...props
}: Partial<TopBarProps> & {
  report: (what: string) => void;
  /** what the search finds: its name, and its placeholder. */
  label?: string;
  /** the app's search. false: the page answers, as the home page does, and the bar shows no list. */
  find?: Find | false;
  query?: string;
  onQuery?: (query: string) => void;
}) {
  const [ownQuery, setOwnQuery] = useState('');
  const query = givenQuery ?? ownQuery;
  const setQuery = onQuery ?? setOwnQuery;
  return (
    <TopBar
      product="platform"
      homeHref="#"
      search={{
        value: query,
        onChange: setQuery,
        label,
        results: find
          ? find(query, (what) => {
              setQuery('');
              report(`opened ${what}`);
            })
          : undefined,
      }}
      unread={2}
      onNotifications={() => report('the bell was pressed')}
      userMenu={
        <UserMenu
          name="Ada Urban"
          email="ada.urban@example.org"
          items={[
            { id: 'account', label: 'account', onSelect: () => report('account was chosen') },
            { id: 'settings', label: 'settings', onSelect: () => report('settings was chosen') },
            { id: 'help', label: 'help', onSelect: () => report('help was chosen') },
          ]}
          onSignOut={() => report('sign out was chosen')}
        />
      }
      {...props}
    />
  );
}

export const Playground: Story = {
  render: (args) => <Screen bar={(report) => <Bar report={report} {...args} />} />,
};

export const OnTheHomePage: Story = {
  name: 'on the home page',
  render: function OnTheHomePage() {
    const [query, setQuery] = useState('');
    return (
      <Screen height="22rem" bar={(report) => <Bar report={report} label="search apps" find={false} query={query} onQuery={setQuery} />}>
        {() => (
          <div style={{ padding: 'var(--s-5)' }}>
            <Portal title="home" searchable={false} query={query}>
              <TileGroup legend="apps" minTileWidth="12rem">
                <Tile icon={BookOpen} title="catalog" description="Films and series" href="#" />
                <Tile icon={Download} title="downloads" description="3 in the queue" href="#" />
                <Tile icon={Inbox} title="requests" description="What people asked for" href="#" />
              </TileGroup>
              <TileGroup legend="operations" minTileWidth="12rem">
                <Tile icon={Activity} title="metrics" description="Load and storage" href="#" />
                <Tile icon={ScrollText} title="logs" description="Live tail across workers" href="#" />
              </TileGroup>
            </Portal>
          </div>
        )}
      </Screen>
    );
  },
};

export const SearchAtTheStart: Story = {
  name: 'search at the start',
  render: () => (
    <Screen bar={(report) => <Bar report={report} searchPlacement="start" label="search films and series" find={findFilms} />}>
      {(last) => (
        <div style={{ display: 'flex', flex: 1 }}>
          {/* where the product's rail of views stands: as wide as the mark above it. */}
          <div aria-hidden="true" style={{ flex: 'none', width: '5rem', borderRight: '1px solid var(--border)', background: 'var(--bg-2)' }} />
          <div style={page} role="status">
            last: {last}
          </div>
        </div>
      )}
    </Screen>
  ),
};

export const Narrow: Story = {
  name: 'a narrow bar',
  render: () => <Screen width="390px" bar={(report) => <Bar report={report} app="downloads" />} />,
};

export const OnATouchScreen: Story = {
  name: 'on a touch screen',
  render: () => <Screen width="390px" height="22rem" screen="touch" bar={(report) => <Bar report={report} app="downloads" />} />,
};

/** A search that could not be run: the app's sentence stands where the results would. */
export const SearchUnreachable: Story = {
  name: 'a search that could not be run',
  render: function SearchUnreachable() {
    const [query, setQuery] = useState('down');
    return (
      <div style={{ ...frame, height: '14rem' }}>
        <TopBar
          product="platform"
          app="downloads"
          search={{
            value: query,
            onChange: setQuery,
            label: 'search apps',
            results: [],
            message: 'Can’t reach the server.',
          }}
        />
      </div>
    );
  },
};

/** Given the page's content, the bar starts with "skip to content": press tab to see it. */
export const SkipToContent: Story = {
  name: 'skip to content',
  render: function SkipToContent() {
    const content = useRef<HTMLElement>(null);
    return (
      <div style={{ ...frame, height: '14rem' }}>
        <TopBar product="platform" app="downloads" unread={2} onNotifications={() => undefined} skipTo={content} />
        <main ref={content} style={page}>
          press tab: the bar starts with “skip to content”, and enter moves the focus here.
        </main>
      </div>
    );
  },
};
