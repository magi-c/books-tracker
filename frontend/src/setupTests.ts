// Adds DOM matchers such as toBeInTheDocument / toHaveFocus to Vitest's expect.
import '@testing-library/jest-dom/vitest';

// jsdom has no canvas. axe-core probes canvas to measure text, which makes jsdom log
// "Not implemented: HTMLCanvasElement.prototype.getContext". Returning null is what
// jsdom effectively does anyway (axe skips the canvas checks), just without the error.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
