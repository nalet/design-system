import * as React from 'react';
import { cx } from '../../lib/cx';
import { formatCount, useLanguage } from '../../lib/language';
import type { NavigateHandler } from '../../lib/navigation';
import { SideNav, SideNavViews, viewNeedsAttention, type SideNavGroup } from '../SideNav/SideNav';
import '../../lib/a11y.css';
import { SkipLink } from '../../lib/SkipLink';
import './AppLayout.css';

export interface AppLayoutProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * The app's name, lowercase, the same word as on its tile and in the top
   * bar: "downloads". In a narrow layout it is on the button that opens the
   * views.
   */
  app: React.ReactNode;
  /**
   * The app's views in their groups: work, find and setup, in that order.
   * Leave setup out for someone who may not change it.
   */
  groups: SideNavGroup[];
  /**
   * The `href` of the current view. Leave it out on a screen that belongs to
   * none of them. When it changes, the content scrolls back to its top.
   */
  current?: string;
  /** The screen is one inside the current view: the view is marked as current, not as the current page. */
  inside?: boolean;
  /**
   * Called when a view is pressed to open it here, before the browser follows
   * it: call `event.preventDefault()` and move there with your router. The
   * layout doesn't route.
   */
  onNavigate?: NavigateHandler;
  /** The name of the landmark that holds the views. Default "views", in the page's language. */
  navLabel?: string;
  /**
   * In a narrow layout, the views are open when the layout first draws
   * itself. The focus stays where it is; it moves into the list only when a
   * person opens it.
   */
  defaultMenuOpen?: boolean;
  /**
   * Called when the narrow layout's views open or close, with `true` or
   * `false`. Not called for how the layout starts.
   */
  onMenuOpenChange?: (open: boolean) => void;
  /**
   * A ref to the element that holds the content and scrolls it, for an app
   * that restores a scroll position or moves the focus there itself.
   */
  contentRef?: React.Ref<HTMLDivElement>;
  /**
   * "skip to content", the layout's first tab stop while the views are listed
   * down the side: seen only while it has the focus, and a press moves the
   * focus past the views to the content. Default `true`. Turn it off where
   * the frame around the layout already skips to this content, as a top bar
   * with `skipTo` does.
   */
  skipLink?: boolean;
  /** The current view: the app's content. */
  children?: React.ReactNode;
}

/** What the layout draws: nothing decided yet, the phone's button, the shrunk list, or the list with its names. */
export type Frame = 'unmeasured' | 'narrow' | 'medium' | 'wide';

/** Below this width of the layout, in px at the usual text size, the views are behind the app's name. */
export const MENU_BELOW = 600;
/** Below this width, and from 600, the list is shrunk to its icons: from here the content has 600 beside the list's 240. */
export const SHRUNK_BELOW = 840;
/**
 * Once a frame is drawn, it is kept for this much under the width it starts
 * at. A frame changes how high the content is, and with that whether the page
 * around the layout has a scrollbar, which takes up to 17 of the layout's
 * width: without the hold, a layout at 840 with such a scrollbar would change
 * its frame for ever.
 */
export const HOLD = 24;

/**
 * The frame for a width. The first one is decided at 600 and 840 exactly, as
 * the stylesheet decides it before the layout has measured itself. After
 * that, the list keeps its names down to 816 and its place down the side down
 * to 576, and gets them back at 840 and at 600.
 */
export function frameAt(width: number, last: Frame): Frame {
  const menuBelow = last === 'medium' || last === 'wide' ? MENU_BELOW - HOLD : MENU_BELOW;
  const shrunkBelow = last === 'wide' ? SHRUNK_BELOW - HOLD : SHRUNK_BELOW;
  return width < menuBelow ? 'narrow' : width < shrunkBelow ? 'medium' : 'wide';
}

/** The page's text size in px: 16 unless the reader, or the page, set another. */
function rootTextSize(): number {
  const size = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return size > 0 ? size : 16;
}

/**
 * The layout's frame, from its own content box. The width counts in px at
 * the usual text size, and is not rounded, so it is compared as the
 * stylesheet's container query compares it. A layout that isn't drawn at
 * all (its host is hidden) has no width, and keeps the frame it had.
 */
function useFrame(ref: React.RefObject<HTMLElement | null>): Frame {
  const [frame, setFrame] = React.useState<Frame>('unmeasured');
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sizes = new ResizeObserver((entries) => {
      const drawn = entries[0]?.contentRect.width;
      if (drawn == null || !(drawn > 0)) return;
      const width = (drawn * 16) / rootTextSize();
      setFrame((last) => frameAt(width, last));
    });
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [ref]);
  return frame;
}

/**
 * Whether an element's content is higher than the element, so it scrolls.
 * Looked at again whenever the element or one of the parts it holds changes
 * its size, whenever anything inside it is added, removed or rewritten (a
 * part as high as the element doesn't grow with what it holds), and when a
 * picture inside it has loaded. False where nothing can measure (jsdom). A
 * box that scrolls must be reachable from the keyboard: the content is a tab
 * stop, and named, only while this is true.
 */
function useOverflowY(ref: React.RefObject<HTMLElement | null>): boolean {
  const [overflowing, setOverflowing] = React.useState(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    // one look per frame, however much changed in it.
    let waiting = 0;
    const soon = () => {
      if (typeof requestAnimationFrame !== 'function') check();
      else if (!waiting)
        waiting = requestAnimationFrame(() => {
          waiting = 0;
          check();
        });
    };
    const sizes = new ResizeObserver(check);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(el);
      for (const part of Array.from(el.children)) sizes.observe(part);
    };
    watch();
    const held =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver((changes) => {
            // the view changed: its parts are watched anew.
            if (changes.some((change) => change.target === el)) watch();
            soon();
          });
    held?.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener('load', soon, true);
    check();
    return () => {
      sizes.disconnect();
      held?.disconnect();
      el.removeEventListener('load', soon, true);
      if (waiting) cancelAnimationFrame(waiting);
    };
  }, [ref]);
  return overflowing;
}

const Arrow = () => (
  <svg className="nc-applayout__arrow" viewBox="0 0 12 12" width="0.75rem" height="0.75rem" fill="none" aria-hidden="true" focusable="false">
    <path d="M3 4.5 L6 7.5 L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
  </svg>
);

/**
 * AppLayout — the frame of an app under the top bar: the side navigation down
 * the left and the app's content beside it, each scrolling by itself. It
 * measures its own width: at 840 and more the list shows its names, under
 * that it is shrunk to its icons, and under 600 there is no list down the
 * side: the views open as a menu from a button that names the app and the
 * current view. The app gives the views, the current address, a handler for
 * its router, its name and its content; the layout draws no top bar and
 * doesn't route. It needs a height from what holds it.
 */
export const AppLayout = React.forwardRef<HTMLDivElement, AppLayoutProps>(function AppLayout(
  {
    app,
    groups,
    current,
    inside,
    onNavigate,
    navLabel,
    defaultMenuOpen = false,
    onMenuOpenChange,
    contentRef: contentRefGiven,
    skipLink = true,
    className,
    children,
    ...rest
  },
  ref,
) {
  const { lang, words } = useLanguage();
  const rootRef = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => rootRef.current as HTMLDivElement);
  const barRef = React.useRef<HTMLElement>(null);
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(contentRefGiven, () => contentRef.current as HTMLDivElement);
  const menuId = React.useId();

  // before the layout has measured itself, and where nothing can measure, the
  // stylesheet reads the layout's own width instead: see AppLayout.css.
  const frame = useFrame(rootRef);

  const views = groups.flatMap((group) => group.views);
  const currentView = current == null ? undefined : views.find((view) => view.href === current);
  // an app without a view has no list, and nothing to open one with.
  const hasViews = views.length > 0;
  // the views that carry the attention mark: the button shows it too, where the list is out of sight.
  const marked = views.filter(viewNeedsAttention);
  const counted = marked.some((view) => view.count != null);

  const [menuOpen, setMenuOpen] = React.useState(defaultMenuOpen);
  // the views are open where there is a button to open them from, and nowhere else.
  const open = menuOpen && frame === 'narrow' && hasViews;
  // where the focus goes once the views have opened; not when they opened by themselves.
  const focusList = React.useRef(false);

  // a layout that has its list down the side has nothing open behind it, now or when it narrows again.
  React.useEffect(() => {
    if (menuOpen && (frame === 'medium' || frame === 'wide')) setMenuOpen(false);
  }, [frame, menuOpen]);

  // the app hears of the views opening and closing, as it happens: not of how the layout starts.
  const tell = React.useRef(onMenuOpenChange);
  React.useLayoutEffect(() => {
    tell.current = onMenuOpenChange;
  });
  const told = React.useRef<boolean | null>(null);
  React.useEffect(() => {
    if (frame === 'unmeasured') return;
    if (told.current === null) told.current = open;
    else if (told.current !== open) {
      told.current = open;
      tell.current?.(open);
    }
  }, [frame, open]);

  // the views are at most as high as the room under the button, down to the window's foot less 16:
  // they lie over the content and never make the layout, or the page, higher.
  const fit = React.useCallback(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const room = window.innerHeight - menu.getBoundingClientRect().top - rootTextSize();
    menu.style.maxBlockSize = `${Math.max(0, room)}px`;
  }, []);

  // the views open: they take their room, and, where a person opened them, the focus: on the
  // current one, or on the first. the list scrolls to it; the page stays where it is.
  React.useLayoutEffect(() => {
    if (!open) return;
    fit();
    if (!focusList.current) return;
    focusList.current = false;
    const menu = menuRef.current;
    const link = menu?.querySelector<HTMLElement>('[data-nc-nav][tabindex="0"]');
    if (!menu || !link) return;
    link.focus({ preventScroll: true });
    const row = link.getBoundingClientRect();
    const box = menu.getBoundingClientRect();
    if (row.top < box.top) menu.scrollTop -= box.top - row.top;
    else if (row.bottom > box.bottom) menu.scrollTop += row.bottom - box.bottom;
  }, [open, fit]);

  // while open: the room is measured again when the window or anything around the layout moves,
  // and a press outside closes the views.
  React.useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (barRef.current?.contains(e.target as Node)) return;
      setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('scroll', fit, true);
    window.addEventListener('resize', fit);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('scroll', fit, true);
      window.removeEventListener('resize', fit);
    };
  }, [open, fit]);

  const close = (refocus: boolean) => {
    setMenuOpen(false);
    if (refocus) toggleRef.current?.focus();
  };

  // a view opens: its content starts at its top. a screen inside the same view keeps its place.
  const shown = React.useRef(current);
  React.useLayoutEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    const content = contentRef.current;
    if (content) content.scrollTop = 0;
  }, [current]);

  const contentScrolls = useOverflowY(contentRef);
  // a group, not a region: the app's own main landmark stands inside it.
  const scrolling = contentScrolls ? { tabIndex: 0, role: 'group', 'aria-label': words.appLayout.content } : {};

  const list = frame !== 'narrow';
  const bar = hasViews && (frame === 'narrow' || frame === 'unmeasured');

  return (
    <div ref={rootRef} className={cx('nc-applayout', `nc-applayout--${frame}`, className)} {...rest}>
      {/* past a list of views; the narrow layout's one button needs no way round it. */}
      {skipLink && hasViews && list ? <SkipLink className="nc-applayout__skip" to={contentRef} /> : null}
      {bar ? (
        // the narrow layout's one navigation landmark: the button, and the views once they are open.
        <nav
          ref={barRef}
          className="nc-applayout__bar"
          aria-label={navLabel ?? words.navigation.views}
          // before the layout has measured itself the list is there too: the stylesheet shows one of the two.
          hidden={frame === 'unmeasured' || undefined}
          onKeyDown={(e) => {
            // esc closes the views and gives the focus back to the button; a dialog around the app doesn't close with them.
            if (e.key !== 'Escape' || !open || e.defaultPrevented) return;
            e.preventDefault();
            e.stopPropagation();
            close(true);
          }}
          onBlur={(e) => {
            // the focus moved on, past the list or back before the button: the views close behind it.
            const to = e.relatedTarget;
            if (open && to instanceof Node && !e.currentTarget.contains(to)) setMenuOpen(false);
          }}
        >
          <button
            ref={toggleRef}
            type="button"
            className="nc-applayout__toggle"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => {
              // nothing opens before the layout knows it is narrow.
              if (frame !== 'narrow') return;
              if (open) {
                close(false);
                return;
              }
              focusList.current = true;
              setMenuOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' || open || frame !== 'narrow') return;
              // the key opens the views: it doesn't scroll the page as well.
              e.preventDefault();
              focusList.current = true;
              setMenuOpen(true);
            }}
          >
            <span className="nc-applayout__where">
              <span className="nc-applayout__app">{app}</span>
              {currentView ? (
                <>
                  {' '}
                  <span className="nc-applayout__slash" aria-hidden="true">
                    /
                  </span>{' '}
                  <span className="nc-applayout__view">{currentView.name}</span>
                </>
              ) : null}
            </span>
            {marked.length > 0 ? (
              <>
                {/* the colour says attention to the eye; these words, with the number of views where they carry numbers, say it to a screen reader. */}
                <span className="nc-applayout__mark" aria-hidden="true" />
                {/* a real space, so the name reads "downloads needs attention" in every engine; flex hides it. */}
                {' '}
                <span className="nc-sr-only">
                  {words.sideNav.attention}
                  {counted ? ` ${formatCount(marked.length, lang)}` : ''}
                </span>
              </>
            ) : null}
            <Arrow />
          </button>
          {open ? (
            <div ref={menuRef} id={menuId} className="nc-applayout__menu">
              <SideNavViews
                groups={groups}
                current={current}
                inside={inside}
                onNavigate={(event, href) => {
                  // a view was chosen: the views close, the button has the focus, and the app goes there.
                  close(true);
                  onNavigate?.(event, href);
                }}
              />
            </div>
          ) : null}
        </nav>
      ) : null}
      {list ? (
        <SideNav
          className="nc-applayout__nav"
          groups={groups}
          current={current}
          inside={inside}
          shrunk={frame === 'medium'}
          label={navLabel}
          onNavigate={onNavigate}
        />
      ) : null}
      <div ref={contentRef} className="nc-applayout__content" {...scrolling}>
        {children}
      </div>
    </div>
  );
});
