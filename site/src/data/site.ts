// facts every page shares. the versions come from site/versions.json, so the
// install line and the footer follow a release without an edit here.
import versions from '../../versions.json';
import { VERSIONS_PAGE } from '../../versions.mjs';

/** the site's base path, with its trailing slash: "/design-system/". */
export const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;

/** a path inside the guidelines site: url('styles/colour/') -> "/design-system/styles/colour/". */
export const url = (path = '') => `${BASE}${path.replace(/^\//, '')}`;

/** the react subsite (the storybook). */
export const REACT = url('react/');

/** a page of the react subsite by its storybook id: reactDocs('components-actions-button'). */
export const reactDocs = (id: string) => `${REACT}?path=/docs/${id}--docs`;

export const REPO = 'https://github.com/nalet/design-system';

/**
 * the release this build is, or null: the build of main is the unreleased
 * work. a build is a release when what builds it says so, which is
 * site/scripts/place-build.mjs building a tag (PUBLIC_SITE_RELEASE=0.5.0);
 * package.json can't tell, it keeps the last release's number until the next.
 */
export const RELEASE: string | null = import.meta.env.PUBLIC_SITE_RELEASE || null;

/** the release an app installs: this build's own when it is one, the newest when it is main's. */
export const VERSION: string = RELEASE ?? versions.versions[0].version;
export const INSTALL = `npm i ${REPO}/releases/download/v${VERSION}/nalet-design-system-${VERSION}.tgz`;

/** the page that lists every version. */
export const VERSIONS = url(VERSIONS_PAGE);
