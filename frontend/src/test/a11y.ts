import axe from 'axe-core';

/**
 * Runs axe-core on a rendered container and returns readable violations,
 * so a failing assertion says what is wrong.
 * Colour contrast is skipped because jsdom doesn't compute styles.
 */
export async function findA11yViolations(container: Element) {
  const results = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.target.join(' ')).join(', ')})`,
  );
}
