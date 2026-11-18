/**
 * Bundled by esbuild (see scripts/build-browser-bundle.mjs) into a
 * dependency-free IIFE that defines `window.CareerCatalystDOM`. That
 * bundle is the single artifact both consumers inject/inline verbatim —
 * see src/index.ts's getBrowserBundleSource() and the chrome-extension's
 * generated content-script copy.
 */
export * from './primitives.js';
export * from './connect-with-note.js';
