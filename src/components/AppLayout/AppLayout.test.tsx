import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppLayout, type AppLayoutProps } from './AppLayout';
import type { SideNavGroup, SideNavView } from '../SideNav/SideNav';
import { KeepCase } from '../../lib/KeepCase';
import { Language } from '../../lib/language';
import type { NavigateHandler } from '../../lib/navigation';
import { expectNoAxeViolations } from '../../test/axe';

// jsdom measures nothing: a stand-in ResizeObserver says how wide the layout is.
let layoutWidth = 1200;
const observers = new Set<FakeResizeObserver>();
class FakeResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {
    observers.add(this);
  }
  observe() {
    this.report();
  }
  unobserve() {}
  disconnect() {}
  report() {
    this.callback([{ contentRect: { width: layoutWidth } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}
function resizeTo(width: number) {
  layoutWidth = width;
  act(() => observers.forEach((o) => o.report()));
}

beforeEach(() => {
  layoutWidth = 1200;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  observers.clear();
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

const link = (name: string | RegExp) => screen.getByRole('link', { name });
const nav = () => screen.getByRole('navigation', { name: 'views' });
const toggle = () => screen.getByRole('button', { name: /^downloads/ });
const root = () => document.querySelector('.nc-applayout') as HTMLElement;

function app(props: Partial<AppLayoutProps> = {}, width = 1200) {
  layoutWidth = width;
  return render(
    <AppLayout app="downloads" groups={GROUPS} current="/needs-attention" {...props}>
      <button type="button">refresh</button>
      <p>3 things need attention.</p>
    </AppLayout>,
  );
}

describe('AppLayout', () => {
  describe('a wide layout', () => {
    it('lists the views down the side with their names, beside the app’s content', () => {
      app();
      expect(root()).toHaveClass('nc-applayout--wide');
      expect(nav()).toHaveClass('nc-sidenav', 'nc-applayout__nav');
      expect(nav()).not.toHaveClass('nc-sidenav--shrunk');
      expect(within(nav()).getAllByRole('link')).toHaveLength(10);
      expect(link('needs attention 3')).toHaveAttribute('aria-current', 'page');
      // the content comes after the list, and holds what the app gave.
      const content = document.querySelector('.nc-applayout__content') as HTMLElement;
      expect(content).toContainElement(screen.getByRole('button', { name: 'refresh' }));
      expect(nav().compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(root().children).toHaveLength(2);
    });

    it('has no button for the views, and draws no top bar and no main landmark of its own', () => {
      app();
      expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['refresh']);
      expect(document.querySelector('.nc-applayout__bar')).toBeNull();
      expect(document.querySelector('.nc-applayout__menu')).toBeNull();
      expect(screen.queryByRole('banner')).toBeNull();
      expect(screen.queryByRole('main')).toBeNull();
      expect(document.querySelector('header')).toBeNull();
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

    it('is one tab stop before the content', async () => {
      const user = userEvent.setup();
      app({ current: '/missing' });
      await user.tab();
      expect(link('missing')).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      expect(link('series')).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
    });
  });

  describe('its width', () => {
    it('is its own: from 840 the names, from 600 the icons, under 600 no list', () => {
      app();
      const frame = () => root().className.match(/nc-applayout--(\w+)/)?.[1];
      expect(frame()).toBe('wide');
      resizeTo(840);
      expect(frame()).toBe('wide');
      expect(nav()).not.toHaveClass('nc-sidenav--shrunk');
      resizeTo(839);
      expect(frame()).toBe('medium');
      expect(nav()).toHaveClass('nc-sidenav--shrunk');
      resizeTo(600);
      expect(frame()).toBe('medium');
      expect(nav()).toHaveClass('nc-sidenav--shrunk');
      resizeTo(599);
      expect(frame()).toBe('narrow');
      expect(screen.queryByRole('navigation')).toBeNull();
      expect(toggle()).toBeInTheDocument();
      resizeTo(1440);
      expect(frame()).toBe('wide');
      expect(screen.queryByRole('button', { name: /^downloads/ })).toBeNull();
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
      expect(link('needs attention 3')).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('list', { name: 'setup' })).toContainElement(link('clients'));
      expect(document.querySelector('.nc-applayout__bar')).toBeNull();
    });

    it('draws both the list and the button until it has measured itself: the stylesheet shows one of them', () => {
      vi.unstubAllGlobals(); // nothing can measure
      app();
      expect(root()).toHaveClass('nc-applayout--unmeasured');
      expect(nav()).not.toHaveClass('nc-sidenav--shrunk');
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(document.querySelector('.nc-applayout__bar')).not.toBeNull();
      // pressing the button opens nothing before the layout knows it is narrow.
      fireEvent.click(toggle());
      expect(document.querySelector('.nc-applayout__menu')).toBeNull();
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
    });
  });

  describe('a narrow layout', () => {
    it('has no list down the side: a button names the app and the current view', () => {
      app({}, 390);
      expect(root()).toHaveClass('nc-applayout--narrow');
      expect(screen.queryByRole('navigation')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
      expect(toggle()).toHaveAccessibleName('downloads needs attention');
      expect(toggle()).toHaveTextContent('downloads / needs attention');
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(toggle()).not.toHaveAttribute('aria-controls');
      expect(toggle()).toHaveAttribute('type', 'button');
      // the button comes before the content.
      const content = document.querySelector('.nc-applayout__content') as HTMLElement;
      expect(toggle().compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('names the app alone where no view is current', () => {
      app({ current: undefined }, 390);
      expect(toggle()).toHaveAccessibleName('downloads');
      expect(document.querySelector('.nc-applayout__slash')).toBeNull();
    });

    it('keeps the capitals of a name that is marked to keep them', () => {
      render(
        <AppLayout app={<KeepCase>Kiosk</KeepCase>} groups={GROUPS} current="/requests">
          <p>content</p>
        </AppLayout>,
      );
      resizeTo(390);
      expect(screen.getByRole('button', { name: 'Kiosk requests' }).querySelector('.nc-keep-case')).toHaveTextContent('Kiosk');
    });

    it('opens the same groups and views from the button, the current one marked, with the focus on it', async () => {
      const user = userEvent.setup();
      app({ current: '/missing' }, 390);
      await user.click(toggle());
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      const menu = document.getElementById(toggle().getAttribute('aria-controls') ?? '') as HTMLElement;
      expect(menu).toHaveClass('nc-applayout__menu');
      expect(menu).toContainElement(nav());
      expect(nav()).not.toHaveClass('nc-sidenav--shrunk');
      expect(screen.getAllByRole('list').map((ul) => ul.getAttribute('aria-labelledby')).map((id) => document.getElementById(id ?? '')?.textContent)).toEqual([
        'work',
        'find',
        'setup',
      ]);
      expect(within(nav()).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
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
      expect(link('needs attention 3')).toHaveClass('nc-sidenav__view--attention');
      expect(link('missing')).toHaveAttribute('aria-current', 'page');
      expect(link('missing')).toHaveFocus();
      // the menu stands between the button and the content.
      const content = document.querySelector('.nc-applayout__content') as HTMLElement;
      expect(toggle().compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(menu.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('puts the focus on the first view where none is current, and moves with the arrow keys', async () => {
      const user = userEvent.setup();
      app({ current: undefined }, 390);
      toggle().focus();
      await user.keyboard('{Enter}');
      expect(link('needs attention 3')).toHaveFocus();
      await user.keyboard('{ArrowDown}{ArrowDown}');
      expect(link('requests')).toHaveFocus();
      await user.keyboard('{End}');
      expect(link('settings')).toHaveFocus();
    });

    it('opens with the down arrow key too', async () => {
      const user = userEvent.setup();
      app({}, 390);
      toggle().focus();
      await user.keyboard('{ArrowDown}');
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      expect(link('needs attention 3')).toHaveFocus();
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
      expect(screen.queryByRole('navigation')).toBeNull();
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
      expect(screen.queryByRole('navigation')).toBeNull();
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
      expect(nav()).toBeInTheDocument();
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
      expect(screen.queryByRole('navigation')).toBeNull();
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

    it('closes with a press outside, and leaves the focus where the press put it', async () => {
      const user = userEvent.setup();
      app({}, 390);
      await user.click(toggle());
      expect(nav()).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'refresh' }));
      expect(screen.queryByRole('navigation')).toBeNull();
      expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
      // a press on plain content closes them too.
      await user.click(toggle());
      fireEvent.pointerDown(screen.getByText('3 things need attention.'));
      expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('stays open for a press inside the list, and closes with a second press on the button', async () => {
      const user = userEvent.setup();
      app({}, 390);
      await user.click(toggle());
      fireEvent.pointerDown(screen.getByText('find'));
      expect(nav()).toBeInTheDocument();
      await user.click(toggle());
      expect(screen.queryByRole('navigation')).toBeNull();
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
      expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('can be open on the first render, and leaves the focus where it is', () => {
      app({ defaultMenuOpen: true }, 390);
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      expect(nav()).toBeInTheDocument();
      expect(document.body).toHaveFocus();
    });

    it('closes the views when the layout grows past a phone’s width, and they stay closed', () => {
      const onMenuOpenChange = vi.fn();
      app({ defaultMenuOpen: true, onMenuOpenChange }, 390);
      expect(document.querySelector('.nc-applayout__menu')).not.toBeNull();
      resizeTo(900);
      expect(document.querySelector('.nc-applayout__menu')).toBeNull();
      expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
      resizeTo(390);
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(document.querySelector('.nc-applayout__menu')).toBeNull();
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

  it('makes the content a named tab stop while it scrolls, so the keyboard can scroll it', () => {
    app();
    const content = document.querySelector('.nc-applayout__content') as HTMLElement;
    expect(content).not.toHaveAttribute('tabindex');
    expect(content).not.toHaveAttribute('role');
    vi.spyOn(content, 'scrollHeight', 'get').mockReturnValue(1600);
    vi.spyOn(content, 'clientHeight', 'get').mockReturnValue(480);
    resizeTo(1200);
    expect(screen.getByRole('region', { name: 'content' })).toBe(content);
    expect(content).toHaveAttribute('tabindex', '0');
    vi.spyOn(content, 'scrollHeight', 'get').mockReturnValue(480);
    resizeTo(1200);
    expect(content).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('takes the names it brings from the page’s language, and a name for the landmark first', () => {
    const { rerender } = render(
      <Language lang="de">
        <AppLayout app="downloads" groups={GROUPS}>
          <p>Inhalt</p>
        </AppLayout>
      </Language>,
    );
    expect(screen.getByRole('navigation', { name: 'ansichten' })).toBeInTheDocument();
    const content = document.querySelector('.nc-applayout__content') as HTMLElement;
    vi.spyOn(content, 'scrollHeight', 'get').mockReturnValue(1600);
    vi.spyOn(content, 'clientHeight', 'get').mockReturnValue(480);
    resizeTo(1200);
    expect(screen.getByRole('region', { name: 'inhalt' })).toBeInTheDocument();
    rerender(
      <AppLayout app="downloads" groups={GROUPS} navLabel="downloads">
        <p>content</p>
      </AppLayout>,
    );
    expect(screen.getByRole('navigation', { name: 'downloads' })).toBeInTheDocument();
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
    expect(nav()).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('has no axe violations where no view is current, narrow and wide', async () => {
    const { container } = app({ current: undefined }, 390);
    await expectNoAxeViolations(container);
    resizeTo(1200);
    await expectNoAxeViolations(container);
  });

  it('has no axe violations while its content scrolls', async () => {
    const { container } = app();
    const content = document.querySelector('.nc-applayout__content') as HTMLElement;
    vi.spyOn(content, 'scrollHeight', 'get').mockReturnValue(1600);
    vi.spyOn(content, 'clientHeight', 'get').mockReturnValue(480);
    resizeTo(1200);
    expect(screen.getByRole('region', { name: 'content' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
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
    expect(nav()).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
