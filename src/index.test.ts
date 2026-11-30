// the package's entry: the names it exports.
import { describe, expect, it } from 'vitest';
import * as ds from './index';

describe('the old names', () => {
  it('are gone in 0.5.0, as 0.4.0 announced', () => {
    for (const old of ['ObjectStatus', 'OBJECT_STATES', 'MessageStrip', 'IllustratedMessage']) {
      expect(ds, old).not.toHaveProperty(old);
    }
  });

  it('left the names that replaced them', () => {
    expect(ds.Status).toBeDefined();
    expect(ds.STATES).toBeDefined();
    expect(ds.Banner).toBeDefined();
    expect(ds.EmptyState).toBeDefined();
  });
});
