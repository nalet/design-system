import * as React from 'react';
import { cx } from '../../lib/cx';
import { useLanguage } from '../../lib/language';
import '../../lib/a11y.css';
import './Facts.css';

export interface Fact {
  /** The fact's name, in a word or two: "size", "last checked". */
  name: React.ReactNode;
  /** Its value: a number with its unit, a date, a name, a status. An empty value shows the empty text. */
  value: React.ReactNode;
  /** A stable key, where two facts could share a name. Default: the fact's place in the list. */
  id?: string;
}

export interface FactsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The facts, in the order they are read. */
  items: readonly Fact[];
  /** Where a name stands: beside its value (the default) or above it. */
  layout?: 'beside' | 'above';
  /** How many facts stand side by side where there is room. Default 1. */
  columns?: 1 | 2 | 3;
  /**
   * What an empty value shows, and what a screen reader reads. Default an em
   * dash, read as "no value" in the page's language. An empty or blank text
   * counts as not given: the default applies.
   */
  emptyText?: string;
}

const isEmpty = (value: React.ReactNode) => value == null || value === '' || typeof value === 'boolean';

/**
 * Facts — what is known about one thing, outside a table: a list of names
 * and their values, one fact a pair. A description list, so a screen reader
 * reads each name with its value; given a name of its own, it is a group.
 */
export const Facts = React.forwardRef<HTMLDivElement, FactsProps>(function Facts(
  { items, layout = 'beside', columns = 1, emptyText, className, ...rest },
  ref,
) {
  const { words } = useLanguage();
  const named = rest['aria-label'] != null || rest['aria-labelledby'] != null;
  return (
    <div
      ref={ref}
      role={named ? 'group' : undefined}
      className={cx('nc-facts', `nc-facts--${layout}`, columns > 1 && `nc-facts--cols-${columns}`, className)}
      {...rest}
    >
      <dl className="nc-facts__list">
        {items.map((fact, i) => (
          <div key={fact.id ?? i} className="nc-facts__item">
            <dt className="nc-facts__name">{fact.name}</dt>
            <dd className={cx('nc-facts__value', isEmpty(fact.value) && 'nc-facts__value--empty')}>
              {isEmpty(fact.value) ? (
                emptyText != null && emptyText.trim() !== '' ? (
                  emptyText
                ) : (
                  <>
                    <span aria-hidden="true">—</span>
                    <span className="nc-sr-only">{words.facts.noValue}</span>
                  </>
                )
              ) : (
                fact.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
});
