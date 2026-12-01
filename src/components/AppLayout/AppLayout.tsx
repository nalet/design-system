import * as React from 'react';
import { cx } from '../../lib/cx';
import { useLanguage } from '../../lib/language';
import type { NavigateHandler } from '../../lib/navigation';
import { useElementWidth } from '../../lib/useElementWidth';
import { SideNav, type SideNavGroup } from '../SideNav/SideNav';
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
  /** The `href` of the current view. Leave it out on a screen that belongs to none of them. */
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
   * In a narrow layout, the views are open on the first render. The focus
   * stays where it is; it moves into the list only when a person opens it.
   */
  defaultMenuOpen?: boolean;
  /** Called when the narrow layout's views open or close. */
  onMenuOpenChange?: (open: boolean) => void;
  /** The current view: the app's content. */
  children?: React.ReactNode;
}

/** Below this width of the layout, in px at the usual text size, the views are behind the app's name. */
const MENU_BELOW = 600;
/** Below this width, and from 600, the list is shrunk to its icons: from here the content has 600 beside the list's 240. */
const SHRUNK_BELOW = 840;

/**
 * Whether an element's content is higher than the element, so it scrolls.
 * Tracked on the element and on what it holds; false where nothing can
 * measure (jsdom). A region that scrolls must be reachable from the keyboard:
 * the content is a tab stop, and named, only while this is true.
 */
function useOverflowY(ref: React.RefObject<HTMLElement | null>): boolean {
  const [overflowing, setOverflowing] = React.useState(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    const sizes = new ResizeObserver(check);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(el);
      for (const child of Array.from(el.children)) sizes.observe(child);
      check();
    };
    watch();
    // the view changes: what the content holds is watched anew.
    const held = typeof MutationObserver === 'undefined' ? null : new MutationObserver(watch);
    held?.observe(el, { childList: true });
    return () => {
      sizes.disconnect();
      held?.disconnect();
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
 * doesn't route.
 */
export const AppLayout = React.forwardRef<HTMLDivElement, AppLayoutProps>(function AppLayout(
  { app, groups, current, inside, onNavigate, navLabel, defaultMenuOpen = false, onMenuOpenChange, className, children, ...rest },
  ref,
) {
  const { words } = useLanguage();
  const rootRef = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => rootRef.current as HTMLDivElement);
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const menuId = React.useId();

  const width = useElementWidth(rootRef);
  // before the layout has measured itself, and where nothing can measure, the
  // stylesheet reads the layout's own width instead: see AppLayout.css.
  const frame = width == null ? 'unmeasured' : width < MENU_BELOW ? 'narrow' : width < SHRUNK_BELOW ? 'medium' : 'wide';

  const views = groups.flatMap((group) => group.views);
  const currentView = current == null ? undefined : views.find((view) => view.href === current);
  // an app without a view has no list, and nothing to open one with.
  const hasViews = views.length > 0;

  const [menuOpen, setMenuOpenState] = React.useState(defaultMenuOpen);
  const open = menuOpen && frame === 'narrow' && hasViews;
  // where the focus goes once the views have opened; not when they opened by themselves.
  const focusList = React.useRef(false);

  const setMenuOpen = React.useCallback(
    (next: boolean) => {
      setMenuOpenState(next);
      onMenuOpenChange?.(next);
    },
    [onMenuOpenChange],
  );

  // a layout that grew past the phone's width has its list down the side again: nothing stays open behind it.
  React.useEffect(() => {
    if (menuOpen && (frame === 'medium' || frame === 'wide')) setMenuOpen(false);
  }, [frame, menuOpen, setMenuOpen]);

  // views a person opened take the focus: on the current one, or on the first.
  React.useLayoutEffect(() => {
    if (!open || !focusList.current) return;
    focusList.current = false;
    menuRef.current?.querySelector<HTMLElement>('[data-nc-nav][tabindex="0"]')?.focus();
  }, [open]);

  // while open: a press outside closes them.
  React.useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const node = e.target as Node;
      if (menuRef.current?.contains(node) || toggleRef.current?.contains(node)) return;
      setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointer, true);
    return () => document.removeEventListener('pointerdown', onPointer, true);
  }, [open, setMenuOpen]);

  const close = (refocus: boolean) => {
    setMenuOpen(false);
    if (refocus) toggleRef.current?.focus();
  };

  // esc closes the views and gives the focus back to the button; an outer dialog doesn't close with them.
  const onEscape = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Escape' || !open || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    close(true);
  };

  // the focus moved on, past the list or back before the button: the views close behind it.
  const onLeave = (e: React.FocusEvent<HTMLElement>) => {
    const to = e.relatedTarget;
    if (!open || !(to instanceof Node)) return;
    if (menuRef.current?.contains(to) || toggleRef.current?.contains(to)) return;
    setMenuOpen(false);
  };

  const contentScrolls = useOverflowY(contentRef);
  const region = contentScrolls ? { tabIndex: 0, role: 'region', 'aria-label': words.appLayout.content } : {};

  const list = frame !== 'narrow';
  const bar = hasViews && (frame === 'narrow' || frame === 'unmeasured');

  return (
    <div ref={rootRef} className={cx('nc-applayout', `nc-applayout--${frame}`, className)} {...rest}>
      {bar ? (
        <div className="nc-applayout__bar">
          <button
            ref={toggleRef}
            type="button"
            className="nc-applayout__toggle"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => {
              if (open) {
                close(false);
                return;
              }
              focusList.current = true;
              setMenuOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && !open) {
                e.preventDefault();
                focusList.current = true;
                setMenuOpen(true);
              }
              onEscape(e);
            }}
            onBlur={onLeave}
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
            <Arrow />
          </button>
        </div>
      ) : null}
      {open ? (
        <div ref={menuRef} id={menuId} className="nc-applayout__menu" onKeyDown={onEscape} onBlur={onLeave}>
          <SideNav
            groups={groups}
            current={current}
            inside={inside}
            label={navLabel}
            onNavigate={(event, href) => {
              // a view was chosen: the views close, the button has the focus, and the app goes there.
              close(true);
              onNavigate?.(event, href);
            }}
          />
        </div>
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
      <div ref={contentRef} className="nc-applayout__content" {...region}>
        {children}
      </div>
    </div>
  );
});
