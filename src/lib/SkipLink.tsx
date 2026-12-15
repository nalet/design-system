import * as React from 'react';
import { cx } from './cx';
import { useLanguage } from './language';
import './a11y.css';

/** Where a skip link leads: the element itself, a ref to it, or its id. */
export type SkipTarget = React.RefObject<HTMLElement | null> | string;

export interface SkipLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /**
   * The element the focus moves to: its id, or a ref to it. With an id the link
   * is drawn only while an element with that id is on the page; a ref names an
   * element its owner always draws, so the link is always drawn.
   */
  to: SkipTarget;
}

function find(to: SkipTarget): HTMLElement | null {
  return typeof to === 'string' ? document.getElementById(to) : to.current;
}

const useBeforePaint = typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect;

/**
 * Whether the element with this id is on the page, kept up to date. One
 * MutationObserver on the document, no timer: it wakes when nodes are added or
 * removed anywhere, or an id changes, and each wake is one `getElementById`.
 * A state that stays the same renders nothing. A ref is not watched.
 */
function useTargetOnPage(to: SkipTarget): boolean {
  const id = typeof to === 'string' ? to : null;
  // true at first: a page drawn on a server has the link, which then works before its script
  // has run; the check below takes it away before the first paint where the target is absent.
  const [onPage, setOnPage] = React.useState(true);
  useBeforePaint(() => {
    if (id === null) return;
    const check = () => setOnPage(document.getElementById(id) !== null);
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id'],
    });
    return () => observer.disconnect();
  }, [id]);
  return id === null || onPage;
}

/**
 * SkipLink — "skip to …": a tab stop seen only while it has the focus. A press
 * moves the focus to its target, so the next Tab goes on from there. The frames
 * draw their own (TopBar, AppLayout); a page with a long run of controls before
 * its main content places one of its own.
 */
export function SkipLink({ to, className, onClick, children, ...rest }: SkipLinkProps) {
  const { words } = useLanguage();
  const onPage = useTargetOnPage(to);
  // no dead link: with no target there is nothing to skip to.
  if (!onPage) return null;
  return (
    <a
      {...rest}
      className={cx('nc-skiplink', className)}
      // with the target's id the link also works before the page's script runs.
      href={typeof to === 'string' ? `#${to}` : '#'}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        // the focus is moved from here, so the address stays as it is: also where the
        // target is not there, or a router reads the address.
        e.preventDefault();
        const target = find(to);
        if (!target) return;
        // an element that takes no focus by itself takes it from here, and stays out of the tab order.
        if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus();
      }}
    >
      {children ?? words.navigation.skipToContent}
    </a>
  );
}
