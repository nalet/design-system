import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// unit + accessibility tests. jsdom renders the components; axe-core checks
// each rendered state (colour contrast is not computable in jsdom — the token
// test covers it, and the storybook a11y addon checks it in a real browser).
// site/**: the guidelines site's own logic, such as the old-url redirects.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // stylesheets are empty in a test, except the ones a test reads as text (`?raw`)
    css: { include: [/ProgressBar\.css/, /Worklist\.css/, /DataTable\.css/, /Table\.css/, /cells\.css/, /a11y\.css/, /link\.css/, /Checkbox\.css/, /Switch\.css/, /FilterBar\.css/, /MultiSelect\.css/, /TopBar\.css/, /screens\.css/] },
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tokens/**/*.test.ts', 'site/**/*.test.ts', 'tools/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'site/dist/**', 'site/published/**'],
  },
});
