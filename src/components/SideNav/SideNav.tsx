import * as React from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../../lib/cx';
import { formatCount, useLanguage } from '../../lib/language';
import { opensHere, useRovingLinks, type NavigateHandler } from '../../lib/navigation';
import { screenOf } from '../../lib/screen';
import '../../lib/a11y.css';
import './SideNav.css';

/** One view of an app: a screen with its own address, listed in the side navigation. */
export interface SideNavView {
  /** Its own address. The view is a link, so it opens in a new tab like any link. */
  href: string;
  /**
   * Its name, the way people talk about it, the same words as the view's
   * title: "needs attention". The list writes it in lowercase; a name that
   * keeps its capitals is wrapped in `KeepCase`.
   */
  name: React.ReactNode;
  /** Its icon: `<Icon icon={Inbox} />`. It is drawn at 16, and is decoration: assistive technology skips it. */
  icon: React.ReactNode;
  /**
   * A number someone acts on, such as the things that wait in the view. It is
   * written in the page's language ("2,500") and shown above zero.
   */
  count?: number;
  /**
   * The view needs attention: its number is in the warning colour. Without a
   * number, a small mark in that colour stands in its place, as for a setup
   * view that still needs setup. A screen reader hears "needs attention"
   * after the view's name and number, in the page's language, unless the
   * view has a `label`.
   */
  attention?: boolean;
  /**
   * What a screen reader says in place of the name, the number and the words
   * for attention, where it can say more: "search sources, needs setup".
   * Start it with the name.
   */
  label?: string;
}

/**
 * Whether a view carries the attention mark, as the list draws it: a number
 * above zero, or no number at all, on a view that needs attention. A count of
 * zero carries nothing. The one place that says it.
 */
export function viewNeedsAttention(view: SideNavView): boolean {
  if (view.attention !== true) return false;
  return view.count == null || view.count > 0;
}

/** A group of views: what people do there. */
export interface SideNavGroup {
  /** The group's name, one word, lowercase: "work", "find" or "setup". */
  name: string;
  /** Its views, in their order. A group without views isn't drawn. */
  views: SideNavView[];
}

export interface SideNavProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /**
   * The app's views in their groups, in the order they are listed: work, find
   * and setup. Leave a group out, or give it no views, for someone who may
   * not open it. With no view at all, the list renders nothing.
   */
  groups: SideNavGroup[];
  /** The `href` of the current view. Leave it out on a screen that belongs to none of them. */
  current?: string;
  /**
   * The screen is one inside the current view, such as one series opened from
   * the list of series: the view is marked as current, not as the current page.
   */
  inside?: boolean;
  /**
   * The list is shrunk to its icons: the names are still read by a screen
   * reader, and shown beside an icon under the pointer and on keyboard focus.
   * An `AppLayout` sets this from its own width.
   */
  shrunk?: boolean;
  /**
   * Called when a view is pressed to open it here, before the browser follows
   * it: call `event.preventDefault()` and move there with your router.
   */
  onNavigate?: NavigateHandler;
  /** The landmark's name. Default "views", in the page's language. */
  label?: string;
}

/** Where a shrunk view's name is shown: beside its icon, in the window's own coordinates. */
interface Tip {
  href: string;
  top: number;
  left: number;
  /** The room from there to the window's right edge, which the name stays inside. */
  room: number;
}

/** What a shown name keeps from the window's top and foot, in px: the action menu's distance from the window's edges. */
const EDGE = 8;

/** A row's middle and its right edge, and the room beside it, for the name that is shown there. */
function beside(el: HTMLElement): Omit<Tip, 'href'> {
  const box = el.getBoundingClientRect();
  return { top: box.top + box.height / 2, left: box.right, room: document.documentElement.clientWidth - box.right };
}

/** Whether a link has the focus a keyboard gave it. Where the browser can't say, it has. */
function keyboardFocused(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * SideNav — an app's views listed down the side, in groups: links in a
 * navigation landmark, each with its icon, its name and, where it helps, a
 * number. The current one has a blue bar on the list's edge toward the
 * content, a blue icon and, at full width, a tinted row and heavier text. All of
 * them are one tab stop. Shrunk, it shows the icons alone. The app gives the
 * views and says which is current; it does not route.
 */
export const SideNav = React.forwardRef<HTMLElement, SideNavProps>(function SideNav(props, ref) {
  // a list without a view is no landmark: it isn't there.
  if (!props.groups.some((group) => group.views.length > 0)) return null;
  return <List {...props} ref={ref} />;
});

/**
 * The same list without a landmark of its own, for a frame that is the
 * landmark already: the app layout's narrow frame, whose one navigation
 * landmark holds the button and, once they are open, the views. It takes no
 * `label`. Not part of the package's entry.
 */
export const SideNavViews = React.forwardRef<HTMLElement, Omit<SideNavProps, 'label'>>(function SideNavViews(props, ref) {
  if (!props.groups.some((group) => group.views.length > 0)) return null;
  return <List {...props} bare ref={ref} />;
});

const List = React.forwardRef<HTMLElement, SideNavProps & { bare?: boolean }>(function SideNavList(
  { groups, current, inside = false, shrunk = false, onNavigate, label, bare = false, className, onFocus, onBlur, onKeyDown, ...rest },
  ref,
) {
  const { lang, words } = useLanguage();
  const id = React.useId();
  const shown = groups.filter((group) => group.views.length > 0);
  const views = shown.flatMap((group) => group.views);
  // one current view: the first with that address.
  const currentIndex = current == null ? -1 : views.findIndex((view) => view.href === current);
  const navRef = React.useRef<HTMLElement>(null);
  React.useImperativeHandle(ref, () => navRef.current as HTMLElement);
  // tab moves onto the current view, or onto the first one where none is current.
  const roving = useRovingLinks(navRef, views.length, Math.max(currentIndex, 0), 'vertical');

  // a shrunk view's name, beside its icon while the pointer rests on it or the keyboard's focus is on it.
  const [tip, setTip] = React.useState<Tip | null>(null);
  const showTip = (el: HTMLElement, href: string) => setTip({ href, ...beside(el) });
  // the pointer left: the name of the view the keyboard is on shows again.
  const restoreTip = () => {
    const focused = document.activeElement;
    const link = focused instanceof HTMLElement && navRef.current?.contains(focused) ? focused : null;
    const href = link?.getAttribute('href');
    if (link && href != null && keyboardFocused(link)) showTip(link, href);
    else setTip(null);
  };
  const tipFor = shrunk && tip ? views.find((view) => view.href === tip.href) : undefined;
  // a list that widens shows its names itself: none is kept for the next time it shrinks.
  React.useEffect(() => {
    if (!shrunk) setTip(null);
  }, [shrunk]);
  // the name is placed against the window: when anything scrolls, or the window changes, it follows
  // its row, and goes once the row has scrolled out of the list.
  const tipShown = tip != null;
  React.useEffect(() => {
    if (!tipShown) return;
    const follow = () =>
      setTip((shown) => {
        if (!shown) return shown;
        const link = Array.from(navRef.current?.querySelectorAll<HTMLElement>('[data-nc-nav]') ?? []).find(
          (a) => a.getAttribute('href') === shown.href,
        );
        const panel = link?.closest('.nc-sidenav__panel')?.getBoundingClientRect();
        if (!link || !panel) return null;
        const at = beside(link);
        if (at.top < panel.top || at.top > panel.bottom) return null;
        return at.top === shown.top && at.left === shown.left && at.room === shown.room ? shown : { ...shown, ...at };
      });
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [tipShown]);
  // a name of several lines stays inside the window: it moves from its row's middle by what it is out of it.
  const tipRef = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el || !tip) return;
    el.style.top = `${tip.top}px`;
    const box = el.getBoundingClientRect();
    if (box.height === 0) return; // nothing is drawn where nothing lays out
    if (box.top < EDGE) el.style.top = `${tip.top + EDGE - box.top}px`;
    else if (box.bottom > window.innerHeight - EDGE) el.style.top = `${tip.top - (box.bottom - (window.innerHeight - EDGE))}px`;
  });
  // the focus an arrow key moves is the keyboard's, whatever the browser makes of a focus set by script.
  const byKey = React.useRef(false);

  // the same element either way: a landmark, or a plain box inside one.
  const Frame = (bare ? 'div' : 'nav') as 'nav';
  let index = -1;
  return (
    <Frame
      ref={navRef}
      className={cx('nc-sidenav', shrunk && 'nc-sidenav--shrunk', className)}
      aria-label={bare ? undefined : (label ?? words.navigation.views)}
      {...rest}
      onFocus={(e) => {
        onFocus?.(e);
        roving.onFocus(e);
        const link = (e.target as HTMLElement).closest<HTMLElement>('[data-nc-nav]');
        const href = link?.getAttribute('href');
        if (shrunk && link && href != null && (byKey.current || keyboardFocused(link))) showTip(link, href);
      }}
      onBlur={(e) => {
        onBlur?.(e);
        roving.onBlur(e);
        setTip(null);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        // esc takes a shown name away, and stays the page's key too.
        if (e.key === 'Escape') setTip(null);
        if (e.defaultPrevented) return;
        byKey.current = true;
        roving.onKeyDown(e, true);
        byKey.current = false;
      }}
    >
      <div className="nc-sidenav__panel">
        {shown.map((group, g) => (
          // by its place: two groups may share a name.
          <div key={g} className="nc-sidenav__group">
            <div id={`${id}-${g}`} className="nc-sidenav__group-name">
              {group.name}
            </div>
            <ul className="nc-sidenav__list" role="list" aria-labelledby={`${id}-${g}`}>
              {group.views.map((view) => {
                index += 1;
                const on = index === currentIndex;
                const count = view.count != null && view.count > 0 ? view.count : null;
                // a view marked for attention without a number carries the mark alone; a count of zero carries nothing.
                const marked = count != null || (view.count == null && view.attention === true);
                const attended = viewNeedsAttention(view);
                return (
                  // the cell of the current view carries its bar, on the list's edge.
                  <li key={view.href} className={cx('nc-sidenav__cell', on && 'nc-sidenav__cell--current')}>
                    <a
                      className={cx(
                        'nc-sidenav__view',
                        on && 'nc-sidenav__view--current',
                        attended && 'nc-sidenav__view--attention',
                      )}
                      href={view.href}
                      aria-label={view.label}
                      aria-current={on ? (inside ? 'true' : 'page') : undefined}
                      tabIndex={index === roving.stop ? 0 : -1}
                      data-nc-nav=""
                      onClick={(e) => {
                        if (opensHere(e)) onNavigate?.(e, view.href);
                      }}
                      onPointerEnter={
                        shrunk
                          ? (e) => {
                              // a finger has no place to rest: a touch shows no name.
                              if (e.pointerType !== 'touch' && screenOf(e.currentTarget) !== 'touch') showTip(e.currentTarget, view.href);
                            }
                          : undefined
                      }
                      onPointerLeave={shrunk ? restoreTip : undefined}
                    >
                      <span className="nc-sidenav__icon" aria-hidden="true">
                        {view.icon}
                      </span>
                      <span className="nc-sidenav__name">{view.name}</span>
                      {/* a real space, so the name reads "needs attention 3" in every engine; flex hides it. */}
                      {count != null ? ' ' : null}
                      {marked ? (
                        <span className={cx('nc-sidenav__count', count == null && 'nc-sidenav__count--mark')} aria-hidden={count == null || undefined}>
                          {count != null ? <span className="nc-sidenav__number">{formatCount(count, lang)}</span> : null}
                        </span>
                      ) : null}
                      {/* the colour says attention to the eye; these words say it to a screen reader, where the app gave no name of its own. */}
                      {attended && view.label == null ? ' ' : null}
                      {attended && view.label == null ? <span className="nc-sr-only">{words.sideNav.attention}</span> : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {tip && tipFor && typeof document !== 'undefined'
        ? createPortal(
            // the link carries its name as text already: this copy is for the eye.
            <span
              ref={tipRef}
              className="nc-sidenav__tip"
              aria-hidden="true"
              // never wider than the room to the window's edge: its own gap to the row, and 8 to the edge.
              style={{ top: tip.top, left: tip.left, maxInlineSize: `min(15rem, calc(${tip.room}px - 0.875rem))` }}
            >
              <span className="nc-sidenav__tip-name">{tipFor.name}</span>
              {tipFor.count != null && tipFor.count > 0 ? (
                <span className={cx('nc-sidenav__tip-count', tipFor.attention && 'nc-sidenav__tip-count--attention')}>
                  {formatCount(tipFor.count, lang)}
                </span>
              ) : null}
            </span>,
            document.body,
          )
        : null}
    </Frame>
  );
});
