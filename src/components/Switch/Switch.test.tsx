import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from './Switch';
import { expectNoAxeViolations } from '../../test/axe';
import css from './Switch.css?raw';
import screens from '../../styles/screens.css?raw';

describe('Switch', () => {
  it('draws the label after the track unless it is told the start', () => {
    const { container, rerender } = render(<Switch label="Email alerts" />);
    const order = () => [...container.querySelector('.nc-switch')!.children].map((el) => el.className);
    for (const placement of [undefined, 'end'] as const) {
      rerender(<Switch label="Email alerts" labelPlacement={placement} />);
      expect(order()).toEqual(['nc-switch__track', 'nc-switch__label']);
      expect(container.querySelector('.nc-switch')).not.toHaveClass('nc-switch--label-start');
    }
    rerender(<Switch label="Email alerts" labelPlacement="start" />);
    expect(order()).toEqual(['nc-switch__label', 'nc-switch__track']);
    expect(container.querySelector('.nc-switch')).toHaveClass('nc-switch--label-start', 'nc-switch--labelled');
    rerender(<Switch aria-label="Email alerts" labelPlacement="start" />);
    expect(container.querySelector('.nc-switch')).not.toHaveClass('nc-switch--label-start');
  });

  it('is one input in one label with either placement, flipped by the label and the room beside it', async () => {
    const user = userEvent.setup();
    for (const placement of ['end', 'start'] as const) {
      const onChange = vi.fn();
      const { container, unmount } = render(
        <Switch label="Email alerts" labelPlacement={placement} onChange={onChange} />,
      );
      const input = screen.getByRole('switch', { name: 'Email alerts' });
      expect(container.querySelectorAll('input')).toHaveLength(1);
      expect(container.querySelectorAll('label')).toHaveLength(1);
      await user.click(screen.getByText('Email alerts'));
      expect(input).toBeChecked();
      // the empty room of the line belongs to the label element itself.
      await user.click(container.querySelector('label')!);
      expect(input).not.toBeChecked();
      expect(onChange).toHaveBeenCalledTimes(2);
      unmount();
    }
  });

  it('takes no press with the label first while it is disabled, busy or not', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    for (const busy of [false, true]) {
      const { container, unmount } = render(
        <Switch label="Email alerts" labelPlacement="start" disabled aria-busy={busy || undefined} onChange={onChange} />,
      );
      const input = screen.getByRole('switch', { name: 'Email alerts' });
      await user.click(screen.getByText('Email alerts'));
      await user.click(container.querySelector('label')!);
      await user.click(input);
      expect(input).not.toBeChecked();
      unmount();
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  // jsdom lays nothing out, so the line's look is held as text. a real browser measured it.
  it('lays the label-first line out with what an older tv browser reads', () => {
    const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map((m) => ({ selector: m[1].trim(), body: m[2].replace(/\s+/g, ' ').trim() }))
      .filter((r) => r.selector.includes('--label-start'));
    const of = (selector: string) => rules.find((r) => r.selector === selector)?.body;
    expect(of('.nc-switch--label-start')).toBe('display: flex; box-sizing: border-box; width: 100%;');
    expect(of('.nc-switch--label-start .nc-switch__label')).toContain('flex: 1 1 auto; min-width: 0;');
    for (const r of rules) {
      expect(r.selector).not.toMatch(/:has|:is|:where|\[dir/);
      expect(r.body).not.toMatch(/inset|-inline|-block|left|right/);
    }
  });

  // an older tv's browser knows none of these.
  it('asks nothing of a browser that a 2018 tv does not know', () => {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(text).not.toMatch(/:has\(/);
    expect(text).not.toMatch(/inset\s*:/);
    expect(text).not.toMatch(/(^|[\s;{])(row-|column-)?gap\s*:/);
  });

  it('draws on from the input forwards: a fill over the track, before the thumb', () => {
    const { container } = render(<Switch label="Email alerts" defaultChecked />);
    expect([...container.querySelector('.nc-switch__track')!.children].map((el) => el.classList[0])).toEqual([
      'nc-switch__input',
      'nc-switch__fill',
      'nc-switch__thumb',
    ]);
    expect(css).toMatch(/\.nc-switch__input:checked ~ \.nc-switch__fill \{\s*opacity: 1;/);
    expect(css).toMatch(/\.nc-switch--invalid \.nc-switch__fill \{\s*border-color: var\(--state-error\);/);
  });

  it('slides the thumb the other way right to left, in every size and on every screen', () => {
    expect(css).toMatch(/\[dir='ltr'\] \{\s*--nc-switch-way: 1;/);
    expect(css).toMatch(/\[dir='rtl'\] \{\s*--nc-switch-way: -1;/);
    for (const sheet of [css, screens]) {
      const slides = [...sheet.matchAll(/([^{}]*\.nc-switch__thumb[^{}]*)\{[^{}]*transform: ([^;]+);/g)].map((m) => m[2]);
      expect(slides.length).toBeGreaterThan(0);
      for (const slide of slides) expect(slide).toMatch(/^translateX\(calc\(var\(--nc-switch-way, 1\) \* [\d.]+rem\)\)$/);
    }
  });

  it('has no axe violations with the label first', async () => {
    const { container } = render(
      <>
        <Switch label="Email alerts" labelPlacement="start" />
        <Switch label="Automatic updates" labelPlacement="start" defaultChecked />
        <Switch label="Weekly summary" labelPlacement="start" invalid />
        <Switch label="Debug logging" labelPlacement="start" disabled />
      </>,
    );
    await expectNoAxeViolations(container);
  });

  it('is a switch that the label and space flip', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch label="Email alerts" onChange={onChange} />);
    const input = screen.getByRole('switch', { name: 'Email alerts' });
    expect(input).not.toBeChecked();
    await user.click(screen.getByText('Email alerts'));
    expect(input).toBeChecked();
    input.focus();
    await user.keyboard(' ');
    expect(input).not.toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('is flipped by enter on a tv, where a remote has no space bar, and nowhere else', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <div data-nc-screen="tv">
        <Switch label="Email alerts" onChange={onChange} />
        <Switch label="Debug logging" disabled />
      </div>,
    );
    const input = screen.getByRole('switch', { name: 'Email alerts' });
    input.focus();
    await user.keyboard('{Enter}');
    expect(input).toBeChecked();
    await user.keyboard('{Enter}');
    expect(input).not.toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
    for (const said of ['touch', undefined]) {
      rerender(
        <div data-nc-screen={said}>
          <Switch label="Email alerts" onChange={onChange} />
        </div>,
      );
      screen.getByRole('switch', { name: 'Email alerts' }).focus();
      await user.keyboard('{Enter}');
      expect(screen.getByRole('switch', { name: 'Email alerts' })).not.toBeChecked();
    }
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('leaves enter alone on a tv when the app took the key', async () => {
    const user = userEvent.setup();
    render(
      <div data-nc-screen="tv">
        <Switch label="Email alerts" onKeyDown={(e) => e.preventDefault()} />
      </div>,
    );
    const input = screen.getByRole('switch', { name: 'Email alerts' });
    input.focus();
    await user.keyboard('{Enter}');
    expect(input).not.toBeChecked();
  });

  it('comes in three sizes, medium unless it is told another', () => {
    const { container, rerender } = render(<Switch label="Email alerts" />);
    const root = () => container.querySelector('.nc-switch')!;
    expect(root()).toHaveClass('nc-switch--md');
    rerender(<Switch label="Email alerts" size="sm" />);
    expect(root()).toHaveClass('nc-switch--sm');
    rerender(<Switch label="Email alerts" size="lg" />);
    expect(root()).toHaveClass('nc-switch--lg');
    expect(root()).not.toHaveClass('nc-switch--md');
  });

  it('marks a switch that has its label: the row is the target a touch screen and a tv size', () => {
    const { container, rerender } = render(<Switch label="Email alerts" />);
    expect(container.querySelector('.nc-switch')).toHaveClass('nc-switch--labelled');
    rerender(<Switch aria-label="Email alerts" />);
    expect(container.querySelector('.nc-switch')).not.toHaveClass('nc-switch--labelled');
  });

  it('has no axe violations in any size or state', async () => {
    const { container } = render(
      <>
        <Switch label="Email alerts" size="sm" />
        <Switch label="Automatic updates" defaultChecked />
        <Switch label="Weekly summary" size="lg" defaultChecked />
        <Switch label="Debug logging" size="lg" disabled />
        <Switch aria-label="Maintenance mode" size="lg" />
      </>,
    );
    await expectNoAxeViolations(container);
  });
});
