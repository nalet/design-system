import { describe, expect, it } from 'vitest';
import checkbox from '../components/Checkbox/Checkbox.css?raw';
import switchCss from '../components/Switch/Switch.css?raw';

// jsdom cannot compute a cascade or force colours, so the forced-colours look is held as
// text. a real browser with forced colours on measured it (see the pull request).

interface Rule {
  selectors: string[];
  decls: Record<string, string>;
}

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** the text between the braces of the first `@media (forced-colors: active)` block. */
const forcedBlock = (css: string): string => {
  const text = strip(css);
  const at = text.indexOf('@media (forced-colors: active)');
  expect(at).toBeGreaterThan(-1);
  let depth = 0;
  let from = -1;
  for (let i = at; i < text.length; i++) {
    if (text[i] === '{') {
      if (depth === 0) from = i + 1;
      depth++;
    } else if (text[i] === '}') {
      depth--;
      if (depth === 0) return text.slice(from, i);
    }
  }
  throw new Error('the forced-colours block does not close');
};

const rules = (css: string): Rule[] =>
  [...strip(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selectors: m[1].split(',').map((s) => s.replace(/\s+/g, ' ').trim()),
    decls: Object.fromEntries(
      m[2]
        .split(';')
        .map((d) => d.trim())
        .filter(Boolean)
        .map((d) => {
          const i = d.indexOf(':');
          return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
        }),
    ),
  }));

/** the value of `prop` in the last rule of `css` that lists exactly `selector`. */
const valueOf = (css: string, selector: string, prop: string): string | undefined =>
  rules(css)
    .filter((r) => r.selectors.includes(selector))
    .map((r) => r.decls[prop])
    .filter((v) => v !== undefined)
    .pop();

describe('checkbox in forced colours', () => {
  const block = forcedBlock(checkbox);
  const mark = '.nc-checkbox__mark';
  const on = '.nc-checkbox__input:checked + .nc-checkbox__mark';
  const mixed = '.nc-checkbox__input:indeterminate + .nc-checkbox__mark';

  it('has a block of its own', () => {
    expect(block.length).toBeGreaterThan(0);
  });

  it('draws an unticked box as an edge in CanvasText round a Canvas ground', () => {
    expect(valueOf(block, mark, 'border-color')).toBe('CanvasText');
    expect(valueOf(block, mark, 'background')).toBe('Canvas');
  });

  it('fills a ticked box with Highlight and draws its tick in HighlightText', () => {
    expect(valueOf(block, on, 'background')).toBe('Highlight');
    expect(valueOf(block, on, 'color')).toBe('HighlightText');
  });

  it('draws an indeterminate box as a ticked one', () => {
    expect(valueOf(block, mixed, 'background')).toBe('Highlight');
    expect(valueOf(block, mixed, 'color')).toBe('HighlightText');
  });

  it('draws a disabled box with edge and tick in GrayText, undimmed', () => {
    const off = '.nc-checkbox--disabled .nc-checkbox__mark';
    expect(valueOf(block, off, 'border-color')).toBe('GrayText');
    expect(valueOf(block, off, 'color')).toBe('GrayText');
    expect(valueOf(block, `.nc-checkbox--disabled ${on}`, 'color')).toBe('GrayText');
    expect(valueOf(block, `.nc-checkbox--disabled ${mixed}`, 'color')).toBe('GrayText');
    expect(valueOf(block, '.nc-checkbox--disabled', 'opacity')).toBe('1');
  });

  it('draws the error edge in CanvasText, ticked or not', () => {
    expect(valueOf(block, '.nc-checkbox--invalid .nc-checkbox__mark', 'border-color')).toBe('CanvasText');
    expect(valueOf(block, `.nc-checkbox--invalid ${on}`, 'border-color')).toBe('CanvasText');
  });

  it('keeps the focus ring in a system colour', () => {
    expect(valueOf(block, '.nc-checkbox__input:focus-visible + .nc-checkbox__mark', 'outline-color')).toBe('CanvasText');
  });

  it('hides the tick while the box is off with visibility, not with a transparent colour', () => {
    expect(valueOf(checkbox, '.nc-checkbox__mark svg', 'visibility')).toBe('hidden');
    expect(valueOf(checkbox, `${on} svg`, 'visibility')).toBe('visible');
    expect(valueOf(checkbox, `${mixed} svg`, 'visibility')).toBe('visible');
    expect(strip(checkbox)).not.toMatch(/:\s*transparent/);
  });

  it('shows no tick in the forced block by hiding or showing it again', () => {
    expect(block).not.toMatch(/visibility|opacity:\s*0/);
  });

  it('sets no colour by forced-color-adjust: system colours are kept as written', () => {
    expect(strip(checkbox)).not.toMatch(/forced-color-adjust/);
  });
});

describe('switch in forced colours', () => {
  const block = forcedBlock(switchCss);
  const track = '.nc-switch__track';
  const onTrack = '.nc-switch__track:has(.nc-switch__input:checked)';
  const thumb = '.nc-switch__thumb';
  const onThumb = '.nc-switch__input:checked + .nc-switch__thumb';

  it('has a block of its own', () => {
    expect(block.length).toBeGreaterThan(0);
  });

  it('draws off as an edge in CanvasText round a Canvas ground, with a CanvasText thumb', () => {
    expect(valueOf(block, track, 'border-color')).toBe('CanvasText');
    expect(valueOf(block, track, 'background')).toBe('Canvas');
    expect(valueOf(block, thumb, 'background')).toBe('CanvasText');
  });

  it('draws on as a Highlight ground with a HighlightText thumb', () => {
    expect(valueOf(block, onTrack, 'background')).toBe('Highlight');
    expect(valueOf(block, onTrack, 'border-color')).toBe('Highlight');
    expect(valueOf(block, onThumb, 'background')).toBe('HighlightText');
  });

  it('draws a disabled switch in GrayText, undimmed, off and on', () => {
    expect(valueOf(block, '.nc-switch--disabled .nc-switch__track', 'border-color')).toBe('GrayText');
    expect(valueOf(block, `.nc-switch--disabled ${onTrack}`, 'border-color')).toBe('GrayText');
    expect(valueOf(block, '.nc-switch--disabled .nc-switch__thumb', 'background')).toBe('GrayText');
    expect(valueOf(block, `.nc-switch--disabled ${onThumb}`, 'background')).toBe('GrayText');
    expect(valueOf(block, '.nc-switch--disabled', 'opacity')).toBe('1');
  });

  it('draws the error edge in CanvasText when off and keeps the Highlight ground when on', () => {
    expect(valueOf(block, '.nc-switch--invalid .nc-switch__track', 'border-color')).toBe('CanvasText');
    expect(valueOf(block, `.nc-switch--invalid ${onTrack}`, 'background')).toBe('Highlight');
  });

  it('keeps the focus ring visible against both grounds', () => {
    expect(valueOf(block, '.nc-switch__input:focus-visible + .nc-switch__thumb', 'outline-color')).toBe('CanvasText');
    expect(valueOf(block, '.nc-switch__input:checked:focus-visible + .nc-switch__thumb', 'outline-color')).toBe('HighlightText');
  });

  it('sets no colour by forced-color-adjust: system colours are kept as written', () => {
    expect(strip(switchCss)).not.toMatch(/forced-color-adjust/);
  });
});
