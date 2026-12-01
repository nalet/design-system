import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SideNav, type SideNavGroup, type SideNavProps, type SideNavView } from './SideNav';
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

const link = (name: string | RegExp) => screen.getByRole('link', { name });
const nav = () => screen.getByRole('navigation', { name: 'views' });
const tip = () => document.querySelector('.nc-sidenav__tip');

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
    expect(within(screen.getByRole('list', { name: 'find' })).getAllByRole('link').map((a) => a.textContent)).toEqual(['search', 'discover']);
    expect(within(screen.getByRole('list', { name: 'work' })).getAllByRole('listitem')).toHaveLength(5);
    // it draws the groups it is given, whatever they are called and in whatever order.
    rerender(<SideNav groups={[SETUP, { name: 'reports', views: [view('usage')] }]} />);
    expect(screen.getAllByRole('list').map((ul) => ul.getAttribute('aria-labelledby')).map((id) => document.getElementById(id ?? '')?.textContent)).toEqual([
      'setup',
      'reports',
    ]);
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

  it('writes a number with a thousands separator in English', () => {
    render(<SideNav groups={[{ name: 'work', views: [view('missing', { count: 2500 })] }]} />);
    expect(link('missing 2,500')).toBeInTheDocument();
  });

  it('turns a number to the warning colour only where the app says it means attention', () => {
    list();
    expect(link('needs attention 3')).toHaveClass('nc-sidenav__view--attention');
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
      expect(link('needs attention 3')).toHaveAttribute('aria-current', 'page');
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
      await user.hover(link('needs attention 3'));
      expect(tip()).toHaveTextContent('needs attention3');
      expect(tip()?.querySelector('.nc-sidenav__tip-count')).toHaveClass('nc-sidenav__tip-count--attention');
      await user.unhover(link('needs attention 3'));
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
