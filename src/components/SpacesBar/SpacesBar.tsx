import * as React from 'react';
import { cx } from '../../lib/cx';
import { useLanguage } from '../../lib/language';
import { opensHere, type NavigateHandler } from '../../lib/navigation';
import { useElementWidth } from '../../lib/useElementWidth';
import './SpacesBar.css';

/** One space of a home page: a page of tiles for one kind of work, with its own address. */
export interface SpacesBarItem {
  /** Its own address. The space is a link, so it opens in a new tab like any link. */
  href: string;
  /**
   * Its name, one word of eight letters at most, the same word as its page's
   * title: "manage". The bar writes it in lowercase; a name that keeps its
   * capitals is wrapped in `KeepCase`.
   */
  name: React.ReactNode;
}

export interface SpacesBarProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /**
   * The spaces this person may open, in the platform's order: two to five.
   * With fewer than two, the bar renders nothing.
   */
  spaces: SpacesBarItem[];
  /**
   * The `href` of the current space. Leave it out where no space is current:
   * while the search holds words, and the page shows tiles from every space.
   */
  current?: string;
  /**
   * Called when a space is pressed to open it here, before the browser follows
   * it: call `event.preventDefault()` and move there with your router.
   */
  onNavigate?: NavigateHandler;
  /** The landmark's name. Default "spaces", in the page's language. */
  label?: string;
}

/** Below this width of the bar, in px at the usual text size, the spaces share its width. */
const NARROW_BELOW = 600;

/**
 * SpacesBar — the spaces of a portal's home page as words in a bar under the
 * top bar: links in a navigation landmark, each a tab stop of its own, the
 * current one brighter with a blue line under it. It measures its own width:
 * in a narrow bar each space takes an equal share. Someone who may open only
 * one space gets no bar. The app decides which spaces a person may open, and
 * draws each space's page.
 */
export const SpacesBar = React.forwardRef<HTMLElement, SpacesBarProps>(function SpacesBar(props, ref) {
  // a bar of one offers no choice: it isn't there. the bar that is there
  // measures itself from the moment it appears.
  if (props.spaces.length < 2) return null;
  return <MeasuredBar {...props} ref={ref} />;
});

const MeasuredBar = React.forwardRef<HTMLElement, SpacesBarProps>(function SpacesBarMeasured(
  { spaces, current, onNavigate, label, className, ...rest },
  ref,
) {
  const { words } = useLanguage();
  const navRef = React.useRef<HTMLElement>(null);
  React.useImperativeHandle(ref, () => navRef.current as HTMLElement);
  const width = useElementWidth(navRef);
  const narrow = width != null && width < NARROW_BELOW;
  // one current space: the first with that address, as the tab bar has it.
  const currentIndex = current == null ? -1 : spaces.findIndex((space) => space.href === current);

  React.useEffect(() => {
    if (spaces.length > 5 && typeof console !== 'undefined') {
      console.warn(`SpacesBar: ${spaces.length} spaces; a bar of spaces holds up to five.`);
    }
  }, [spaces.length]);

  return (
    <nav
      ref={navRef}
      className={cx('nc-spacesbar', narrow && 'nc-spacesbar--narrow', className)}
      aria-label={label ?? words.spacesBar.spaces}
      {...rest}
    >
      <ul className="nc-spacesbar__list" role="list">
        {spaces.map((space, i) => {
          const on = i === currentIndex;
          return (
            <li key={space.href} className="nc-spacesbar__cell">
              <a
                className={cx('nc-spacesbar__space', on && 'nc-spacesbar__space--current')}
                href={space.href}
                aria-current={on ? 'page' : undefined}
                onClick={(e) => {
                  if (opensHere(e)) onNavigate?.(e, space.href);
                }}
              >
                <span className="nc-spacesbar__name">{space.name}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
});
