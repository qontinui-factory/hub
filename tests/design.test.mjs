// What design-kit cannot check in src/styles/site.css (README.md, "Style and media").
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/site.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = readFileSync('src/design/tokens.css', 'utf8');
const layout = readFileSync('src/layouts/Gallery.astro', 'utf8');

describe('the stylesheet', () => {
  it('reads only variables that src/design/tokens.css has', () => {
    const used = new Set(css.match(/--dk-[\w-]+/g));
    expect(used.size).toBeGreaterThan(0);
    expect([...used].filter((name) => !tokens.includes(`  ${name}: `))).toEqual([]);
    expect(layout).toContain("import '../design/tokens.css';");
  });

  it('states the breakpoint of design/language.dtcg.json in its media query', () => {
    const breakpoint = tokens.match(/--dk-layout-breakpoint-md: (\S+);/)[1];
    expect(css.match(/\(min-width: [^)]+\)/g)).toEqual([`(min-width: ${breakpoint})`]);
  });

  it('takes its colours from @qontinui/design-tokens only', () => {
    expect(css.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab|color-mix)a?\(|--dk-color-[\w-]+/gi)).toBeNull();
  });
});
