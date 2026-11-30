// /design-system/versions.js: the version switcher, one plain script for every
// page of every build. see site/switcher.mjs.
import tokens from '../../../src/styles/tokens.css?raw';
import font from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2?url';
import { script, style } from '../../switcher.mjs';

export function GET() {
  return new Response(script({ css: style(tokens), font }), {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  });
}
