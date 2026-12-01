// a downloads app inside a portal, for the side navigation's and the app
// layout's stories: its views in their groups, and the screen the stories draw
// around them, under the real top bar. the views' pages are placeholders: the
// side navigation and the layout draw only the frame.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Compass, Download, HardDrive, Inbox, Rss, Search, SearchX, Settings, TriangleAlert, Tv, type LucideIcon } from 'lucide-react';
import { Icon, TopBar, UserMenu, type NavigateHandler, type SideNavGroup, type SideNavView } from '../../src';
import { PERSON } from './person';

// each view has its own address. the stories take every press over, so the
// page stays where it is; a press that opens a view in a new tab leads back here.
const view = (name: string, glyph: LucideIcon, more: Partial<SideNavView> = {}): SideNavView => ({
  href: `?view=${name.replace(/ /g, '-')}`,
  name,
  icon: <Icon icon={glyph} />,
  ...more,
});

/** daily work, the exceptions first: 3 things need attention, 12 are on their way. */
export const WORK: SideNavGroup = {
  name: 'work',
  views: [
    // marked for attention, and named after it: its label keeps a screen reader from hearing the words twice.
    view('needs attention', TriangleAlert, { count: 3, attention: true, label: 'needs attention, 3' }),
    view('on its way', Download, { count: 12 }),
    view('requests', Inbox),
    view('missing', SearchX),
    view('series', Tv),
  ],
};
export const FIND: SideNavGroup = { name: 'find', views: [view('search', Search), view('discover', Compass)] };
export const SETUP: SideNavGroup = {
  name: 'setup',
  views: [view('search sources', Rss), view('clients', HardDrive), view('settings', Settings)],
};

/** the views of someone who may change the app's setup. */
export const GROUPS: SideNavGroup[] = [WORK, FIND, SETUP];
/** the views of someone who may not: the app leaves the setup group out. */
export const WITHOUT_SETUP: SideNavGroup[] = [WORK, FIND];
/** an app that can't work yet: two setup views still need setup, and say so in their names for a screen reader. */
export const NEEDS_SETUP: SideNavGroup[] = [
  WORK,
  FIND,
  {
    name: 'setup',
    views: [
      view('search sources', Rss, { attention: true, label: 'search sources, needs setup' }),
      view('clients', HardDrive, { attention: true, label: 'clients, needs setup' }),
      view('settings', Settings),
    ],
  },
];

/** the address the app opens on: its first view, which shows what needs attention. */
export const FIRST = WORK.views[0].href;

export interface Where {
  /** the address of the screen, when it is a view's. */
  current: string | undefined;
  /** the page's title: the view's name, or the name of a page that is none of them. */
  title: ReactNode;
  /** a press on a view: the story goes there, as an app's router would, and the page doesn't load. */
  onNavigate: NavigateHandler;
}

/** where the story's app is. without a start, it is on a page that belongs to none of the views. */
export function useWhere(start: string | undefined, groups: SideNavGroup[] = GROUPS): Where {
  const [at, setAt] = useState(start);
  useEffect(() => setAt(start), [start]);
  return {
    current: at,
    title: groups.flatMap((g) => g.views).find((v) => v.href === at)?.name ?? 'help',
    onNavigate: (event, href) => {
      event.preventDefault();
      setAt(href);
    },
  };
}

const frame: CSSProperties = {
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  border: '1px solid var(--border-2)',
  background: 'var(--bg)',
};

/**
 * the page of a view, as a placeholder: its title, and the shapes of the rows
 * it holds, enough of them that the content scrolls beside the list.
 */
export function ViewPage({ title, rows = 14 }: { title: ReactNode; rows?: number }) {
  return (
    <div style={{ padding: 'var(--s-5)' }}>
      <p
        style={{
          margin: '0 0 var(--s-4)',
          color: 'var(--fg)',
          fontFamily: 'var(--ff-mono)',
          fontSize: '1.125rem',
          fontWeight: 600,
          lineHeight: 1.3,
          textTransform: 'lowercase',
          overflowWrap: 'anywhere',
        }}
      >
        {title}
      </p>
      <div aria-hidden="true" style={{ display: 'grid', gap: 'var(--s-2)' }}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} style={{ blockSize: '2.5rem', border: '1px solid var(--border)', background: 'var(--surface)' }} />
        ))}
      </div>
    </div>
  );
}

/**
 * a screen of the portal with the downloads app open: the top bar, which
 * names the product and the app, and under it the app's frame. `width` is the
 * screen's width at the most; without it, the room it is given. `screen` says
 * the screen is made for touch.
 */
export function AppScreen({
  children,
  width,
  pinned = false,
  height = '34rem',
  screen,
}: {
  /** what stands under the top bar: the app layout, or a list beside a page. */
  children: ReactNode;
  width?: string;
  /** the screen keeps its width where it has less room, and what holds it scrolls sideways. */
  pinned?: boolean;
  height?: string;
  screen?: 'touch';
}) {
  const [query, setQuery] = useState('');
  return (
    <div data-nc-screen={screen} style={{ ...frame, ...(pinned ? { flex: 'none', width } : { maxWidth: width }), height }}>
      <TopBar
        product="platform"
        app="downloads"
        // the product's name leads home, to the portal's tiles: the story stays where it is.
        homeHref="?"
        onHomeClick={(event) => event.preventDefault()}
        search={{ value: query, onChange: setQuery, label: 'search apps' }}
        unread={2}
        onNotifications={() => undefined}
        userMenu={<UserMenu name={PERSON.name} email={PERSON.email} onSignOut={() => undefined} />}
      />
      {children}
    </div>
  );
}

/** the room under the top bar for a list that stands beside a page, where a story draws the list alone. */
export function Beside({ list, children }: { list: ReactNode; children: ReactNode }) {
  return (
    <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex' }}>
      {list}
      <div style={{ flex: '1 1 auto', minWidth: 0, overflow: 'hidden' }}>{children}</div>
    </div>
  );
}
