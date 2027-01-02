// What design-kit cannot check (README.md, "Style and media").
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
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

// design/assets.json leaves out every folder of public/ that has an index.html,
// at any depth, with all that is in it. So a folder made by hand, or a picture
// put into a launch page, would escape the media check. The studio's manifest
// names every file of a page with its hash (qontinui-studio, launch/publish.py,
// gate_integrity); what it does not name did not come from `hub publish`.
function launchPageProblems() {
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'public'], { encoding: 'utf8' });
  const files = [...new Set(listed.split('\0'))].filter((f) => f && existsSync(f));
  const folders = files.filter((f) => /^public\/(?!media\/).+\/index\.html$/.test(f)).map((f) => dirname(f));
  const pages = folders.filter((d) => !folders.some((outer) => d.startsWith(`${outer}/`)));
  return pages.flatMap((page) => {
    const path = `${page}/launch-manifest.json`;
    let manifest = null;
    try {
      manifest = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      // Absent or not JSON: reported below.
    }
    if (manifest?.schema !== 'launch-bundle/1' || !manifest.files) {
      return [`${page}/ has an index.html but no launch-manifest.json with the schema launch-bundle/1, so \`hub publish\` did not make it. Put a page of the site into src/pages/ and its pictures into public/media/.`];
    }
    if (page !== `public/${manifest.product?.slug}`) {
      return [`${page}/ holds the launch page of \`${manifest.product?.slug}\`, which belongs in public/${manifest.product?.slug}/. Remove the copy.`];
    }
    const named = new Map(Object.entries(manifest.files).map(([f, sha]) => [`${page}/${f}`, sha]));
    const sha256 = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
    return [
      ...files
        .filter((f) => f.startsWith(`${page}/`) && f !== path && !named.has(f))
        .map((f) => `${f} is not named in ${path}. Remove it; a picture of the site goes into public/media/.`),
      ...[...named]
        .filter(([f, sha]) => !files.includes(f) || sha256(f) !== sha)
        .map(([f]) => `${f} is missing, or is not the file whose hash ${path} records. Delete it and restore it with git; only \`hub publish\` changes a launch page.`),
    ];
  });
}

describe('the launch pages in public/', () => {
  it('are what the studio published, file by file', () => {
    expect(launchPageProblems()).toEqual([]);
  });
});
