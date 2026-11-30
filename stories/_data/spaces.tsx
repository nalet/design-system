// a portal's home page in spaces, for the spaces bar's stories: the spaces, and
// the screen the stories draw around the bar, under the real top bar. the page
// under the bar is a placeholder: the bar draws only itself.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { TopBar, UserMenu, type NavigateHandler, type SpacesBarItem } from '../../src';
import { PERSON } from './person';

// each space has its own address. the stories take every press over, so the
// page stays where it is; a press that opens a space in a new tab leads back here.
const space = (name: string): SpacesBarItem => ({ href: `?space=${name}`, name });

/** the spaces of someone who may change the platform: the daily work first, the platform's settings last. */
export const SPACES: SpacesBarItem[] = ['apps', 'manage', 'settings'].map(space);
/** the spaces of someone who looks after the content. */
export const TWO: SpacesBarItem[] = SPACES.slice(0, 2);
/** five spaces, the most a bar holds, each one word of eight letters at most. */
export const FIVE: SpacesBarItem[] = ['apps', 'reports', 'manage', 'people', 'settings'].map(space);

export interface Home {
  /** the address of the space the page shows; none while the search holds a word. */
  current: string | undefined;
  /** the space people are in: the one the page shows again once the search is cleared. */
  space: string | undefined;
  /** what the top bar's search holds. */
  query: string;
  setQuery: (query: string) => void;
  /** a press on a space: the story goes there, as an app's router would, and the search is cleared. */
  onNavigate: NavigateHandler;
  go: (href: string) => void;
}

/** where the story's home page is: in a space, or, with a word in the search, in none of them. */
export function useHome(start: string | undefined, startQuery = ''): Home {
  const [at, setAt] = useState(start);
  const [query, setQuery] = useState(startQuery);
  useEffect(() => setAt(start), [start]);
  const go = (href: string) => {
    setQuery('');
    setAt(href);
  };
  return {
    current: query.trim() === '' ? at : undefined,
    space: at,
    query,
    setQuery,
    onNavigate: (event, href) => {
      event.preventDefault();
      go(href);
    },
    go,
  };
}

const frame: CSSProperties = {
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  minHeight: '17rem',
  border: '1px solid var(--border-2)',
  background: 'var(--bg)',
};

const title: CSSProperties = {
  margin: '0 0 var(--s-4)',
  color: 'var(--fg)',
  fontFamily: 'var(--ff-mono)',
  fontSize: '1.125rem',
  fontWeight: 600,
  lineHeight: 1.3,
  textTransform: 'lowercase',
};

const sentence: CSSProperties = {
  margin: '0 0 var(--s-4)',
  color: 'var(--fg-2)',
  fontFamily: 'var(--ff-ui)',
  fontSize: '0.875rem',
  lineHeight: 1.5,
};

/**
 * the page under the bar, as a placeholder: the space's name as its title and
 * the shapes of its tiles. while the search holds a word, it stands for the
 * matching tiles of every space.
 */
function Page({ home, spaces }: { home: Home; spaces: SpacesBarItem[] }) {
  const word = home.query.trim();
  return (
    // 16 of padding at the sides: where the bar's first name starts, and the top bar's.
    <div style={{ flex: '1 1 auto', minWidth: 0, padding: 'var(--s-4)' }}>
      {word ? (
        <p style={sentence}>Tiles from every space that match “{word}”.</p>
      ) : (
        <p style={title}>{spaces.find((s) => s.href === home.space)?.name}</p>
      )}
      <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(7rem, 1fr))', gap: 'var(--s-3)' }}>
        {Array.from({ length: word ? 2 : 4 }, (_, i) => (
          <div key={i} style={{ aspectRatio: '4 / 3', border: '1px solid var(--border)', background: 'var(--surface)' }} />
        ))}
      </div>
    </div>
  );
}

/**
 * a home page in spaces: the top bar, the bar of spaces right under it, and
 * the space's page. `width` is the screen's width; without it, the room it is
 * given. `screen` says the screen is made for touch.
 */
export function HomeScreen({
  home,
  spaces,
  bar,
  width,
  screen,
}: {
  home: Home;
  spaces: SpacesBarItem[];
  /** the bar of spaces. */
  bar: ReactNode;
  width?: string;
  screen?: 'touch';
}) {
  const first = spaces[0]?.href ?? '?';
  const settings = spaces.find((s) => s.name === 'settings');
  return (
    <div data-nc-screen={screen} style={{ ...frame, maxWidth: width }}>
      <TopBar
        product="platform"
        // the product's name leads home, which opens on the first space.
        homeHref={first}
        onHomeClick={(event) => home.onNavigate(event, first)}
        // on the home page the page answers the search: the bar gets no list of results.
        search={{ value: home.query, onChange: home.setQuery, label: 'search apps' }}
        unread={2}
        onNotifications={() => undefined}
        userMenu={
          <UserMenu
            name={PERSON.name}
            email={PERSON.email}
            // the user menu's settings open the space for settings, for someone who may open it.
            items={settings ? [{ id: 'settings', label: 'settings', onSelect: () => home.go(settings.href) }] : []}
            onSignOut={() => undefined}
          />
        }
      />
      {bar}
      <Page home={home} spaces={spaces} />
    </div>
  );
}
