import * as React from 'react';
import { cx } from './cx';
import { useLanguage } from './language';
import './a11y.css';

/** Where a skip link leads: the element itself, a ref to it, or its id. */
export type SkipTarget = React.RefObject<HTMLElement | null> | string;

export interface SkipLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** The element the focus moves to: a ref to it, or its id. */
  to: SkipTarget;
}

function find(to: SkipTarget): HTMLElement | null {
  return typeof to === 'string' ? document.getElementById(to) : to.current;
}

/**
 * SkipLink — "skip to content": the first tab stop of a frame, seen only
 * while it has the focus. A press moves the focus past the frame's
 * navigation, to the content. The frames draw it themselves (TopBar,
 * AppLayout); it is not a component of its own.
 */
export function SkipLink({ to, className, onClick, children, ...rest }: SkipLinkProps) {
  const { words } = useLanguage();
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
