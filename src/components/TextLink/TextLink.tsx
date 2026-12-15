import * as React from 'react';
import { cx } from '../../lib/cx';
import '../../lib/link.css';

export type TextLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement>;

/**
 * TextLink — an anchor with the system's link look: the link blue, an underline,
 * the text colour on hover and the focus ring on keyboard focus. It is the
 * class `nc-link` on an `<a>`; every anchor attribute passes through. For a
 * router's link, put `className="nc-link"` on that link instead.
 */
export const TextLink = React.forwardRef<HTMLAnchorElement, TextLinkProps>(function TextLink(
  { className, ...rest },
  ref,
) {
  return <a ref={ref} className={cx('nc-link', className)} {...rest} />;
});
