// Components import their stylesheet for its side effect (Vite bundles it).
// TypeScript 6+ checks side-effect imports, so declare the CSS module shape.
declare module '*.css';
// a test may read a stylesheet's text
declare module '*.css?raw' {
  const text: string;
  export default text;
}
