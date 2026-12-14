import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SideNav, SideNavViews, type SideNavGroup, type SideNavProps, type SideNavView } from './SideNav';
import { KeepCase } from '../../lib/KeepCase';
import { Language } from '../../lib/language';
import type { NavigateHandler } from '../../lib/navigation';
import { expectNoAxeViolations } from '../../test/axe';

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

// the first view is marked for attention and has no label: a screen reader hears the words after its number.
const FIRST = 'needs attention 3 needs attention';

const link = (name: string | RegExp) => screen.getByRole('link', { name });
const nav = () => screen.getByRole('navigation', { name: 'views' });
const tip = () => document.querySelector<HTMLElement>('.nc-sidenav__tip');

function list(props: Partial<SideNavProps> = {}) {
  return render(<SideNav groups={GROUPS} current="/needs-attention" {...props} />);
}

describe('SideNav', () => {
  it('is a navigation landmark named views, each view a link to its own address', () => {
    list();
    expect(nav()).toContainElement(link('requests'));
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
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
    // the name is the link's text, and its icon is decoration.
    expect(link('requests')).toHaveTextContent('requests');
    expect(link('requests').querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(link('requests')).not.toHaveAttribute('title');
  });

  it('lists the views in their groups, in the order it is given them, each group a list named after it', () => {
    const { rerender } = list();
    const lists = screen.getAllByRole('list');
    expect(lists.map((ul) => ul.getAttribute('aria-labelledby')).map((id) => document.getElementById(id ?? '')?.textContent)).toEqual([
      'work',
      'find',
      'setup',
    ]);
    // the stylesheet takes the bullets, and with them the list for some screen readers: the role says it outright.
    for (const ul of lists) {
      expect(ul.tagName).toBe('UL');
      expect(ul).toHaveAttribute('role', 'list');
    }
    expect(within(screen.getByRole('list', { name: 'find' })).getAllByRole('link').map((a) => a.textContent)).toEqual(['search', 'discover']);
    expect(within(screen.getByRole('list', { name: 'work' })).getAllByRole('listitem')).toHaveLength(5);
    // it draws the groups it is given, whatever they are called and in whatever order.
    rerender(<SideNav groups={[SETUP, { name: 'reports', views: [view('usage')] }]} />);
    expect(screen.getAllByRole('list').map((ul) => ul.getAttribute('aria-labelledby')).map((id) => document.getElementById(id ?? '')?.textContent)).toEqual([
      'setup',
      'reports',
    ]);
  });

  it('keeps two groups with one name apart: each is a list of its own', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <SideNav
        groups={[
          { name: 'lists', views: [view('requests'), view('missing')] },
          { name: 'lists', views: [view('series')] },
        ]}
      />,
    );
    expect(screen.getAllByRole('list', { name: 'lists' })).toHaveLength(2);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['requests', 'missing', 'series']);
    // the first of the two goes: the other keeps its views.
    rerender(<SideNav groups={[{ name: 'lists', views: [] }, { name: 'lists', views: [view('series')] }]} />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['series']);
    // react was given no key twice.
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('draws nothing for a group without views: someone who may not change the setup has no setup group', () => {
    const { rerender } = list({ groups: [WORK, FIND, { name: 'setup', views: [] }] });
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.queryByText('setup')).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(7);
    rerender(<SideNav groups={[WORK, FIND]} current="/needs-attention" />);
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.queryByText('setup')).toBeNull();
  });

  it('renders nothing where there is no view at all', () => {
    const ref = { current: null as HTMLElement | null };
    const { container, rerender } = render(<SideNav ref={ref} groups={[]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<SideNav ref={ref} groups={[{ name: 'work', views: [] }, { name: 'setup', views: [] }]} current="/requests" />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(ref.current).toBeNull();
    // the first view brings the list.
    rerender(<SideNav ref={ref} groups={[{ name: 'work', views: [view('requests')] }]} />);
    expect(ref.current).toBe(nav());
  });

  it('marks the current view as the current page, and none where the app says none is', () => {
    const { rerender } = list();
    expect(link(/needs attention/)).toHaveAttribute('aria-current', 'page');
    expect(link(/needs attention/)).toHaveClass('nc-sidenav__view--current');
    expect(link('requests')).not.toHaveAttribute('aria-current');
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    // a view in another group is the current one as any other.
    rerender(<SideNav groups={GROUPS} current="/clients" />);
    expect(link('clients')).toHaveAttribute('aria-current', 'page');
    expect(document.querySelectorAll('.nc-sidenav__view--current')).toHaveLength(1);
    // a screen that belongs to none of the views.
    rerender(<SideNav groups={GROUPS} />);
    expect(document.querySelector('[aria-current]')).toBeNull();
    expect(document.querySelector('.nc-sidenav__view--current')).toBeNull();
    // an address that is none of the views' marks none either.
    rerender(<SideNav groups={GROUPS} current="/help" />);
    expect(document.querySelector('[aria-current]')).toBeNull();
  });

  it('puts the current view’s bar on its cell: one cell, the one that holds the current view, shrunk or not', () => {
    const { rerender } = list();
    const cells = () => Array.from(document.querySelectorAll('.nc-sidenav__cell--current'));
    expect(cells()).toHaveLength(1);
    expect(cells()[0].tagName).toBe('LI');
    expect(cells()[0]).toHaveClass('nc-sidenav__cell');
    expect(link(/needs attention/).parentElement).toBe(cells()[0]);
    rerender(<SideNav groups={GROUPS} current="/clients" shrunk />);
    expect(cells()).toHaveLength(1);
    expect(link('clients').parentElement).toBe(cells()[0]);
    rerender(<SideNav groups={GROUPS} current="/series" inside />);
    expect(link('series').parentElement).toBe(cells()[0]);
    rerender(<SideNav groups={GROUPS} />);
    expect(cells()).toHaveLength(0);
  });

  it('marks the view as current, not as the current page, on a screen inside it', () => {
    list({ current: '/series', inside: true });
    expect(link('series')).toHaveAttribute('aria-current', 'true');
    expect(link('series')).toHaveClass('nc-sidenav__view--current');
  });

  it('marks one view where two were given the same address: the first', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}); // react names the repeated key
    render(<SideNav groups={[{ name: 'work', views: [view('requests'), { ...view('again'), href: '/requests' }] }]} current="/requests" />);
    error.mockRestore();
    expect(link('requests')).toHaveAttribute('aria-current', 'page');
    expect(link('again')).not.toHaveAttribute('aria-current');
  });

  it('writes a number in the page’s language, as part of the view’s name', () => {
    render(
      <Language lang="de">
        <SideNav groups={[{ name: 'work', views: [view('missing', { count: 2500 }), view('requests', { count: 12 })] }]} />
      </Language>,
    );
    expect(link('missing 2.500').querySelector('.nc-sidenav__count')).toHaveTextContent('2.500');
    expect(link('requests 12')).toBeInTheDocument();
  });

  it('puts a real space between a name and its number, so the two are read as two words', () => {
    list();
    expect(link('on its way 12').textContent).toBe('on its way 12');
    expect(link('requests').textContent).toBe('requests');
  });

  it('writes a number with a thousands separator in English', () => {
    render(<SideNav groups={[{ name: 'work', views: [view('missing', { count: 2500 })] }]} />);
    expect(link('missing 2,500')).toBeInTheDocument();
  });

  it('turns a number to the warning colour only where the app says it means attention', () => {
    list();
    expect(link(FIRST)).toHaveClass('nc-sidenav__view--attention');
    expect(link(FIRST).querySelector('.nc-sidenav__count')).toHaveTextContent('3');
    expect(link('on its way 12')).not.toHaveClass('nc-sidenav__view--attention');
    expect(document.querySelectorAll('.nc-sidenav__view--attention')).toHaveLength(1);
  });

  it('draws nothing for zero and for no number, attention or not', () => {
    render(
      <SideNav
        groups={[
          { name: 'work', views: [view('requests'), view('missing', { count: 0 }), view('series', { count: 0, attention: true }), view('late', { count: -2 })] },
        ]}
      />,
    );
    expect(document.querySelector('.nc-sidenav__count')).toBeNull();
    expect(document.querySelector('.nc-sidenav__view--attention')).toBeNull();
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['requests', 'missing', 'series', 'late']);
  });

  it('says attention in words too, after the name and the number, where the view has no label', () => {
    render(
      <SideNav
        groups={[
          { name: 'work', views: [view('late', { count: 3, attention: true }), view('queued', { count: 12 })] },
          { name: 'setup', views: [view('clients', { attention: true }), view('sources', { attention: true, label: 'sources, needs setup' }), view('settings')] },
        ]}
      />,
    );
    // the colour is for the eye: the name carries the words, hidden from it.
    expect(link('late 3 needs attention')).toHaveClass('nc-sidenav__view--attention');
    expect(link('clients needs attention').querySelector('.nc-sr-only')).toHaveTextContent('needs attention');
    expect(link('clients needs attention').textContent).toBe('clients needs attention');
    // a label says it in the app's own words: the list adds none.
    expect(link('sources, needs setup').querySelector('.nc-sr-only')).toBeNull();
    // a number that doesn't mean attention, and a view without a mark, get no words.
    expect(link('queued 12').querySelector('.nc-sr-only')).toBeNull();
    expect(link('settings').querySelector('.nc-sr-only')).toBeNull();
    expect(document.querySelectorAll('.nc-sr-only')).toHaveLength(2);
  });

  it('says attention in the page’s language, and in words of the page’s own', () => {
    const groups = [{ name: 'setup', views: [view('clients', { attention: true })] }];
    const { rerender } = render(
      <Language lang="de">
        <SideNav groups={groups} />
      </Language>,
    );
    expect(link('clients erfordert aufmerksamkeit')).toBeInTheDocument();
    rerender(
      <Language words={{ sideNav: { attention: 'needs setup' } }}>
        <SideNav groups={groups} />
      </Language>,
    );
    expect(link('clients needs setup')).toBeInTheDocument();
  });

  it('says nothing of attention where a count of zero draws nothing', () => {
    render(<SideNav groups={[{ name: 'work', views: [view('late', { count: 0, attention: true })] }]} />);
    expect(link('late').textContent).toBe('late');
    expect(document.querySelector('.nc-sr-only')).toBeNull();
  });

  it('marks a view that needs attention without a number, and reads its label', () => {
    render(<SideNav groups={[{ name: 'setup', views: [view('clients', { attention: true, label: 'clients, needs setup' }), view('settings')] }]} />);
    const clients = link('clients, needs setup');
    expect(clients).toHaveClass('nc-sidenav__view--attention');
    const mark = clients.querySelector('.nc-sidenav__count');
    expect(mark).toHaveClass('nc-sidenav__count--mark');
    expect(mark).toBeEmptyDOMElement();
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(link('settings').querySelector('.nc-sidenav__count')).toBeNull();
  });

  it('lets a router take a press over, and leaves a press that opens the view elsewhere alone', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn<NavigateHandler>((e) => e.preventDefault());
    list({ onNavigate });
    await user.click(link('series'));
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate.mock.calls[0][1]).toBe('/series');
    // pressing the current view again reaches the router too.
    await user.click(link(/needs attention/));
    expect(onNavigate.mock.calls[1][1]).toBe('/needs-attention');
    onNavigate.mockClear();
    const stay = (e: Event) => e.preventDefault(); // jsdom can't open a link; the page keeps it from trying
    document.addEventListener('click', stay);
    fireEvent.click(link('series'), { ctrlKey: true });
    fireEvent.click(link('series'), { metaKey: true });
    fireEvent.click(link('series'), { shiftKey: true });
    fireEvent.click(link('series'), { altKey: true });
    fireEvent.click(link('series'), { button: 1 });
    document.removeEventListener('click', stay);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('leaves a press to the browser when it has no router, and when the router lets it pass', () => {
    // what the press looked like when it reached the page: prevented, or still the browser's to follow.
    const reached: boolean[] = [];
    const page = (e: Event) => {
      reached.push(e.defaultPrevented);
      e.preventDefault(); // jsdom can't open a link
    };
    document.addEventListener('click', page);
    const { rerender } = list();
    fireEvent.click(link('series'));
    rerender(<SideNav groups={GROUPS} onNavigate={() => undefined} />);
    fireEvent.click(link('series'));
    rerender(<SideNav groups={GROUPS} onNavigate={(e) => e.preventDefault()} />);
    fireEvent.click(link('series'));
    document.removeEventListener('click', page);
    expect(reached).toEqual([false, false, true]);
  });

  it('is one tab stop: on the current view, or on the first where none is current', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <>
        <SideNav groups={GROUPS} current="/missing" />
        <button type="button">refresh</button>
      </>,
    );
    await user.tab();
    expect(link('missing')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'refresh' })).toHaveFocus();
    rerender(
      <>
        <SideNav groups={GROUPS} />
        <button type="button">refresh</button>
      </>,
    );
    await user.tab({ shift: true });
    expect(link(/needs attention/)).toHaveFocus();
    expect(document.querySelectorAll('.nc-sidenav [tabindex="0"]')).toHaveLength(1);
  });

  it('moves with the up and down arrow keys, home and end, from one group into the next', async () => {
    const user = userEvent.setup();
    list({ current: '/series' });
    await user.tab();
    expect(link('series')).toHaveFocus();
    await user.keyboard('{ArrowDown}'); // the last view of work, then the first of find
    expect(link('search')).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(link('missing')).toHaveFocus();
    await user.keyboard('{End}');
    expect(link('settings')).toHaveFocus();
    await user.keyboard('{ArrowDown}'); // past the last, on at the first
    expect(link(/needs attention/)).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(link('settings')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(link(/needs attention/)).toHaveFocus();
    // the left and right arrow keys are not the list's.
    await user.keyboard('{ArrowRight}{ArrowLeft}');
    expect(link(/needs attention/)).toHaveFocus();
    // moving opens nothing: series is still the current view.
    expect(link('series')).toHaveAttribute('aria-current', 'page');
  });

  it('keeps the stop where the focus is, and gives it back to the current view once the focus leaves', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">search</button>
        <SideNav groups={GROUPS} current="/requests" />
      </>,
    );
    await user.tab();
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(link('series')).toHaveFocus();
    expect(link('series')).toHaveAttribute('tabindex', '0');
    expect(link('requests')).toHaveAttribute('tabindex', '-1');
    // shift+tab leaves the list in one press, however far the arrows went.
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'search' })).toHaveFocus();
    expect(link('requests')).toHaveAttribute('tabindex', '0');
  });

  it('takes its landmark’s name from the page’s language, and a label of its own first', () => {
    const { rerender } = render(
      <Language lang="de">
        <SideNav groups={GROUPS} />
      </Language>,
    );
    expect(screen.getByRole('navigation', { name: 'ansichten' })).toBeInTheDocument();
    rerender(<SideNav groups={GROUPS} label="downloads" />);
    expect(screen.getByRole('navigation', { name: 'downloads' })).toBeInTheDocument();
  });

  it('shares the word for its landmark with the rail and the tab bar', () => {
    render(
      <Language words={{ navigation: { views: 'places' } }}>
        <SideNav groups={GROUPS} />
      </Language>,
    );
    expect(screen.getByRole('navigation', { name: 'places' })).toBeInTheDocument();
  });

  describe('inside a frame that is the landmark already', () => {
    it('is the same list without a landmark of its own', async () => {
      const user = userEvent.setup();
      const onNavigate = vi.fn<NavigateHandler>((e) => e.preventDefault());
      const ref = { current: null as HTMLElement | null };
      render(
        <nav aria-label="views">
          <button type="button">downloads</button>
          <SideNavViews ref={ref} groups={GROUPS} current="/missing" onNavigate={onNavigate} />
        </nav>,
      );
      // one landmark: the frame's.
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
      expect(ref.current?.tagName).toBe('DIV');
      expect(ref.current).toHaveClass('nc-sidenav');
      expect(ref.current).not.toHaveAttribute('aria-label');
      expect(screen.getAllByRole('list')).toHaveLength(3);
      expect(link('missing')).toHaveAttribute('aria-current', 'page');
      // one tab stop, the arrow keys and the router, as in the list down the side.
      await user.tab();
      await user.tab();
      expect(link('missing')).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      expect(link('series')).toHaveFocus();
      await user.click(link('series'));
      expect(onNavigate.mock.calls[0][1]).toBe('/series');
    });

    it('renders nothing where there is no view', () => {
      const { container } = render(<SideNavViews groups={[{ name: 'work', views: [] }]} />);
      expect(container).toBeEmptyDOMElement();
    });

    it('has no axe violations', async () => {
      const { container } = render(
        <nav aria-label="views">
          <SideNavViews groups={GROUPS} current="/missing" />
        </nav>,
      );
      await expectNoAxeViolations(container);
    });
  });

  it('keeps a name’s own capitals only where the name is marked to keep them', () => {
    render(<SideNav groups={[{ name: 'find', views: [view('search'), { href: '/k', name: <KeepCase>Kiosk</KeepCase>, icon }] }]} />);
    expect(link('Kiosk').querySelector('.nc-keep-case')).toHaveTextContent('Kiosk');
    expect(link('search').querySelector('.nc-keep-case')).toBeNull();
  });

  it('gives its ref the landmark, and passes other attributes on to it', () => {
    const ref = { current: null as HTMLElement | null };
    render(<SideNav ref={ref} groups={GROUPS} id="views" className="app__views" />);
    expect(ref.current).toBe(nav());
    expect(ref.current).toHaveAttribute('id', 'views');
    expect(ref.current).toHaveClass('nc-sidenav', 'app__views');
    expect(ref.current).not.toHaveClass('nc-sidenav--shrunk');
  });

  describe('shrunk to its icons', () => {
    it('keeps every name, every group’s name and every number for a screen reader', () => {
      list({ shrunk: true });
      expect(nav()).toHaveClass('nc-sidenav--shrunk');
      // the same links under the same names, in the same lists: only the stylesheet takes the words from the eye.
      expect(link(FIRST)).toHaveAttribute('aria-current', 'page');
      expect(link('on its way 12')).toBeInTheDocument();
      expect(screen.getAllByRole('link')).toHaveLength(10);
      expect(screen.getByRole('list', { name: 'setup' })).toContainElement(link('search sources'));
      expect(link('requests')).not.toHaveAttribute('aria-label');
      expect(link('requests')).not.toHaveAttribute('title');
    });

    it('shows a view’s name beside its icon while the pointer rests on it', async () => {
      const user = userEvent.setup();
      list({ shrunk: true });
      expect(tip()).toBeNull();
      await user.hover(link('on its way 12'));
      expect(tip()).toHaveTextContent('on its way12');
      expect(tip()?.querySelector('.nc-sidenav__tip-count')).toHaveTextContent('12');
      // the link has its name already: the copy is for the eye, and outside the list that scrolls.
      expect(tip()).toHaveAttribute('aria-hidden', 'true');
      expect(tip()?.parentElement).toBe(document.body);
      await user.hover(link(FIRST));
      expect(tip()).toHaveTextContent('needs attention3');
      expect(tip()?.querySelector('.nc-sidenav__tip-count')).toHaveClass('nc-sidenav__tip-count--attention');
      await user.unhover(link(FIRST));
      expect(tip()).toBeNull();
    });

    it('shows the name on keyboard focus too, follows the arrow keys, and goes with esc and with the focus', async () => {
      const user = userEvent.setup();
      render(
        <>
          <SideNav groups={GROUPS} current="/requests" shrunk />
          <button type="button">refresh</button>
        </>,
      );
      await user.tab();
      expect(tip()).toHaveTextContent('requests');
      await user.keyboard('{ArrowDown}');
      expect(tip()).toHaveTextContent('missing');
      await user.keyboard('{Escape}');
      expect(tip()).toBeNull();
      expect(link('missing')).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      expect(tip()).toHaveTextContent('series');
      await user.tab();
      expect(tip()).toBeNull();
    });

    it('shows the focused view’s name again once the pointer has left another', async () => {
      const user = userEvent.setup();
      list({ shrunk: true, current: '/requests' });
      await user.tab();
      await user.hover(link('series'));
      expect(tip()).toHaveTextContent('series');
      await user.unhover(link('series'));
      expect(tip()).toHaveTextContent('requests');
    });

    it('keeps a shown name beside its row while the list scrolls, and takes it away once the row is out of the list', async () => {
      const user = userEvent.setup();
      list({ shrunk: true });
      const row = link('requests');
      const panel = document.querySelector('.nc-sidenav__panel') as HTMLElement;
      const at = (top: number) => ({ top, bottom: top + 36, left: 0, right: 48, width: 48, height: 36, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
      vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ ...at(0), bottom: 200, height: 200 });
      const where = vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(at(100));
      await user.hover(row);
      expect(tip()).toHaveStyle({ top: '118px', left: '48px' });
      // the list scrolls by 60: the name moves with its row.
      where.mockReturnValue(at(40));
      fireEvent.scroll(panel);
      expect(tip()).toHaveStyle({ top: '58px', left: '48px' });
      // the window changes, and the row with it.
      where.mockReturnValue(at(140));
      fireEvent(window, new Event('resize'));
      expect(tip()).toHaveStyle({ top: '158px' });
      // the row has scrolled out of the list.
      where.mockReturnValue(at(-60));
      fireEvent.scroll(document);
      expect(tip()).toBeNull();
    });

    it('listens to the window only while a name is shown, and lets go of it after', async () => {
      const user = userEvent.setup();
      const added = vi.spyOn(window, 'addEventListener');
      const removed = vi.spyOn(window, 'removeEventListener');
      // the listeners of one kind that were added and not removed again: the same function, in the same phase.
      const left = (type: string) => {
        const gone = removed.mock.calls.filter(([t]) => t === type).map(([, fn, phase]) => [fn, phase === true]);
        return added.mock.calls
          .filter(([t]) => t === type)
          .map(([, fn, phase]) => [fn, phase === true])
          .filter(([fn, phase]) => {
            const at = gone.findIndex(([f, p]) => f === fn && p === phase);
            if (at < 0) return true;
            gone.splice(at, 1);
            return false;
          });
      };
      const { unmount } = list({ shrunk: true });
      expect(left('scroll')).toHaveLength(0);
      expect(left('resize')).toHaveLength(0);
      await user.hover(link('requests'));
      // one of each, the scroll one in the capture phase: a list that scrolls is heard too.
      expect(left('scroll')).toHaveLength(1);
      expect(left('scroll')[0][1]).toBe(true);
      expect(left('resize')).toHaveLength(1);
      await user.hover(link('missing'));
      expect(left('scroll')).toHaveLength(1);
      expect(left('resize')).toHaveLength(1);
      await user.unhover(link('missing'));
      expect(tip()).toBeNull();
      expect(left('scroll')).toHaveLength(0);
      expect(left('resize')).toHaveLength(0);
      // and a list that goes while a name is shown takes its listeners with it.
      await user.hover(link('series'));
      expect(left('scroll')).toHaveLength(1);
      unmount();
      expect(left('scroll')).toHaveLength(0);
      expect(left('resize')).toHaveLength(0);
      expect(tip()).toBeNull();
    });

    it('shows a name on a focus the keyboard gave, not on one a press gave', async () => {
      const user = userEvent.setup();
      list({ shrunk: true, current: '/requests' });
      // a press on a view puts the focus there too: the name under the pointer is the pointer's, and goes with it.
      await user.click(link('series'));
      expect(link('series')).toHaveFocus();
      await user.unhover(link('series'));
      expect(tip()).toBeNull();
      // an arrow key moves the focus by script: that focus is the keyboard's.
      await user.keyboard('{ArrowUp}');
      expect(link('missing')).toHaveFocus();
      expect(tip()).toHaveTextContent('missing');
    });

    it('gives a name the room beside its row, to the window’s edge, and no more', async () => {
      const user = userEvent.setup();
      list({ shrunk: true });
      const row = link('requests');
      const at = (right: number) => ({ top: 100, bottom: 136, left: right - 48, right, width: 48, height: 36, x: right - 48, y: 100, toJSON: () => ({}) }) as DOMRect;
      const where = vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(at(748));
      // the row is in sight in its list.
      vi.spyOn(document.querySelector('.nc-sidenav__panel') as HTMLElement, 'getBoundingClientRect').mockReturnValue({ ...at(748), top: 0, bottom: 768, height: 768 });
      // a window 900 wide: 152 are left beside the list. the name's own gap and 8 to the edge come off that.
      const windowWidth = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(900);
      await user.hover(row);
      expect(tip()?.style.maxInlineSize.replace(/\s+/g, '')).toBe('min(15rem,152px-0.875rem)');
      // the window narrows: the room is measured again.
      windowWidth.mockReturnValue(820);
      fireEvent(window, new Event('resize'));
      expect(tip()?.style.maxInlineSize.replace(/\s+/g, '')).toBe('min(15rem,72px-0.875rem)');
      where.mockRestore();
    });

    it('keeps a name of several lines inside the window: it moves from its row’s middle by what it is out', async () => {
      const user = userEvent.setup();
      list({ shrunk: true });
      const row = link('requests');
      const at = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 48, width: 48, height, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
      const where = vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(at(2, 36));
      // the name is 60 high: around a middle at 20 it would start 10 above the window.
      const drawn = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        // the list fills the window; everything else has no box here.
        if (this.classList.contains('nc-sidenav__panel')) return at(0, 768);
        if (!this.classList.contains('nc-sidenav__tip')) return at(0, 0);
        const middle = parseFloat(this.style.top);
        return at(middle - 30, 60);
      });
      await user.hover(row);
      // 8 from the window's top: its middle at 38.
      expect(tip()).toHaveStyle({ top: '38px' });
      // near the window's foot (768 high here) it moves up: its foot 8 above it.
      where.mockReturnValue(at(740, 36));
      fireEvent.scroll(document);
      expect(tip()).toHaveStyle({ top: '730px' });
      // in the middle of the window it sits on its row's middle.
      where.mockReturnValue(at(300, 36));
      fireEvent.scroll(document);
      expect(tip()).toHaveStyle({ top: '318px' });
      drawn.mockRestore();
    });

    it('shows no name under a finger, and none on a screen made for touch', () => {
      const { unmount } = list({ shrunk: true });
      fireEvent.pointerEnter(link('requests'), { pointerType: 'touch' });
      expect(tip()).toBeNull();
      unmount();
      render(
        <div data-nc-screen="touch">
          <SideNav groups={GROUPS} shrunk />
        </div>,
      );
      fireEvent.pointerEnter(link('requests'), { pointerType: 'mouse' });
      expect(tip()).toBeNull();
    });

    it('shows no name beside a list that isn’t shrunk', async () => {
      const user = userEvent.setup();
      list();
      await user.hover(link('requests'));
      await user.tab();
      expect(tip()).toBeNull();
    });

    it('takes a shown name away when the list widens', async () => {
      const user = userEvent.setup();
      const { rerender } = list({ shrunk: true });
      await user.hover(link('requests'));
      expect(tip()).not.toBeNull();
      rerender(<SideNav groups={GROUPS} current="/needs-attention" />);
      expect(tip()).toBeNull();
      // and none comes back by itself when it shrinks again.
      rerender(<SideNav groups={GROUPS} current="/needs-attention" shrunk />);
      expect(tip()).toBeNull();
    });
  });

  it('has no axe violations with a current view, with numbers and with the three groups', async () => {
    const { container } = list();
    await expectNoAxeViolations(container);
  });

  it('has no axe violations where no view is current, on a screen inside a view, and without the setup group', async () => {
    const { container, rerender } = list({ current: undefined });
    await expectNoAxeViolations(container);
    rerender(<SideNav groups={GROUPS} current="/series" inside />);
    await expectNoAxeViolations(container);
    rerender(<SideNav groups={[WORK, FIND]} current="/search" />);
    await expectNoAxeViolations(container);
  });

  it('has no axe violations shrunk, and with a name shown', async () => {
    const user = userEvent.setup();
    const { container } = list({ shrunk: true });
    await expectNoAxeViolations(container);
    await user.hover(link('requests'));
    expect(tip()).not.toBeNull();
    await expectNoAxeViolations(document.body);
  });

  it('has no axe violations with a view that needs attention without a number', async () => {
    const { container } = render(
      <SideNav groups={[WORK, { name: 'setup', views: [view('clients', { attention: true, label: 'clients, needs setup' }), view('settings')] }]} />,
    );
    await expectNoAxeViolations(container);
  });

  it('has no axe violations on a screen made for touch, at its full width and shrunk', async () => {
    const { container, rerender } = render(
      <div data-nc-screen="touch">
        <SideNav groups={GROUPS} current="/requests" />
      </div>,
    );
    await expectNoAxeViolations(container);
    rerender(
      <div data-nc-screen="touch">
        <SideNav groups={GROUPS} current="/requests" shrunk />
      </div>,
    );
    await expectNoAxeViolations(container);
  });

  it('has no axe violations where it renders nothing', async () => {
    const { container } = render(<SideNav groups={[]} />);
    await expectNoAxeViolations(container);
  });
});
