import * as React from 'react';
import { cx } from '../../lib/cx';
import { pressOnTv } from '../../lib/screen';
import './Switch.css';

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  /** Label rendered beside the switch. */
  label?: React.ReactNode;
  /**
   * Where the label stands. `end`: after the track, the switch as wide as the two. `start`: before it,
   * the switch as wide as its container with the track at the end of the line, for a list of settings.
   * Without a `label` it changes nothing. Default end.
   */
  labelPlacement?: 'start' | 'end';
  /** `sm` for dense rows, `md` the usual one, `lg` the size a touch screen and a TV draw. Default md. */
  size?: 'sm' | 'md' | 'lg';
  /** Paint the track's edge in --state-error and set aria-invalid. A field's `error` sets it. */
  invalid?: boolean;
}

/**
 * Switch — a square on/off toggle. Blue track when on, square thumb that
 * slides. Honors the no-radius rule: even the thumb is square. On a screen
 * made for touch and on a tv it is drawn large whatever `size` says, and on a
 * tv Enter (the remote's OK) flips it as Space does.
 */
export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { label, labelPlacement = 'end', size = 'md', invalid, disabled, className, id, onKeyDown, ...rest },
  ref,
) {
  const first = label != null && labelPlacement === 'start';
  const text = label != null ? <span className="nc-switch__label">{label}</span> : null;
  return (
    <label
      className={cx(
        'nc-switch',
        `nc-switch--${size}`,
        // with a label the whole row is the target; a screen made for touch or a tv sizes the row by it.
        label != null && 'nc-switch--labelled',
        first && 'nc-switch--label-start',
        invalid && 'nc-switch--invalid',
        disabled && 'nc-switch--disabled',
        className,
      )}
    >
      {first ? text : null}
      <span className="nc-switch__track">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          role="switch"
          className="nc-switch__input"
          disabled={disabled}
          aria-invalid={invalid || undefined}
          {...rest}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            // a remote has no space bar: on a tv, ok (enter) flips the switch.
            pressOnTv(e);
          }}
        />
        <span className="nc-switch__fill" aria-hidden="true" />
        <span className="nc-switch__thumb" aria-hidden="true" />
      </span>
      {first ? null : text}
    </label>
  );
});
