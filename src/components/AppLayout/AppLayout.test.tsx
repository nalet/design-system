import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppLayout, HOLD, MENU_BELOW, SHRUNK_BELOW, type AppLayoutProps } from './AppLayout';
import type { SideNavGroup, SideNavView } from '../SideNav/SideNav';
import { KeepCase } from '../../lib/KeepCase';
import { SkipLink } from '../../lib/SkipLink';
import { Language } from '../../lib/language';
import type { NavigateHandler } from '../../lib/navigation';
import { expectNoAxeViolations } from '../../test/axe';

// jsdom measures nothing: a stand-in ResizeObserver says how wide the layout is, and remembers
// what it was asked to watch. `quiet` keeps it from reporting, as before a browser's first frame.
let layoutWidth = 1200;
let quiet = false;
const observers = new Set<FakeResizeObserver>();
class FakeResizeObserver {
  readonly watched = new Set<Element>();
  constructor(private readonly callback: ResizeObserverCallback) {
    observers.add(this);
  }
  observe(target: Element) {
    this.watched.add(target);
    if (!quiet) this.report();
  }
  unobserve(target: Element) {
    this.watched.delete(target);
  }
  disconnect() {
    this.watched.clear();
  }
  report() {
    this.callback([{ contentRect: { width: layoutWidth } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}
function resizeTo(width: number) {
  layoutWidth = width;
  act(() => observers.forEach((o) => o.watched.size && o.report()));
}
/** everything any observer watches now. */
const watched = () => new Set(Array.from(observers).flatMap((o) => Array.from(o.watched)));

beforeEach(() => {
  layoutWidth = 1200;
  quiet = false;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  observers.clear();
  document.documentElement.removeAttribute('style');
});

const icon = <svg viewBox="0 0 24 24" width="1rem" height="1rem" />;
const view = (name: string, more: Partial<SideNavView> = {}): SideNavView => ({
  href: `/${name.replace(/ /g, '-')}`,
  name,
  icon,
  ...more,
});

// the pattern's own example: a downloads app.
const WORK: SideNavGroup = {
  name: 'work',
  views: [view('needs attention', { count: 3, attention: true }), view('on its way', { count: 12 }), view('requests'), view('missing'), view('series')],
};
const FIND: SideNavGroup = { name: 'find', views: [view('search'), view('discover')] };
const SETUP: SideNavGroup = { name: 'setup', views: [view('search sources'), view('clients'), view('settings')] };
const GROUPS = [WORK, FIND, SETUP];
// the same views with none of them marked: the button carries no mark and no extra words.
const CALM: SideNavGroup[] = GROUPS.map((group) => ({ ...group, views: group.views.map(({ attention: _attention, ...rest }) => rest) }));
// the first view is marked for attention and has no label: a screen reader hears the words after its number.
const FIRST = 'needs attention 3 needs attention';

const link = (name: string | RegExp) => screen.getByRole('link', { name });
const nav = () => screen.getByRole('navigation', { name: 'views' });
const skip = () => screen.getByRole('link', { name: 'skip to content' });
const toggle = () => screen.getByRole('button', { name: /^downloads/ });
const root = () => document.querySelector('.nc-applayout') as HTMLElement;
const content = () => document.querySelector('.nc-applayout__content') as HTMLElement;
const menu = () => document.querySelector('.nc-applayout__menu') as HTMLElement | null;
const frame = () => root().className.match(/nc-applayout--(\w+)/)?.[1];

function app(props: Partial<AppLayoutProps> = {}, width = 1200) {
  layoutWidth = width;
  return render(
    <AppLayout app="downloads" groups={GROUPS} current="/needs-attention" {...props}>
      <button type="button">refresh</button>
      <p>3 things need attention.</p>
    </AppLayout>,
  );
}

/** the listeners of one kind that were added to a target and not removed again: the same function, in the same phase. */
function listenersLeft(target: Document | Window, type: string) {
  const added = vi.mocked(target.addEventListener).mock.calls.filter(([t]) => t === type);
  const gone = vi
    .mocked(target.removeEventListener)
    .mock.calls.filter(([t]) => t === type)
    .map(([, fn, phase]) => [fn, phase === true] as const);
  return added
    .map(([, fn, phase]) => [fn, phase === true] as const)
    .filter(([fn, phase]) => {
      const at = gone.findIndex(([f, p]) => f === fn && p === phase);
      if (at < 0) return true;
      gone.splice(at, 1);
      return false;
    });
}

describe('AppLayout', () => {
  describe('a wide layout', () => {
    it('lists the views down the side with their names, beside the app’s content', () => {
      app();
      expect(root()).toHaveClass('nc-applayout--wide');
      expect(nav()).toHaveClass('nc-sidenav', 'nc-applayout__nav');
      expect(nav()).not.toHaveClass('nc-sidenav--shrunk');
      expect(within(nav()).getAllByRole('link')).toHaveLength(10);
      expect(link(FIRST)).toHaveAttribute('aria-current', 'page');
      // the content comes after the list, and holds what the app gave.
      expect(content()).toContainElement(screen.getByRole('button', { name: 'refresh' }));
      expect(nav().compareDocumentPosition(content()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // the skip link, the list, the content.
      expect(root().children).toHaveLength(3);
      expect(root().firstElementChild).toBe(skip());
    });

    it('has no button for the views, and draws no top bar and no main landmark of its own', () => {
      app();
      expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['refresh']);
      expect(document.querySelector('.nc-applayout__bar')).toBeNull();
      expect(menu()).toBeNull();
      expect(screen.queryByRole('banner')).toBeNull();
      expect(screen.queryByRole('main')).toBeNull();
      expect(document.querySelector('header')).toBeNull();
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
    });

    it('hands a press on a view to the app’s router, and leaves a modified press to the browser', async () => {
      const user = userEvent.setup();
      const onNavigate = vi.fn<NavigateHandler>((e) => e.preventDefault());
      app({ onNavigate });
      await user.click(link('series'));
      expect(onNavigate).toHaveBeenCalledTimes(1);
      expect(onNavigate.mock.calls[0][1]).toBe('/series');
      onNavigate.mockClear();
      const stay = (e: Event) => e.preventDefault(); // jsdom can't open a link
      document.addEventListener('click', stay);
      fireEvent.click(link('series'), { metaKey: true });
      fireEvent.click(link('series'), { button: 1 });
      document.removeEventListener('click', stay);
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it('marks no view where the app says none is current, and the view of a screen inside it', () => {
      const { rerender } = app({ current: undefined });
      expect(document.querySelector('[aria-current]')).toBeNull();
      rerender(
        <AppLayout app="downloads" groups={GROUPS} current="/series" inside>
          <p>The Quiet Harbour</p>
        </AppLayout>,
      );
      expect(link('series')).toHaveAttribute('aria-current', 'true');
    });

    it('is one tab stop between the skip link and the content', async () => {
      const user = userEvent.setup();
      app({ current: '/missing' });
      await user.tab();
      expect(skip()).toHaveFocus();
      await user.tab();
      expect(link('missing')).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      expect(link('series')).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
    });
  });

  describe('its width', () => {
    it.each([
      [320, 'narrow'],
      [599, 'narrow'],
      [599.6, 'narrow'],
      [600, 'medium'],
      [839, 'medium'],
      [839.6, 'medium'],
      [840, 'wide'],
      [1440, 'wide'],
    ])('decides its first frame at 600 and 840 exactly, as its stylesheet does: %s is %s', (width, expected) => {
      app({}, width);
      expect(frame()).toBe(expected);
    });

    it('is its own: from 840 the names, from 600 the icons, under 600 no list', () => {
      const wide = app({}, 840);
      expect(nav()).not.toHaveClass('nc-sidenav--shrunk');
      expect(screen.queryByRole('button', { name: /^downloads/ })).toBeNull();
      wide.unmount();
      const medium = app({}, 839);
      expect(nav()).toHaveClass('nc-sidenav--shrunk');
      expect(screen.queryByRole('button', { name: /^downloads/ })).toBeNull();
      medium.unmount();
      app({}, 599);
      expect(document.querySelector('.nc-sidenav')).toBeNull();
      expect(toggle()).toBeInTheDocument();
    });

    it('has the widths 840 and 600, and a hold of 24 under them', () => {
      expect(SHRUNK_BELOW).toBe(840);
      expect(MENU_BELOW).toBe(600);
      expect(HOLD).toBe(24);
    });

    it('draws a list fresh at 839 shrunk, and a wide one narrowed to 839 still wide', () => {
      const fresh = app({}, 839);
      expect(frame()).toBe('medium');
      fresh.unmount();
      app({}, 1200);
      resizeTo(839);
      expect(frame()).toBe('wide');
    });

    it('turns a wide list shrunk at 815, and gives it back its names at 840', () => {
      app({}, 1200);
      resizeTo(816);
      expect(frame()).toBe('wide');
      resizeTo(815);
      expect(frame()).toBe('medium');
      resizeTo(839);
      expect(frame()).toBe('medium');
      resizeTo(840);
      expect(frame()).toBe('wide');
    });

    it('draws the menu fresh at 599, and keeps a list narrowed to 599 down the side', () => {
      const fresh = app({}, 599);
      expect(frame()).toBe('narrow');
      fresh.unmount();
      app({}, 700);
      resizeTo(599);
      expect(frame()).toBe('medium');
    });

    it('turns a list down the side into the menu at 575, and gives it back at 600', () => {
      app({}, 700);
      resizeTo(576);
      expect(frame()).toBe('medium');
      resizeTo(575);
      expect(frame()).toBe('narrow');
      resizeTo(599);
      expect(frame()).toBe('narrow');
      resizeTo(600);
      expect(frame()).toBe('medium');
    });

    it('draws a layout fresh at exactly 840 wide and at exactly 600 shrunk', () => {
      const wide = app({}, 840);
      expect(frame()).toBe('wide');
      wide.unmount();
      app({}, 600);
      expect(frame()).toBe('medium');
    });

    it('keeps its frame while a scrollbar comes and goes: 840, 823, 840, 823 changes it no time', () => {
      app({}, 840);
      const seen = [frame()];
      for (const width of [823, 840, 823]) {
        resizeTo(width);
        seen.push(frame());
      }
      expect(seen).toEqual(['wide', 'wide', 'wide', 'wide']);
      // the same near 600, with a list down the side.
      resizeTo(700);
      const down = [frame()];
      for (const width of [583, 600, 583]) {
        resizeTo(width);
        down.push(frame());
      }
      expect(down).toEqual(['medium', 'medium', 'medium', 'medium']);
    });


    it('counts its width at the usual text size: at twice the size, the names come at 1680', () => {
      document.documentElement.style.fontSize = '32px';
      for (const [width, expected] of [[1679, 'medium'], [1680, 'wide'], [1200, 'medium'], [1199, 'narrow']] as const) {
        const { unmount } = app({}, width);
        expect(frame()).toBe(expected);
        unmount();
      }
    });

    it('keeps its frame, its list and the focus when its host hides it, and has no width', async () => {
      const user = userEvent.setup();
      app({ current: '/missing' }, 700);
      const list = nav();
      await user.tab();
      await user.tab();
      await user.keyboard('{ArrowDown}');
      expect(link('series')).toHaveFocus();
      resizeTo(0);
      expect(frame()).toBe('medium');
      expect(nav()).toBe(list);
      expect(link('series')).toHaveFocus();
      // shown again at the width it had: nothing changes.
      resizeTo(700);
      expect(frame()).toBe('medium');
      expect(nav()).toBe(list);
    });

    it('has no frame while it was never drawn, and the frame of its width once it is', () => {
      app({}, 0);
      expect(frame()).toBe('unmeasured');
      resizeTo(1200);
      expect(frame()).toBe('wide');
    });

    it('keeps the content, and what it holds, while the frame around it changes', () => {
      app();
      const refresh = screen.getByRole('button', { name: 'refresh' });
      resizeTo(800);
      resizeTo(390);
      resizeTo(1200);
      expect(screen.getByRole('button', { name: 'refresh' })).toBe(refresh);
    });

    it('shrinks the list in a medium-sized layout: the names stay for a screen reader', () => {
      app({}, 800);
      expect(nav()).toHaveClass('nc-sidenav--shrunk');
      expect(link(FIRST)).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('list', { name: 'setup' })).toContainElement(link('clients'));
      expect(document.querySelector('.nc-applayout__bar')).toBeNull();
    });

    it('draws both the list and the button until it has measured itself: the stylesheet shows one of them', () => {
      vi.unstubAllGlobals(); // nothing can measure
      app();
      expect(root()).toHaveClass('nc-applayout--unmeasured');
      expect(document.querySelector('.nc-applayout > .nc-sidenav')).not.toHaveClass('nc-sidenav--shrunk');
      // without the stylesheet the button's landmark is hidden: one navigation landmark, never two of one name.
      const bar = document.querySelector('.nc-applayout__bar') as HTMLElement;
      expect(bar.tagName).toBe('NAV');
      expect(bar).toHaveAttribute('hidden');
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
      expect(screen.getByRole('button', { name: /^downloads/, hidden: true })).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('a narrow layout', () => {
    it('has no list down the side: one navigation landmark holds a button that names the app and the current view', () => {
      app({ groups: CALM }, 390);
      expect(root()).toHaveClass('nc-applayout--narrow');
      expect(document.querySelector('.nc-sidenav')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
      expect(nav()).toHaveClass('nc-applayout__bar');
      expect(nav()).not.toHaveAttribute('hidden');
      expect(nav()).toContainElement(toggle());
      expect(toggle()).toHaveAccessibleName('downloads needs attention');
      expect(toggle()).toHaveTextContent('downloads / needs attention');
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(toggle()).not.toHaveAttribute('aria-controls');
      expect(toggle()).toHaveAttribute('type', 'button');
      // the button comes before the content.
      expect(toggle().compareDocumentPosition(content()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('names the app alone where no view is current', () => {
      app({ current: undefined, groups: CALM }, 390);
      expect(toggle()).toHaveAccessibleName('downloads');
      expect(document.querySelector('.nc-applayout__slash')).toBeNull();
    });

    describe('the attention mark on the button', () => {
      const markOf = () => toggle().querySelector('.nc-applayout__mark');

      it('shows no mark and keeps its name where no view carries one', () => {
        app({ groups: CALM }, 390);
        expect(markOf()).toBeNull();
        expect(toggle().querySelector('.nc-sr-only')).toBeNull();
        expect(toggle()).toHaveAccessibleName('downloads needs attention');
      });

      it('shows the mark, and says it with the number of views, where the views carry numbers', () => {
        app({}, 390);
        expect(markOf()).toBeInTheDocument();
        expect(markOf()).toHaveAttribute('aria-hidden', 'true');
        // the first view is the only one marked.
        expect(toggle()).toHaveAccessibleName('downloads needs attention needs attention 1');
      });

      it('counts the views that carry the mark, not their numbers', () => {
        const groups: SideNavGroup[] = [
          { name: 'work', views: [view('late', { count: 40, attention: true }), view('failed', { count: 2, attention: true }), view('quiet', { count: 5 })] },
        ];
        app({ groups, current: '/quiet' }, 390);
        expect(toggle()).toHaveAccessibleName('downloads quiet needs attention 2');
      });

      it('says the state’s word alone where the marked views carry no number', () => {
        const groups: SideNavGroup[] = [{ name: 'setup', views: [view('sources', { attention: true }), view('clients')] }];
        app({ groups, current: '/clients' }, 390);
        expect(markOf()).toBeInTheDocument();
        expect(toggle()).toHaveAccessibleName('downloads clients needs attention');
      });

      it('does not mark for a number of zero, as the list does not', () => {
        const groups: SideNavGroup[] = [{ name: 'work', views: [view('late', { count: 0, attention: true }), view('quiet')] }];
        app({ groups, current: '/quiet' }, 390);
        expect(markOf()).toBeNull();
        expect(toggle()).toHaveAccessibleName('downloads quiet');
      });

      it('does not mark for a number without attention', () => {
        const groups: SideNavGroup[] = [{ name: 'work', views: [view('waiting', { count: 12 })] }];
        app({ groups, current: '/waiting' }, 390);
        expect(markOf()).toBeNull();
      });

      it('says it in the page’s language', () => {
        layoutWidth = 390;
        render(
          <Language lang="de">
            <AppLayout app="downloads" groups={GROUPS} current="/needs-attention">
              <p>content</p>
            </AppLayout>
          </Language>,
        );
        expect(screen.getByRole('button', { name: /^downloads/ })).toHaveAccessibleName(/erfordert aufmerksamkeit 1$/);
      });

      it('keeps the mark while the views are open, and has none in a layout with a list', () => {
        const { unmount } = app({ defaultMenuOpen: true }, 390);
        expect(toggle()).toHaveAttribute('aria-expanded', 'true');
        expect(markOf()).toBeInTheDocument();
        unmount();
        app({}, 1200);
        expect(document.querySelector('.nc-applayout__mark')).toBeNull();
      });

      it('has no axe violations with the mark', async () => {
        app({}, 390);
        await expectNoAxeViolations(document.body);
      });
    });

    it('keeps the capitals of a name that is marked to keep them', () => {
      layoutWidth = 390;
      render(
        <AppLayout app={<KeepCase>Kiosk</KeepCase>} groups={CALM} current="/requests">
          <p>content</p>
        </AppLayout>,
      );
      expect(screen.getByRole('button', { name: 'Kiosk requests' }).querySelector('.nc-keep-case')).toHaveTextContent('Kiosk');
    });

    it('opens the same groups and views in the same landmark, the current one marked, with the focus on it', async () => {
      const user = userEvent.setup();
      app({ current: '/missing' }, 390);
      const landmark = nav();
      await user.click(toggle());
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      const views = document.getElementById(toggle().getAttribute('aria-controls') ?? '') as HTMLElement;
      expect(views).toBe(menu());
      // still one navigation landmark, the one that held the button: now it holds the views too.
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
      expect(nav()).toBe(landmark);
      expect(landmark).toContainElement(toggle());
      expect(landmark).toContainElement(views);
      expect(views.querySelector('nav')).toBeNull();
      expect(views.querySelector('.nc-sidenav')).not.toHaveClass('nc-sidenav--shrunk');
      expect(screen.getAllByRole('list').map((ul) => ul.getAttribute('aria-labelledby')).map((id) => document.getElementById(id ?? '')?.textContent)).toEqual([
        'work',
        'find',
        'setup',
      ]);
      expect(within(views).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
        '/needs-attention',
        '/on-its-way',
        '/requests',
        '/missing',
        '/series',
        '/search',
        '/discover',
        '/search-sources',
        '/clients',
        '/settings',
      ]);
      expect(link(FIRST)).toHaveClass('nc-sidenav__view--attention');
      expect(link('missing')).toHaveAttribute('aria-current', 'page');
      expect(link('missing')).toHaveFocus();
      // the views stand between the button and the content.
      expect(toggle().compareDocumentPosition(views) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(views.compareDocumentPosition(content()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('puts the focus on the first view where none is current, and moves with the arrow keys', async () => {
      const user = userEvent.setup();
      app({ current: undefined }, 390);
      toggle().focus();
      await user.keyboard('{Enter}');
      expect(link(FIRST)).toHaveFocus();
      await user.keyboard('{ArrowDown}{ArrowDown}');
      expect(link('requests')).toHaveFocus();
      await user.keyboard('{End}');
      expect(link('settings')).toHaveFocus();
    });

    it('opens with the down arrow key too, and keeps the key from scrolling the page', () => {
      app({}, 390);
      toggle().focus();
      // fireEvent says whether the key was left to the browser.
      expect(fireEvent.keyDown(toggle(), { key: 'ArrowDown' })).toBe(false);
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      expect(link(FIRST)).toHaveFocus();
      // another key on the button is the browser's.
      act(() => toggle().focus());
      expect(fireEvent.keyDown(toggle(), { key: 'ArrowUp' })).toBe(true);
    });

    it('closes when a view is chosen, gives the focus back to the button, and hands the press to the router', async () => {
      const user = userEvent.setup();
      const onNavigate = vi.fn<NavigateHandler>((e) => e.preventDefault());
      const onMenuOpenChange = vi.fn();
      app({ onNavigate, onMenuOpenChange }, 390);
      await user.click(toggle());
      expect(onMenuOpenChange).toHaveBeenLastCalledWith(true);
      await user.click(link('series'));
      expect(onNavigate).toHaveBeenCalledTimes(1);
      expect(onNavigate.mock.calls[0][1]).toBe('/series');
      expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
      expect(onMenuOpenChange).toHaveBeenCalledTimes(2);
      expect(menu()).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(toggle()).toHaveFocus();
    });

    it('closes on a chosen view without a router too, and leaves the press to the browser', async () => {
      const user = userEvent.setup();
      const reached: boolean[] = [];
      const page = (e: Event) => {
        reached.push(e.defaultPrevented);
        e.preventDefault(); // jsdom can't open a link
      };
      document.addEventListener('click', page);
      app({}, 390);
      await user.click(toggle());
      await user.click(link('series'));
      document.removeEventListener('click', page);
      expect(reached[reached.length - 1]).toBe(false);
      expect(menu()).toBeNull();
    });

    it('stays open for a press that opens a view elsewhere', async () => {
      const user = userEvent.setup();
      const onNavigate = vi.fn<NavigateHandler>();
      app({ onNavigate }, 390);
      await user.click(toggle());
      const stay = (e: Event) => e.preventDefault(); // jsdom can't open a link
      document.addEventListener('click', stay);
      fireEvent.click(link('series'), { metaKey: true });
      fireEvent.click(link('series'), { button: 1 });
      document.removeEventListener('click', stay);
      expect(onNavigate).not.toHaveBeenCalled();
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      expect(menu()).not.toBeNull();
    });

    it('closes with esc from the list and from the button, and gives the focus back to the button', async () => {
      const user = userEvent.setup();
      const outer = vi.fn();
      layoutWidth = 390;
      render(
        // a dialog or a shell around the app must not close with the views.
        <div onKeyDown={(e) => e.key === 'Escape' && outer()}>
          <AppLayout app="downloads" groups={GROUPS} current="/requests">
            <p>content</p>
          </AppLayout>
        </div>,
      );
      await user.click(toggle());
      await user.keyboard('{ArrowDown}');
      expect(link('missing')).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(menu()).toBeNull();
      expect(toggle()).toHaveFocus();
      expect(outer).not.toHaveBeenCalled();
      // from the button, with the list open by itself.
      await user.keyboard('{Enter}');
      await user.tab({ shift: true });
      expect(toggle()).toHaveFocus();
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      await user.keyboard('{Escape}');
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(outer).not.toHaveBeenCalled();
      // closed, esc is the page's again.
      await user.keyboard('{Escape}');
      expect(outer).toHaveBeenCalledTimes(1);
    });

    it('marks esc as handled while the views are open, for a page that listens after it', async () => {
      const user = userEvent.setup();
      // a dialog listens on the document, and closes only on an esc nobody took.
      const taken: boolean[] = [];
      const page = (e: KeyboardEvent) => e.key === 'Escape' && taken.push(e.defaultPrevented);
      document.addEventListener('keydown', page, true);
      app({}, 390);
      await user.click(toggle());
      // fireEvent says whether the key was left to the browser.
      expect(fireEvent.keyDown(link('requests'), { key: 'Escape' })).toBe(false);
      expect(menu()).toBeNull();
      // closed, the key is nobody's.
      expect(fireEvent.keyDown(toggle(), { key: 'Escape' })).toBe(true);
      document.removeEventListener('keydown', page, true);
      expect(taken).toHaveLength(2);
    });

    it('closes with a press outside, and leaves the focus where the press put it', async () => {
      const user = userEvent.setup();
      app({}, 390);
      await user.click(toggle());
      expect(menu()).not.toBeNull();
      await user.click(screen.getByRole('button', { name: 'refresh' }));
      expect(menu()).toBeNull();
      expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
      // a press on plain content closes them too.
      await user.click(toggle());
      fireEvent.pointerDown(screen.getByText('3 things need attention.'));
      expect(menu()).toBeNull();
    });

    it('stays open for a press inside the list, and closes with a second press on the button', async () => {
      const user = userEvent.setup();
      app({}, 390);
      await user.click(toggle());
      fireEvent.pointerDown(screen.getByText('find'));
      expect(menu()).not.toBeNull();
      await user.click(toggle());
      expect(menu()).toBeNull();
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes behind the focus when tab moves on to the content', async () => {
      const user = userEvent.setup();
      app({ current: '/requests' }, 390);
      await user.click(toggle());
      expect(link('requests')).toHaveFocus();
      // the list is one tab stop: the next one is the content's.
      await user.tab();
      expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
      expect(menu()).toBeNull();
    });

    it('can be open on the first render, and leaves the focus where it is', () => {
      app({ defaultMenuOpen: true }, 390);
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      expect(menu()).not.toBeNull();
      expect(document.body).toHaveFocus();
    });

    it('closes the views when the layout grows past a phone’s width, and they stay closed', () => {
      const onMenuOpenChange = vi.fn();
      app({ defaultMenuOpen: true, onMenuOpenChange }, 390);
      expect(menu()).not.toBeNull();
      resizeTo(900);
      expect(menu()).toBeNull();
      expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
      resizeTo(390);
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(menu()).toBeNull();
      expect(onMenuOpenChange).toHaveBeenCalledTimes(1);
    });

    it('gives the views the room under the button, down to the window’s foot less 16, and no more', async () => {
      const user = userEvent.setup();
      // jsdom lays nothing out: the views are said to start 101 under the window's top, in a window 768 high.
      let top = 101;
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const y = this.classList.contains('nc-applayout__menu') ? top : 0;
        return { top: y, bottom: y, left: 0, right: 0, width: 0, height: 0, x: 0, y, toJSON: () => ({}) } as DOMRect;
      });
      app({}, 390);
      await user.click(toggle());
      expect(menu()).toHaveStyle({ maxBlockSize: '651px' });
      // the page scrolls, and the button with it: the room is measured again.
      top = 71;
      fireEvent.scroll(document);
      expect(menu()).toHaveStyle({ maxBlockSize: '681px' });
      // the window gets lower.
      vi.stubGlobal('innerHeight', 400);
      fireEvent(window, new Event('resize'));
      expect(menu()).toHaveStyle({ maxBlockSize: '313px' });
      // a button under the window's foot leaves no room: never less than none.
      top = 500;
      fireEvent.scroll(document);
      expect(menu()).toHaveStyle({ maxBlockSize: '0px' });
    });

    it('scrolls the views, not the page, to the current one when they open', async () => {
      const user = userEvent.setup();
      // the views are 300 high from 100; the current view's row lies at 700, under their foot.
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const box = (y: number, height: number) => ({ top: y, bottom: y + height, left: 0, right: 0, width: 0, height, x: 0, y, toJSON: () => ({}) }) as DOMRect;
        if (this.classList.contains('nc-applayout__menu')) return box(100, 300);
        if (this.getAttribute('aria-current')) return box(700, 36);
        return box(0, 0);
      });
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      app({ current: '/settings' }, 390);
      await user.click(toggle());
      expect(link('settings')).toHaveFocus();
      // the focus is asked not to scroll anything: the layout scrolls its own list by what the row was under it.
      expect(focus.mock.calls.some(([options]) => options?.preventScroll === true)).toBe(true);
      expect(menu()?.scrollTop).toBe(336);
    });

    it('lets go of the document and the window when the views close, and when the layout goes', async () => {
      const user = userEvent.setup();
      for (const target of [document, window]) {
        vi.spyOn(target, 'addEventListener');
        vi.spyOn(target, 'removeEventListener');
      }
      const { unmount } = app({}, 390);
      expect(listenersLeft(document, 'pointerdown')).toHaveLength(0);
      await user.click(toggle());
      // a press anywhere is heard before the page hears it; a scroll anywhere, and the window's size.
      expect(listenersLeft(document, 'pointerdown')).toEqual([[expect.any(Function), true]]);
      expect(listenersLeft(window, 'scroll')).toEqual([[expect.any(Function), true]]);
      expect(listenersLeft(window, 'resize')).toHaveLength(1);
      await user.keyboard('{Escape}');
      expect(listenersLeft(document, 'pointerdown')).toHaveLength(0);
      expect(listenersLeft(window, 'scroll')).toHaveLength(0);
      expect(listenersLeft(window, 'resize')).toHaveLength(0);
      // open again, and the layout goes with its views open.
      await user.click(toggle());
      expect(listenersLeft(document, 'pointerdown')).toHaveLength(1);
      unmount();
      expect(listenersLeft(document, 'pointerdown')).toHaveLength(0);
      expect(listenersLeft(window, 'scroll')).toHaveLength(0);
      expect(listenersLeft(window, 'resize')).toHaveLength(0);
    });
  });

  describe('telling the app that the views open and close', () => {
    it('says nothing of how a wide layout starts, open at first or not, and nothing when it narrows', () => {
      const onMenuOpenChange = vi.fn();
      app({ defaultMenuOpen: true, onMenuOpenChange }, 1200);
      expect(onMenuOpenChange).not.toHaveBeenCalled();
      // open at first was for the first frame: narrow later, the views are closed.
      resizeTo(390);
      expect(menu()).toBeNull();
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(onMenuOpenChange).not.toHaveBeenCalled();
    });

    it('says nothing of a narrow layout that starts with its views open, then says each change once', async () => {
      const user = userEvent.setup();
      const onMenuOpenChange = vi.fn();
      app({ defaultMenuOpen: true, onMenuOpenChange }, 390);
      expect(menu()).not.toBeNull();
      expect(onMenuOpenChange).not.toHaveBeenCalled();
      await user.click(toggle());
      expect(onMenuOpenChange.mock.calls).toEqual([[false]]);
      await user.click(toggle());
      await user.keyboard('{Escape}');
      await user.click(toggle());
      fireEvent.pointerDown(document.body);
      expect(onMenuOpenChange.mock.calls).toEqual([[false], [true], [false], [true], [false]]);
    });

    it('opens nothing, and says nothing, for a press before it has measured itself', () => {
      const onMenuOpenChange = vi.fn();
      quiet = true; // the first frame hasn't come
      app({ onMenuOpenChange }, 390);
      expect(frame()).toBe('unmeasured');
      fireEvent.click(screen.getByRole('button', { name: /^downloads/, hidden: true }));
      expect(menu()).toBeNull();
      expect(onMenuOpenChange).not.toHaveBeenCalled();
      // measured, it is narrow, and closed: the press is not kept for later.
      quiet = false;
      resizeTo(390);
      expect(frame()).toBe('narrow');
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(menu()).toBeNull();
      expect(onMenuOpenChange).not.toHaveBeenCalled();
    });

    it('takes the app’s newest handler', async () => {
      const user = userEvent.setup();
      const first = vi.fn();
      const second = vi.fn();
      const { rerender } = app({ onMenuOpenChange: first }, 390);
      rerender(
        <AppLayout app="downloads" groups={GROUPS} current="/needs-attention" onMenuOpenChange={second}>
          <p>content</p>
        </AppLayout>,
      );
      await user.click(toggle());
      expect(first).not.toHaveBeenCalled();
      expect(second.mock.calls).toEqual([[true]]);
    });
  });

  describe('the content', () => {
    const page = (current: string | undefined, inside = false) => (
      <AppLayout app="downloads" groups={GROUPS} current={current} inside={inside}>
        <p>content</p>
      </AppLayout>
    );

    it('starts a new view at its top, and keeps its place on a screen inside the same view', () => {
      const { rerender } = render(page('/requests'));
      content().scrollTop = 300;
      // the same view again: nothing moves.
      rerender(page('/requests'));
      expect(content().scrollTop).toBe(300);
      // one request, opened from the list of requests: the address changes, the view doesn't.
      rerender(page('/requests', true));
      expect(content().scrollTop).toBe(300);
      rerender(page('/series'));
      expect(content().scrollTop).toBe(0);
      // a screen that belongs to no view is another view too.
      content().scrollTop = 120;
      rerender(page(undefined));
      expect(content().scrollTop).toBe(0);
    });

    it('doesn’t touch the content’s place when it first draws itself', () => {
      const scrolled = vi.fn();
      const set = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')?.set;
      // an app that restores a place before the layout's effects run keeps it: nothing writes a 0 at mount.
      const spy = vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation(function (this: Element, value: number) {
        scrolled(value);
        set?.call(this, value);
      });
      render(page('/requests'));
      expect(scrolled).not.toHaveBeenCalled();
      spy.mockRestore();
    });

    it('gives the app a ref to the element that scrolls', () => {
      const ref = { current: null as HTMLDivElement | null };
      const { unmount } = render(
        <AppLayout app="downloads" groups={GROUPS} contentRef={ref}>
          <p>content</p>
        </AppLayout>,
      );
      expect(ref.current).toBe(content());
      unmount();
      const seen: (HTMLDivElement | null)[] = [];
      render(
        <AppLayout app="downloads" groups={GROUPS} contentRef={(el) => void seen.push(el)}>
          <p>content</p>
        </AppLayout>,
      );
      expect(seen).toContain(content());
    });

    // jsdom lays nothing out, so `scrollHeight` and `clientHeight` are given here, and the stand-in
    // observers are made to report. what these tests show is what the layout does once it is told the
    // content scrolls, and what it listens to. that a browser's own observers tell it, for content that
    // grows, shrinks and changes, can only be seen in a browser: jsdom has no layout to observe.
    const scrolls = (el: HTMLElement, height = 1600) => {
      vi.spyOn(el, 'scrollHeight', 'get').mockReturnValue(height);
      vi.spyOn(el, 'clientHeight', 'get').mockReturnValue(480);
    };

    it('makes the content a named group and a tab stop while it scrolls, so the keyboard can scroll it', () => {
      app();
      expect(content()).not.toHaveAttribute('tabindex');
      expect(content()).not.toHaveAttribute('role');
      expect(content()).not.toHaveAttribute('aria-label');
      scrolls(content());
      resizeTo(1200);
      // a group, not a region: the app's own main landmark stands inside it.
      expect(screen.getByRole('group', { name: 'content' })).toBe(content());
      expect(content()).toHaveAttribute('tabindex', '0');
      expect(screen.queryByRole('region')).toBeNull();
      scrolls(content(), 480);
      resizeTo(1200);
      expect(content()).not.toHaveAttribute('tabindex');
      expect(content()).not.toHaveAttribute('role');
      expect(screen.queryByRole('group')).toBeNull();
    });

    it('finds content that grows inside a part as high as the content itself, which never changes its size', async () => {
      render(
        <AppLayout app="downloads" groups={GROUPS}>
          <main style={{ blockSize: '100%' }}>
            <ul />
          </main>
        </AppLayout>,
      );
      expect(content()).not.toHaveAttribute('role');
      // rows arrive: nothing the observers watch changes its size, so none of them reports.
      scrolls(content());
      act(() => {
        document.querySelector('main ul')?.append(document.createElement('li'));
      });
      await waitFor(() => expect(content()).toHaveAttribute('role', 'group'));
      expect(content()).toHaveAttribute('tabindex', '0');
      // text that is rewritten in place counts too, and so does a picture that has loaded.
      scrolls(content(), 480);
      act(() => {
        (document.querySelector('main li') as HTMLElement).textContent = 'one row';
      });
      await waitFor(() => expect(content()).not.toHaveAttribute('role'));
      scrolls(content());
      const picture = document.createElement('img');
      act(() => {
        document.querySelector('main li')?.append(picture);
      });
      await waitFor(() => expect(content()).toHaveAttribute('role', 'group'));
      scrolls(content(), 480);
      act(() => {
        fireEvent.load(picture);
      });
      await waitFor(() => expect(content()).not.toHaveAttribute('role'));
    });

    it('watches what the content holds anew when the view changes', async () => {
      const { rerender } = render(
        <AppLayout app="downloads" groups={GROUPS} current="/requests">
          <section data-view="requests" />
        </AppLayout>,
      );
      const first = document.querySelector('[data-view="requests"]') as HTMLElement;
      expect(watched()).toContain(content());
      expect(watched()).toContain(first);
      rerender(
        <AppLayout app="downloads" groups={GROUPS} current="/series">
          <article data-view="series" />
        </AppLayout>,
      );
      const second = document.querySelector('[data-view="series"]') as HTMLElement;
      // the new view's part is watched for its size, and the one that went is let go.
      await waitFor(() => expect(watched()).toContain(second));
      expect(watched()).not.toContain(first);
      expect(watched()).toContain(content());
      // and it is the new part's growth that is seen.
      scrolls(content());
      resizeTo(1200);
      expect(content()).toHaveAttribute('role', 'group');
    });

    it('stops watching when the layout goes', () => {
      const { unmount } = app();
      expect(watched().size).toBeGreaterThan(0);
      unmount();
      expect(watched().size).toBe(0);
    });
  });

  it('draws no list and no button for an app without views', () => {
    const { rerender } = render(
      <AppLayout app="downloads" groups={[]}>
        <p>content</p>
      </AppLayout>,
    );
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    resizeTo(390);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(root().children).toHaveLength(1);
    // without the setup group, the list holds the other two.
    rerender(
      <AppLayout app="downloads" groups={[WORK, FIND, { name: 'setup', views: [] }]}>
        <p>content</p>
      </AppLayout>,
    );
    resizeTo(1200);
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.queryByText('setup')).toBeNull();
  });

  it('takes the names it brings from the page’s language, and a name for the landmark first, in every frame', () => {
    const { rerender } = render(
      <Language lang="de">
        <AppLayout app="downloads" groups={GROUPS}>
          <p>Inhalt</p>
        </AppLayout>
      </Language>,
    );
    expect(screen.getByRole('navigation', { name: 'ansichten' })).toHaveClass('nc-sidenav');
    vi.spyOn(content(), 'scrollHeight', 'get').mockReturnValue(1600);
    vi.spyOn(content(), 'clientHeight', 'get').mockReturnValue(480);
    resizeTo(1200);
    expect(screen.getByRole('group', { name: 'inhalt' })).toBeInTheDocument();
    // the narrow layout's landmark has the same name.
    resizeTo(390);
    expect(screen.getByRole('navigation', { name: 'ansichten' })).toHaveClass('nc-applayout__bar');
    rerender(
      <AppLayout app="downloads" groups={GROUPS} navLabel="downloads">
        <p>content</p>
      </AppLayout>,
    );
    expect(screen.getByRole('navigation', { name: 'downloads' })).toHaveClass('nc-applayout__bar');
    resizeTo(1200);
    expect(screen.getByRole('navigation', { name: 'downloads' })).toHaveClass('nc-sidenav');
  });

  it('gives its ref the frame, and passes other attributes on to it', () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <AppLayout ref={ref} app="downloads" groups={GROUPS} id="downloads" className="shell__app">
        <p>content</p>
      </AppLayout>,
    );
    expect(ref.current).toBe(root());
    expect(ref.current).toHaveAttribute('id', 'downloads');
    expect(ref.current).toHaveClass('nc-applayout', 'shell__app');
  });

  it('has no axe violations wide, and in a medium-sized layout', async () => {
    const { container } = app();
    await expectNoAxeViolations(container);
    resizeTo(800);
    expect(nav()).toHaveClass('nc-sidenav--shrunk');
    await expectNoAxeViolations(container);
  });

  it('has no axe violations narrow, with the views closed and open', async () => {
    const user = userEvent.setup();
    const { container } = app({}, 390);
    await expectNoAxeViolations(container);
    await user.click(toggle());
    expect(menu()).not.toBeNull();
    await expectNoAxeViolations(container);
  });

  it('has no axe violations where no view is current, narrow and wide', async () => {
    const { container } = app({ current: undefined }, 390);
    await expectNoAxeViolations(container);
    resizeTo(1200);
    await expectNoAxeViolations(container);
  });

  it('has no axe violations while its content scrolls around the app’s own main landmark, in every frame', async () => {
    // as the layout's page says to use it: the app's <main> inside.
    const { container } = render(
      <AppLayout app="downloads" groups={GROUPS} current="/requests" defaultMenuOpen>
        <main>
          <h1>requests</h1>
          <button type="button">refresh</button>
        </main>
      </AppLayout>,
    );
    vi.spyOn(content(), 'scrollHeight', 'get').mockReturnValue(1600);
    vi.spyOn(content(), 'clientHeight', 'get').mockReturnValue(480);
    for (const width of [1200, 800, 390]) {
      resizeTo(width);
      expect(screen.getByRole('group', { name: 'content' })).toContainElement(screen.getByRole('main'));
      await expectNoAxeViolations(container);
    }
  });

  it('has no axe violations before it has measured itself, and without views', async () => {
    vi.unstubAllGlobals();
    const { container, rerender } = app();
    expect(root()).toHaveClass('nc-applayout--unmeasured');
    await expectNoAxeViolations(container);
    rerender(
      <AppLayout app="downloads" groups={[]}>
        <p>content</p>
      </AppLayout>,
    );
    await expectNoAxeViolations(container);
  });

  it('has no axe violations on a screen made for touch', async () => {
    layoutWidth = 390;
    const { container } = render(
      <div data-nc-screen="touch">
        <AppLayout app="downloads" groups={GROUPS} current="/requests" defaultMenuOpen>
          <p>content</p>
        </AppLayout>
      </div>,
    );
    expect(menu()).not.toBeNull();
    await expectNoAxeViolations(container);
  });
});

describe('AppLayout: skip to content', () => {
  it('is the layout’s first tab stop, and a press moves the focus past the views to the content', async () => {
    const user = userEvent.setup();
    app();
    await user.tab();
    expect(skip()).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(content()).toHaveFocus();
    // the content takes the focus and stays out of the tab order.
    expect(content()).toHaveAttribute('tabindex', '-1');
    await user.tab();
    expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
  });

  it('is there beside the shrunk list too', () => {
    app({}, 700);
    expect(frame()).toBe('medium');
    expect(skip()).toBeInTheDocument();
  });

  it('is not drawn in a narrow layout, whose one button needs no way round it', () => {
    app({}, 500);
    expect(frame()).toBe('narrow');
    expect(screen.queryByRole('link', { name: 'skip to content' })).toBeNull();
  });

  it('is not drawn in a layout without views', () => {
    app({ groups: [] });
    expect(screen.queryByRole('link', { name: 'skip to content' })).toBeNull();
  });

  it('is left out where the frame around the layout already skips to this content', async () => {
    const user = userEvent.setup();
    app({ current: '/missing', skipLink: false });
    expect(screen.queryByRole('link', { name: 'skip to content' })).toBeNull();
    await user.tab();
    expect(link('missing')).toHaveFocus();
  });

  it('is in the page’s language', () => {
    layoutWidth = 1200;
    render(
      <Language lang="de">
        <AppLayout app="downloads" groups={GROUPS} current="/needs-attention">
          <p>3 Dinge brauchen Aufmerksamkeit.</p>
        </AppLayout>
      </Language>,
    );
    expect(screen.getByRole('link', { name: 'zum inhalt springen' })).toBeInTheDocument();
  });
});

describe('AppLayout: skip to content, with a skip link of the page’s own', () => {
  it('has exactly one of its own, drawn by the skip link component', () => {
    app({}, 1200);
    expect(document.querySelectorAll('.nc-applayout__skip')).toHaveLength(1);
    expect(document.querySelectorAll('.nc-skiplink')).toHaveLength(1);
    expect(skip()).toHaveClass('nc-skiplink', 'nc-applayout__skip');
  });

  it('keeps its own when the page places one in the content: two links, each to its own target', async () => {
    const user = userEvent.setup();
    layoutWidth = 1200;
    render(
      <AppLayout app="downloads" groups={GROUPS} current="/needs-attention">
        <SkipLink to="results">skip to results</SkipLink>
        <button>refresh</button>
        <div id="results">results</div>
      </AppLayout>,
    );
    expect(document.querySelectorAll('.nc-applayout__skip')).toHaveLength(1);
    expect(document.querySelectorAll('.nc-skiplink')).toHaveLength(2);
    await user.tab();
    expect(skip()).toHaveFocus();
    await user.click(screen.getByRole('link', { name: 'skip to results' }));
    expect(document.getElementById('results')).toHaveFocus();
  });
});
