import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TextLink } from './TextLink';
import { expectNoAxeViolations } from '../../test/axe';

describe('TextLink', () => {
  it('is an anchor with the class nc-link and every attribute passed through', () => {
    render(
      <TextLink href="https://example.com/a" target="_blank" rel="noreferrer" data-x="1" aria-label="the report">
        report
      </TextLink>,
    );
    const link = screen.getByRole('link', { name: 'the report' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveClass('nc-link');
    expect(link).toHaveAttribute('href', 'https://example.com/a');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
    expect(link).toHaveAttribute('data-x', '1');
  });

  it('merges a className and keeps nc-link', () => {
    render(
      <TextLink href="https://example.com/a" className="mine">
        report
      </TextLink>,
    );
    const link = screen.getByRole('link', { name: 'report' });
    expect(link).toHaveClass('nc-link');
    expect(link).toHaveClass('mine');
  });

  it('forwards its ref to the anchor', () => {
    const ref = React.createRef<HTMLAnchorElement>();
    render(
      <TextLink ref={ref} href="https://example.com/a">
        report
      </TextLink>,
    );
    expect(ref.current).toBe(screen.getByRole('link', { name: 'report' }));
  });

  it('passes its handlers on', async () => {
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
    render(
      <TextLink href="https://example.com/a" onClick={onClick}>
        report
      </TextLink>,
    );
    await userEvent.click(screen.getByRole('link', { name: 'report' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <p>
        See the <TextLink href="https://example.com/a">report</TextLink>.
      </p>,
    );
    await expectNoAxeViolations(container);
  });
});
