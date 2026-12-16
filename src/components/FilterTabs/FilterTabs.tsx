import * as React from 'react';
import { cx } from '../../lib/cx';
import { formatCount, useLanguage } from '../../lib/language';
import type { State } from '../../lib/StateGlyph';
import './FilterTabs.css';

export interface FilterTab {
  id: string;
  /** What the tab keeps, lowercase: "needs attention". */
  label: string;
  /** How many items the tab keeps, written in the page's language. Omit when unknown. */
  count?: number;
  /**
   * The count's meaning, when it carries one: error for "needs attention",
   * warning for "can't be checked". Neutral (plain) by default.
   */
  state?: State;
  disabled?: boolean;
}

export interface FilterTabsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  tabs: FilterTab[];
  /** The selected tab's ID (controlled). */
  value: string;
  onChange: (id: string) => void;
  /** The tablist's accessible name ("filter missing by state"). */
  label: string;
  /** The ID of the region the tabs filter; every tab points at it with aria-controls. */
  panelId?: string;
  /** Prefix for the tabs' IDs, so the panel can be labelled by the selected one: `${idPrefix}-${tab.id}`. */
  idPrefix?: string;
}

/** The ID a FilterTabs tab gets, for aria-labelledby on its panel. */
export function filterTabId(idPrefix: string, tabId: string): string {
  return `${idPrefix}-${tabId}`;
}

// the width of the fade on a cut edge: 3rem in the css, so 3 times the root font size; 48 when that can't be read.
function fadeWidth(list: HTMLElement): number {
  const root = list.ownerDocument.documentElement;
  const size = parseFloat(list.ownerDocument.defaultView?.getComputedStyle(root).fontSize ?? '');
  return Number.isFinite(size) && size > 0 ? size * 3 : 48;
}

/**
 * Scrolls the row, and only the row, so the tab is whole and clear of the fade.
 * Worked out from the geometry rather than scrollIntoView, which would move the
 * page and every scrolling ancestor too. Does nothing when the tab is already in
 * view, and in a right-to-left row, where scrollLeft counts from the other end.
 */
function revealTab(list: HTMLElement, tab: HTMLElement | null | undefined, glide: boolean) {
  if (!tab || list.ownerDocument.defaultView?.getComputedStyle(list).direction === 'rtl') return;
  const room = list.clientWidth;
  const left = tab.offsetLeft;
  const right = left + tab.offsetWidth;
  // keep clear of the fade only on an edge where more tabs are.
  const fade = fadeWidth(list);
  const clearStart = left > 0 ? fade : 0;
  const clearEnd = right < list.scrollWidth - 1 ? fade : 0;
  let target = list.scrollLeft;
  if (right + clearEnd > target + room) target = right + clearEnd - room;
  // the start wins when the tab is wider than the room.
  if (left - clearStart < target) target = left - clearStart;
  target = Math.max(0, Math.min(target, list.scrollWidth - room));
  if (Math.abs(target - list.scrollLeft) < 1) return;
  const still = !glide || !!list.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!still && typeof list.scrollTo === 'function') list.scrollTo({ left: target, behavior: 'smooth' });
  else list.scrollLeft = target;
}

const selectedTab = (list: HTMLElement) => list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');

/**
 * FilterTabs — key figures that filter one list: each tab is a count over a
 * label ("3" over "needs attention"); choosing a tab filters the list below it. A
 * tablist with automatic activation — arrow keys move and select, home and end
 * jump — and one tab stop.
 */
export const FilterTabs = React.forwardRef<HTMLDivElement, FilterTabsProps>(function FilterTabs(
  { tabs, value, onChange, label, panelId, idPrefix, className, ...rest },
  ref,
) {
  const { lang } = useLanguage();
  const fallbackPrefix = React.useId();
  const prefix = idPrefix ?? fallbackPrefix;
  const listRef = React.useRef<HTMLDivElement>(null);
  // when the row is wider than its room it scrolls; a fade on the cut edge says so.
  const [more, setMore] = React.useState({ start: false, end: false });
  const measure = React.useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const start = el.scrollLeft > 1;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setMore((m) => (m.start === start && m.end === end ? m : { start, end }));
  }, []);
  // the selected tab is kept in view: at once on the first draw, with a glide
  // after that (none when reduced motion is asked for). a scroll the component
  // makes itself is measured at once; jsdom sends no scroll event.
  const drawn = React.useRef(false);
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    revealTab(el, selectedTab(el), drawn.current);
    drawn.current = true;
    measure();
  }, [value, tabs.length, measure]);
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = measure;
    // a new width can push the selected tab out of sight: bring it back (no move if it is in view).
    const resized = () => {
      revealTab(el, selectedTab(el), false);
      update();
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resized);
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro?.disconnect();
    };
  }, [tabs.length, measure]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const enabled = tabs.filter((t) => !t.disabled);
    const idx = enabled.findIndex((t) => t.id === value);
    let next: FilterTab | undefined;
    if (e.key === 'ArrowRight') next = enabled[idx < 0 ? 0 : (idx + 1) % enabled.length];
    else if (e.key === 'ArrowLeft') next = enabled[idx < 0 ? enabled.length - 1 : (idx - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') next = enabled[0];
    else if (e.key === 'End') next = enabled[enabled.length - 1];
    if (!next) return;
    e.preventDefault();
    onChange(next.id);
    // by id, not a selector: react's generated ids hold characters a selector would need escaped.
    const el = listRef.current?.ownerDocument.getElementById(filterTabId(prefix, next.id));
    // the row brings the tab into view itself, so the page stays where it is.
    el?.focus({ preventScroll: true });
    if (listRef.current) revealTab(listRef.current, el, true);
  };

  // the tab stop: the selected tab when it can be used, otherwise the first tab that can.
  const stopTab = tabs.find((t) => t.id === value && !t.disabled) ?? tabs.find((t) => !t.disabled);

  return (
    <div
      ref={ref}
      className={cx(
        'nc-filtertabs',
        more.start && 'nc-filtertabs--more-start',
        more.end && 'nc-filtertabs--more-end',
        className,
      )}
      {...rest}
    >
      <div ref={listRef} className="nc-filtertabs__list" role="tablist" aria-label={label}>
        {tabs.map((t) => {
          const selected = t.id === value;
          return (
            <button
              key={t.id}
              id={filterTabId(prefix, t.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={t === stopTab ? 0 : -1}
              disabled={t.disabled}
              className={cx(
                'nc-filtertabs__tab',
                selected && 'nc-filtertabs__tab--selected',
                t.state && `nc-filtertabs__tab--${t.state}`,
              )}
              onClick={() => onChange(t.id)}
              onKeyDown={onKeyDown}
            >
              <span className="nc-filtertabs__label">{t.label}</span>
              {/* a real space, so the name reads "needs attention 3" in every engine; flex hides it. */}
              {t.count != null ? ' ' : null}
              {t.count != null ? <span className="nc-filtertabs__count">{formatCount(t.count, lang)}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
});
