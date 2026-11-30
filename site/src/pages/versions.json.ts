// /design-system/versions.json: which build is published where, and every
// release. the version switcher reads it; it is site/versions.json as it is.
import versions from '../../versions.json';

export function GET() {
  return new Response(JSON.stringify(versions), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
