import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpacesBar, type SpacesBarItem } from './SpacesBar';
import { KeepCase } from '../../lib/KeepCase';
import { Language } from '../../lib/language';
import type { NavigateHandler } from '../../lib/navigation';
import { expectNoAxeViolations } from '../../test/axe';

// jsdom measures nothing: a stand-in ResizeObserver says how wide the bar is.
let barWidth = 1200;
const observers = new Set<FakeResizeObserver>();
class FakeResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {
    observers.add(this);
  }
  observe() {
    this.report();
  }
  unobserve() {}
  disconnect() {
    observers.delete(this);
  }
  report() {
    this.callback([{ contentRect: { width: barWidth } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}
function resizeTo(width: number) {
  barWidth = width;
  act(() => observers.forEach((o) => o.report()));
}

beforeEach(() => {
  barWidth = 1200;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  observers.clear();
});

const space = (name: string): SpacesBarItem => ({ href: `/${name}`, name });
const SPACES = ['apps', 'manage', 'settings'].map(space);
const FIVE = ['apps', 'reports', 'manage', 'people', 'settings'].map(space);

const link = (name: string) => screen.getByRole('link', { name });
const bar = () => screen.getByRole('navigation', { name: 'spaces' });

describe('SpacesBar', () => {
  it('is a navigation landmark named spaces, each space a link to its own address', () => {
    render(<SpacesBar spaces={SPACES} current="/manage" />);
    expect(bar()).toContainElement(link('manage'));
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/apps', '/manage', '/settings']);
    expect(link('manage')).toHaveTextContent('manage');
  });

  it('marks the current space as the current page, and none where none is current', () => {
    const { rerender } = render(<SpacesBar spaces={SPACES} current="/manage" />);
    expect(link('manage')).toHaveAttribute('aria-current', 'page');
    expect(link('manage')).toHaveClass('nc-spacesbar__space--current');
    expect(link('apps')).not.toHaveAttribute('aria-current');
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    // while the search holds words, the page shows tiles from every space.
    rerender(<SpacesBar spaces={SPACES} />);
    expect(document.querySelector('[aria-current]')).toBeNull();
    expect(document.querySelector('.nc-spacesbar__space--current')).toBeNull();
    // an address that is none of the spaces' marks none either.
    rerender(<SpacesBar spaces={SPACES} current="/logs" />);
    expect(document.querySelector('[aria-current]')).toBeNull();
  });

  it('marks one space where two were given the same address: the first', () => {
    const twice = [
      { href: '/apps', name: 'apps' },
      { href: '/apps', name: 'again' },
      { href: '/settings', name: 'settings' },
    ];
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}); // react names the repeated key
    render(<SpacesBar spaces={twice} current="/apps" />);
    error.mockRestore();
    expect(link('apps')).toHaveAttribute('aria-current', 'page');
    expect(link('again')).not.toHaveAttribute('aria-current');
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
  });

  it('renders nothing for one space, and for none', () => {
    const { container, rerender } = render(<SpacesBar spaces={[space('apps')]} current="/apps" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<SpacesBar spaces={[]} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('navigation')).toBeNull();
    // the second space a person may open brings the bar.
    rerender(<SpacesBar spaces={SPACES.slice(0, 2)} current="/apps" />);
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('shows the spaces it is given, in their order', () => {
    render(<SpacesBar spaces={[space('settings'), space('apps')]} current="/apps" />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['settings', 'apps']);
  });

  it('makes each space a tab stop of its own, and leaves the arrow keys alone', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">search</button>
        <SpacesBar spaces={SPACES} current="/manage" />
      </>,
    );
    await user.tab();
    await user.tab();
    expect(link('apps')).toHaveFocus();
    await user.tab();
    expect(link('manage')).toHaveFocus();
    // it is a row of links: the arrow keys, home and end move nothing.
    await user.keyboard('{ArrowRight}{ArrowLeft}{End}{Home}');
    expect(link('manage')).toHaveFocus();
    await user.tab();
    expect(link('settings')).toHaveFocus();
    await user.tab({ shift: true });
    expect(link('manage')).toHaveFocus();
    expect(document.querySelector('.nc-spacesbar [tabindex]')).toBeNull();
  });

  it('lets a router take a press over, and leaves a press that opens the space elsewhere alone', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn<NavigateHandler>((e) => e.preventDefault());
    render(<SpacesBar spaces={SPACES} current="/apps" onNavigate={onNavigate} />);
    await user.click(link('manage'));
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate.mock.calls[0][1]).toBe('/manage');
    // pressing the current space again reaches the router too.
    await user.click(link('apps'));
    expect(onNavigate.mock.calls[1][1]).toBe('/apps');
    onNavigate.mockClear();
    const stay = (e: Event) => e.preventDefault(); // jsdom can't open a link; the page keeps it from trying
    document.addEventListener('click', stay);
    fireEvent.click(link('manage'), { ctrlKey: true });
    fireEvent.click(link('manage'), { metaKey: true });
    fireEvent.click(link('manage'), { shiftKey: true });
    fireEvent.click(link('manage'), { button: 1 });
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
    const { rerender } = render(<SpacesBar spaces={SPACES} current="/apps" />);
    fireEvent.click(link('manage'));
    rerender(<SpacesBar spaces={SPACES} current="/apps" onNavigate={() => undefined} />);
    fireEvent.click(link('manage'));
    rerender(<SpacesBar spaces={SPACES} current="/apps" onNavigate={(e) => e.preventDefault()} />);
    fireEvent.click(link('manage'));
    document.removeEventListener('click', page);
    expect(reached).toEqual([false, false, true]);
  });

  it('takes its landmark’s name from the page’s language, and a label of its own first', () => {
    const { rerender } = render(
      <Language lang="de">
        <SpacesBar spaces={SPACES} />
      </Language>,
    );
    expect(screen.getByRole('navigation', { name: 'bereiche' })).toBeInTheDocument();
    rerender(<SpacesBar spaces={SPACES} label="places" />);
    expect(screen.getByRole('navigation', { name: 'places' })).toBeInTheDocument();
  });

  it('keeps a name’s own capitals only where the name is marked to keep them', () => {
    render(<SpacesBar spaces={[space('apps'), { href: '/k', name: <KeepCase>Kiosk</KeepCase> }]} current="/k" />);
    expect(link('Kiosk').querySelector('.nc-keep-case')).toHaveTextContent('Kiosk');
    expect(link('apps').querySelector('.nc-keep-case')).toBeNull();
  });

  describe('its width', () => {
    it('is its own: under 600 the spaces share it, from 600 each is as wide as its name', () => {
      render(<SpacesBar spaces={FIVE} current="/apps" />);
      expect(bar()).not.toHaveClass('nc-spacesbar--narrow');
      resizeTo(599);
      expect(bar()).toHaveClass('nc-spacesbar--narrow');
      resizeTo(600);
      expect(bar()).not.toHaveClass('nc-spacesbar--narrow');
      resizeTo(390);
      expect(bar()).toHaveClass('nc-spacesbar--narrow');
    });

    it('is measured from the moment the bar appears', () => {
      barWidth = 390;
      const { rerender } = render(<SpacesBar spaces={[space('apps')]} current="/apps" />);
      expect(observers.size).toBe(0);
      rerender(<SpacesBar spaces={SPACES} current="/apps" />);
      expect(bar()).toHaveClass('nc-spacesbar--narrow');
    });

    it('is taken as wide where nothing can measure it', () => {
      vi.unstubAllGlobals();
      render(<SpacesBar spaces={SPACES} current="/apps" />);
      expect(bar()).not.toHaveClass('nc-spacesbar--narrow');
    });
  });

  it('gives its ref the landmark, and passes other attributes on to it', () => {
    const ref = { current: null as HTMLElement | null };
    render(<SpacesBar ref={ref} spaces={SPACES} id="spaces" className="shell__spaces" />);
    expect(ref.current).toBe(bar());
    expect(ref.current).toHaveAttribute('id', 'spaces');
    expect(ref.current).toHaveClass('nc-spacesbar', 'shell__spaces');
  });

  it('warns about a sixth space', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<SpacesBar spaces={[...FIVE, space('logs')]} />);
    expect(warn).toHaveBeenCalledWith('SpacesBar: 6 spaces; a bar of spaces holds up to five.');
    warn.mockClear();
    render(<SpacesBar spaces={FIVE} />);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('has no axe violations with a current space, with two and with five', async () => {
    const { container, rerender } = render(<SpacesBar spaces={SPACES} current="/manage" />);
    await expectNoAxeViolations(container);
    rerender(<SpacesBar spaces={SPACES.slice(0, 2)} current="/apps" />);
    await expectNoAxeViolations(container);
    rerender(<SpacesBar spaces={FIVE} current="/people" />);
    await expectNoAxeViolations(container);
  });

  it('has no axe violations where no space is current', async () => {
    const { container } = render(<SpacesBar spaces={SPACES} />);
    await expectNoAxeViolations(container);
  });

  it('has no axe violations in a narrow bar', async () => {
    const { container } = render(<SpacesBar spaces={FIVE} current="/apps" />);
    resizeTo(390);
    expect(bar()).toHaveClass('nc-spacesbar--narrow');
    await expectNoAxeViolations(container);
  });

  it('has no axe violations on a screen made for touch', async () => {
    const { container } = render(
      <div data-nc-screen="touch">
        <SpacesBar spaces={SPACES} current="/manage" />
      </div>,
    );
    await expectNoAxeViolations(container);
  });

  it('has no axe violations where it renders nothing', async () => {
    const { container } = render(<SpacesBar spaces={[space('apps')]} current="/apps" />);
    await expectNoAxeViolations(container);
  });
});
