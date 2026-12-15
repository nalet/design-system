import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SkipLink, type SkipTarget } from './SkipLink';
import { expectNoAxeViolations } from '../test/axe';
// the sheet as text (a test's stylesheets are empty, except the ones the config lists).
import a11yCss from './a11y.css?raw';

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

  it('prevents the press where the id leaves the page between the draw and the press', () => {
    render(<Page to="the-content" />);
    const link = screen.getByRole('link', { name: 'skip to content' });
    // the observer has not run yet: the link is still there, and the target is gone.
    screen.getByRole('main').removeAttribute('id');
    expect(fireEvent.click(link)).toBe(false);
    expect(screen.getByRole('main')).not.toHaveFocus();
  });
});

describe('SkipLink: the target is on the page', () => {
  it('is not drawn where no element has the id: no dead link', () => {
    render(<Page to="nowhere" />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('is drawn once the target appears, and goes again when it is removed', async () => {
    function Late() {
      const [shown, setShown] = React.useState(false);
      return (
        <>
          <SkipLink to="late">skip to the table</SkipLink>
          <button onClick={() => setShown((s) => !s)}>toggle</button>
          {shown ? <div id="late">table</div> : null}
        </>
      );
    }
    render(<Late />);
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    await waitFor(() => expect(screen.getByRole('link', { name: 'skip to the table' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    await waitFor(() => expect(screen.queryByRole('link')).toBeNull());
  });

  it('is drawn when the id is given to an element that is already there', async () => {
    render(
      <>
        <SkipLink to="named">skip to the table</SkipLink>
        <div data-testid="el">table</div>
      </>,
    );
    expect(screen.queryByRole('link')).toBeNull();
    screen.getByTestId('el').id = 'named';
    await waitFor(() => expect(screen.getByRole('link', { name: 'skip to the table' })).toBeInTheDocument());
  });

  it('watches with one observer, which it lets go of on unmount, and sets no timer', () => {
    const timers = vi.spyOn(globalThis, 'setInterval');
    const Real = MutationObserver;
    const open = new Set<MutationObserver>();
    vi.stubGlobal(
      'MutationObserver',
      class extends Real {
        observe(target: Node, options?: MutationObserverInit) {
          // the page's language watches the root's `lang` too: ours is the one that watches the whole tree.
          if (options?.subtree) open.add(this);
          super.observe(target, options);
        }
        disconnect() {
          open.delete(this);
          super.disconnect();
        }
      },
    );
    const { unmount } = render(<Page to="the-content" />);
    expect(open.size).toBe(1);
    unmount();
    expect(open.size).toBe(0);
    expect(timers).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('with a ref, is drawn as it is: a ref names an element its owner draws', () => {
    render(<Page />);
    expect(screen.getByRole('link', { name: 'skip to content' })).toBeInTheDocument();
  });
});

describe('SkipLink: seen only with the focus', () => {
  // jsdom does not lay out, so the sheet's own rule is read as text: the rule that hides the link
  // is the one whose selector is tested against the link, with and without the focus.
  const hiding = /(\.nc-skiplink:not\([^)]*\))\s*\{([^}]*)\}/.exec(a11yCss)!;

  it('the rule that hides the link clips it to nothing', () => {
    expect(hiding[2]).toMatch(/inline-size: 1px/);
    expect(hiding[2]).toMatch(/clip: rect\(0, 0, 0, 0\)/);
  });

  it('applies to the link without the focus, and no longer with it', async () => {
    const user = userEvent.setup();
    render(<Page to="the-content" />);
    const link = screen.getByRole('link', { name: 'skip to content' });
    expect(link.matches(hiding[1])).toBe(true);
    await user.tab();
    expect(link).toHaveFocus();
    expect(link.matches(hiding[1])).toBe(false);
    await user.tab();
    expect(link.matches(hiding[1])).toBe(true);
  });

  it('keeps the layout’s look: the same rule, for the layout’s link and a page’s own', () => {
    expect(a11yCss).toMatch(/\.nc-skiplink:not\(:focus, :active\)\s*\{[^}]*clip: rect\(0, 0, 0, 0\)/);
    expect(a11yCss).toMatch(/\.nc-skiplink:focus-visible\s*\{[^}]*var\(--focus-ring\)/);
  });
});

describe('SkipLink: moves the focus, and the next tab goes on from the target', () => {
  function Long() {
    return (
      <>
        <SkipLink to="results">skip to results</SkipLink>
        <input aria-label="search" />
        <button>filter</button>
        <button>export</button>
        <div id="results">
          <a href="#row">first row</a>
          <a href="#next">second row</a>
        </div>
        <button>after</button>
      </>
    );
  }

  it('enter moves the focus to the target, which takes no tab stop of its own', async () => {
    const user = userEvent.setup();
    render(<Long />);
    await user.tab();
    expect(screen.getByRole('link', { name: 'skip to results' })).toHaveFocus();
    await user.keyboard('{Enter}');
    const target = document.getElementById('results')!;
    expect(target).toHaveFocus();
    expect(target).toHaveAttribute('tabindex', '-1');
  });

  it('the next tab stop is the first one after the target', async () => {
    const user = userEvent.setup();
    render(<Long />);
    await user.tab();
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.getByRole('link', { name: 'first row' })).toHaveFocus();
  });

  it('is shorter than the way through the controls: 1 stop against 4 to the first row', async () => {
    const user = userEvent.setup();
    const stops = async (via: 'tabs' | 'link') => {
      document.body.replaceChildren();
      const { unmount } = render(<Long />);
      let n = 0;
      if (via === 'link') {
        await user.tab();
        n += 1;
        await user.keyboard('{Enter}');
        await user.tab();
        n += 1;
      } else {
        while (document.activeElement?.textContent !== 'first row') {
          await user.tab();
          n += 1;
        }
      }
      unmount();
      return n;
    };
    expect(await stops('tabs')).toBe(5);
    expect(await stops('link')).toBe(2);
  });

  it('leaves a target that already takes the focus as it is', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SkipLink to="field">skip to the field</SkipLink>
        <input id="field" aria-label="field" />
      </>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(screen.getByRole('textbox')).not.toHaveAttribute('tabindex');
  });

  it('a click does the same as enter', async () => {
    const user = userEvent.setup();
    render(<Long />);
    await user.click(screen.getByRole('link', { name: 'skip to results' }));
    expect(document.getElementById('results')).toHaveFocus();
  });
});

describe('SkipLink: accessibility', () => {
  it('has no axe violations, with its target and in a page', async () => {
    const { container } = render(
      <>
        <SkipLink to="results">skip to results</SkipLink>
        <main>
          <div id="results">table</div>
        </main>
      </>,
    );
    await expectNoAxeViolations(container);
  });

  it('has no axe violations while its target is absent', async () => {
    const { container } = render(
      <main>
        <SkipLink to="nowhere">skip to results</SkipLink>
        content
      </main>,
    );
    await expectNoAxeViolations(container);
  });

  it('takes the text it is given, and a page’s own attributes', () => {
    render(
      <>
        <SkipLink to="results" data-x="1" className="mine">
          skip to results
        </SkipLink>
        <div id="results" />
      </>,
    );
    const link = screen.getByRole('link', { name: 'skip to results' });
    expect(link).toHaveAttribute('data-x', '1');
    expect(link).toHaveClass('nc-skiplink', 'mine');
    expect(link).toHaveAttribute('href', '#results');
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
