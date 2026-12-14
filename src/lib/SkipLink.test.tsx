import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SkipLink, type SkipTarget } from './SkipLink';

/** a page with the link over its content; `to` says where the link leads. */
function Page({
  to,
  onClick,
}: {
  to?: SkipTarget;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  const main = React.useRef<HTMLElement>(null);
  return (
    <>
      <SkipLink to={to ?? main} onClick={onClick} />
      <main ref={main} id="the-content">
        content
      </main>
    </>
  );
}

// fireEvent gives false when the press was prevented: the browser then leaves the address alone.
const press = () => fireEvent.click(screen.getByRole('link', { name: 'skip to content' }));

describe('SkipLink: the page’s address stays as it is', () => {
  it('moves the focus itself and prevents the press, with a ref', () => {
    render(<Page />);
    expect(press()).toBe(false);
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('prevents the press with the content’s id, too', () => {
    render(<Page to="the-content" />);
    expect(press()).toBe(false);
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('prevents the press where the ref holds nothing: no jump to the page’s top', () => {
    const nothing: SkipTarget = { current: null };
    render(<Page to={nothing} />);
    expect(press()).toBe(false);
    expect(screen.getByRole('main')).not.toHaveFocus();
  });

  it('prevents the press where no element has the id: no address a router would read', () => {
    render(<Page to="nowhere" />);
    expect(press()).toBe(false);
    expect(screen.getByRole('main')).not.toHaveFocus();
  });
});

describe('SkipLink: a page that takes the press', () => {
  it('leaves the focus where it is when the page’s own handler prevents the press', () => {
    render(<Page onClick={(e) => e.preventDefault()} />);
    const main = screen.getByRole('main');
    expect(press()).toBe(false);
    expect(main).not.toHaveFocus();
    expect(main).not.toHaveAttribute('tabindex');
  });

  it('calls the page’s handler, then moves the focus', () => {
    let called = 0;
    render(<Page onClick={() => (called += 1)} />);
    press();
    expect(called).toBe(1);
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
