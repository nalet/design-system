import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { FilterTabs, filterTabId, type FilterTab } from './FilterTabs';
import { Language } from '../../lib/language';
import { expectNoAxeViolations } from '../../test/axe';

const TABS: FilterTab[] = [
  { id: 'all', label: 'missing', count: 2500 },
  { id: 'way', label: 'on their way', count: 12, state: 'information' },
  { id: 'attention', label: 'needs attention', count: 3, state: 'error' },
];

function Harness({ onChange }: { onChange?: (id: string) => void }) {
  const [value, setValue] = React.useState('all');
  return (
    <>
      <FilterTabs
        tabs={TABS}
        value={value}
        onChange={(id) => {
          setValue(id);
          onChange?.(id);
        }}
        label="filter missing"
        panelId="panel"
        idPrefix="ft"
      />
      <div id="panel" role="tabpanel" aria-labelledby={filterTabId('ft', value)}>
        list
      </div>
    </>
  );
}

describe('FilterTabs', () => {
  it('is a tablist whose tabs name their count and control the panel', () => {
    render(<Harness />);
    expect(screen.getByRole('tablist', { name: 'filter missing' })).toBeInTheDocument();
    const tab = screen.getByRole('tab', { name: 'missing 2,500' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(tab).toHaveAttribute('aria-controls', 'panel');
    expect(screen.getByRole('tabpanel', { name: 'missing 2,500' })).toBeInTheDocument();
  });

  it('writes its counts the English way in English, as before', () => {
    render(<Harness />);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['missing 2,500', 'on their way 12', 'needs attention 3']);
  });

  it('writes its counts the German way inside a German part of the page', () => {
    render(
      <Language lang="de">
        <Harness />
      </Language>,
    );
    expect(screen.getByRole('tab', { name: 'missing 2.500' })).toBeInTheDocument();
    expect(screen.getByRole('tabpanel', { name: 'missing 2.500' })).toBeInTheDocument();
  });

  it('selects with click and with the arrow keys, one tab stop', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('tab', { name: /needs attention/ }));
    expect(onChange).toHaveBeenLastCalledWith('attention');
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /missing/ })).toHaveFocus();
    expect(screen.getByRole('tab', { name: /missing/ })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith('attention');
    expect(screen.getAllByRole('tab').filter((t) => t.tabIndex === 0)).toHaveLength(1);
  });

  describe('the tab stop', () => {
    const stops = (tabs: FilterTab[], value: string) => {
      render(<FilterTabs tabs={tabs} value={value} onChange={() => {}} label="filter" idPrefix="ts" />);
      return screen.getAllByRole('tab').map((t) => t.tabIndex);
    };

    it('is on the first tab when none is selected, and no tab is selected', () => {
      expect(stops(TABS, 'none')).toEqual([0, -1, -1]);
      expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false']);
    });

    it('is on the second tab when the first is disabled and none is selected', () => {
      expect(stops([{ ...TABS[0], disabled: true }, TABS[1], TABS[2]], 'none')).toEqual([-1, 0, -1]);
    });

    it('is on the first enabled tab when the selected tab is disabled', () => {
      expect(stops([TABS[0], { ...TABS[1], disabled: true }, TABS[2]], 'way')).toEqual([0, -1, -1]);
    });

    it('is on the selected tab when it is enabled, as before', () => {
      expect(stops(TABS, 'attention')).toEqual([-1, -1, 0]);
    });
  });

  describe('keeps the selected tab in view', () => {
    // jsdom has no layout: seven tabs of 100px in a row of 300px, and a scrollLeft that holds what it is given.
    const scrolled = new WeakMap<Element, number>();
    const spies: Array<{ mockRestore: () => void }> = [];
    const stub = (name: string, get: (el: HTMLElement) => number, set?: (el: HTMLElement, v: number) => void) => {
      const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name) ?? Object.getOwnPropertyDescriptor(Element.prototype, name);
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get() { return get(this as HTMLElement); }, set(v: number) { set?.(this as HTMLElement, v); } });
      spies.push({ mockRestore: () => (original ? Object.defineProperty(HTMLElement.prototype, name, original) : delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name]) });
    };
    const list = () => screen.getByRole('tablist');
    beforeEach(() => {
      stub('clientWidth', (el) => (el.getAttribute('role') === 'tablist' ? 300 : 0));
      stub('scrollWidth', (el) => (el.getAttribute('role') === 'tablist' ? 700 : 0));
      stub('offsetWidth', (el) => (el.getAttribute('role') === 'tab' ? 100 : 0));
      stub('offsetLeft', (el) => (el.getAttribute('role') === 'tab' ? Array.from(el.parentElement!.children).indexOf(el) * 100 : 0));
      stub('scrollLeft', (el) => scrolled.get(el) ?? 0, (el, v) => void scrolled.set(el, v));
    });
    afterEach(() => spies.splice(0).forEach((s) => s.mockRestore()));

    const SEVEN: FilterTab[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id, label: `tab ${id}`, count: 1 }));
    function Seven({ first }: { first: string }) {
      const [value, setValue] = React.useState(first);
      return (
        <>
          <button type="button" onClick={() => setValue('g')}>
            to the end
          </button>
          <button type="button" onClick={() => setValue('a')}>
            to the start
          </button>
          <FilterTabs tabs={SEVEN} value={value} onChange={setValue} label="seven" />
        </>
      );
    }
    const inView = (id: string) => {
      const tab = screen.getByRole('tab', { name: `tab ${id} 1` });
      const at = (list() as HTMLElement).scrollLeft;
      return tab.offsetLeft >= at && tab.offsetLeft + tab.offsetWidth <= at + 300;
    };

    it('scrolls the row on the first draw so a last active tab is whole inside the box, with the fade on the start', () => {
      render(<Seven first="g" />);
      expect(inView('g')).toBe(true);
      expect((list() as HTMLElement).scrollLeft).toBe(400);
      expect(list().parentElement).toHaveClass('nc-filtertabs--more-start');
      expect(list().parentElement).not.toHaveClass('nc-filtertabs--more-end');
    });

    it('follows a value that changes from outside, and keeps clear of the fade where more tabs are', async () => {
      const user = userEvent.setup();
      render(<Seven first="a" />);
      expect(list().parentElement).toHaveClass('nc-filtertabs--more-end');
      await user.click(screen.getByRole('button', { name: 'to the end' }));
      expect(inView('g')).toBe(true);
      expect(list().parentElement).toHaveClass('nc-filtertabs--more-start');
      await user.click(screen.getByRole('button', { name: 'to the start' }));
      expect(inView('a')).toBe(true);
      expect((list() as HTMLElement).scrollLeft).toBe(0);
      expect(list().parentElement).toHaveClass('nc-filtertabs--more-end');
      expect(list().parentElement).not.toHaveClass('nc-filtertabs--more-start');
    });

    it('keeps the tab clear of a fade that grows with the reader\'s text size', () => {
      const root = document.documentElement;
      const before = root.style.fontSize;
      root.style.fontSize = '32px';
      try {
        render(<Seven first="f" />);
        // tab f ends at 600 and more tabs follow: with a 96px fade (3rem at 32px) the row ends 96 beyond it, not 48.
        const at = (list() as HTMLElement).scrollLeft;
        expect(at + 300 - 600).toBe(96);
      } finally {
        root.style.fontSize = before;
      }
    });

    it('leaves the row where it is when the selected tab is already whole in view', () => {
      render(<Seven first="b" />);
      // tab b is at 100 to 200 in a box of 300, and more tabs follow: clear of the fade it needs 100 + 48 to the right.
      expect((list() as HTMLElement).scrollLeft).toBe(0);
    });

    it('does not move the row for a tab that stays in view when the selection changes', async () => {
      const user = userEvent.setup();
      render(<Seven first="a" />);
      await user.click(screen.getByRole('tab', { name: 'tab b 1' }));
      expect((list() as HTMLElement).scrollLeft).toBe(0);
    });

    it('brings the focused tab into view even when the page does not move the selection', async () => {
      const user = userEvent.setup();
      render(<FilterTabs tabs={SEVEN} value="a" onChange={() => undefined} label="seven" />);
      screen.getByRole('tab', { name: 'tab a 1' }).focus();
      await user.keyboard('{End}');
      expect(screen.getByRole('tab', { name: 'tab g 1' })).toHaveFocus();
      expect(inView('g')).toBe(true);
    });

    it('brings a tab reached with the end key into view', async () => {
      const user = userEvent.setup();
      render(<Seven first="a" />);
      await user.click(screen.getByRole('tab', { name: 'tab a 1' }));
      await user.keyboard('{End}');
      expect(screen.getByRole('tab', { name: 'tab g 1' })).toHaveFocus();
      expect(inView('g')).toBe(true);
    });
  });

  it('has no axe violations', async () => {
    const { container } = render(<Harness />);
    await expectNoAxeViolations(container);
  });
});
