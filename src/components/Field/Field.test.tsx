import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Field } from './Field';
import { Input } from '../Input/Input';
import { Switch } from '../Switch/Switch';
import { Checkbox } from '../Checkbox/Checkbox';
import { expectNoAxeViolations } from '../../test/axe';

describe('Field', () => {
  it('marks the control invalid on an error, and keeps an invalid control invalid without one', () => {
    const { rerender } = render(
      <Field label="Storage floor" error="Must be a number">
        <Input />
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Storage floor' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Must be a number');
    rerender(
      <Field label="Storage floor">
        <Input invalid />
      </Field>,
    );
    expect(screen.getByRole('textbox', { name: 'Storage floor' })).toHaveAttribute('aria-invalid', 'true');
    rerender(
      <Field label="Storage floor" hint="In GB">
        <Input />
      </Field>,
    );
    expect(screen.getByRole('textbox', { name: 'Storage floor' })).not.toHaveAttribute('aria-invalid');
  });

  describe.each([
    ['a switch', 'switch', <Switch key="s" />],
    ['a checkbox', 'checkbox', <Checkbox key="c" />],
  ])('%s in a field with an error', (_name, role, control) => {
    it('keeps `invalid` off every element and logs nothing', () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { container } = render(
        <Field label="Notify me" error="Pick one">
          {control}
        </Field>,
      );
      const input = screen.getByRole(role, { name: 'Notify me' });
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription('Pick one');
      expect(container.querySelectorAll('[invalid]')).toHaveLength(0);
      // the control draws the error state: its wrapper carries the --invalid class.
      expect(container.querySelector('label[class*="--invalid"]')).not.toBeNull();
      expect(logged).not.toHaveBeenCalled();
      logged.mockRestore();
    });

    it('sets no aria-invalid without an error, and keeps one that was passed', () => {
      const { rerender } = render(
        <Field label="Notify me">{control}</Field>,
      );
      expect(screen.getByRole(role)).not.toHaveAttribute('aria-invalid');
      rerender(<Field label="Notify me">{React.cloneElement(control, { invalid: true })}</Field>);
      expect(screen.getByRole(role)).toHaveAttribute('aria-invalid', 'true');
      rerender(<Field label="Notify me">{React.cloneElement(control, { 'aria-invalid': 'grammar' })}</Field>);
      expect(screen.getByRole(role)).toHaveAttribute('aria-invalid', 'grammar');
    });
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <Field label="Storage floor" error="Must be a number" required>
        <Input />
      </Field>,
    );
    await expectNoAxeViolations(container);
  });
});
