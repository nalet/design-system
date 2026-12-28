import type * as React from 'react';
import { cx } from '../../lib/cx';

export interface CanvasTextProps {
  /** Drawn before the kind, 12px: a line icon. */
  icon?: React.ReactNode;
  /** What sort of thing it is. */
  kind?: React.ReactNode;
  /** Its name. */
  title?: React.ReactNode;
  /** One line more. */
  detail?: React.ReactNode;
  /** At the end of the kind's line, until the card has a mark. */
  aside?: React.ReactNode;
  /** All in one line, as a frame's head. */
  inline?: boolean;
}

/**
 * CanvasText — what a card usually shows: a kind with its icon, a name and one
 * line more, each cut where the card ends.
 */
export function CanvasText({ icon, kind, title, detail, aside, inline = false }: CanvasTextProps) {
  return (
    <span className={cx('nc-canvas-text', inline && 'nc-canvas-text--inline')}>
      <span className="nc-canvas-text__kind">
        {icon ? (
          <span className="nc-canvas-text__icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {kind ? <span className="nc-canvas-text__name">{kind}</span> : null}
        {aside ? <span className="nc-canvas-text__aside">{aside}</span> : null}
      </span>
      {title ? <span className="nc-canvas-text__title">{title}</span> : null}
      {detail ? <span className="nc-canvas-text__detail">{detail}</span> : null}
    </span>
  );
}
