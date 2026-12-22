import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = (...parts) => path.join(root, 'src', ...parts);
const output = (...parts) => path.join(root, 'build', ...parts);

const config = { bundle: true, logLevel: 'warning', legalComments: 'none', minify: true, target: 'es2022', format: 'esm' };

const webFonts = /^@import url\('https:\/\/fonts\.googleapis\.com\/[^']+'\);/;
/** The Mac app ships the fonts, because it never loads anything from the web. */
const localFonts = [['DM Sans', '/fonts/dm-sans-latin.woff2', '400 700'], ['Inter', '/fonts/inter-latin.woff2', '400 800']];
const fontFaces = localFonts.map(([family, file, weights]) => `@font-face { font-family: "${family}"; src: url("${file}") format("woff2"); font-weight: ${weights}; }`).join('\n');
/** Loads the fonts together with the page, so that no text appears late. */
const fontPreloads = localFonts.map(([, file]) => `<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin>`).join('\n  ');

/** The page's files as { path: [content type, content] }. `desktop` builds them for the Mac app in macos/. */
export async function browserAssets({ desktop = false } = {}) {
  const browser = await build({
    ...config, entryPoints: [source('app.jsx')], write: false,
    define: { 'process.env.NODE_ENV': '"production"', 'process.env.PHD_DESKTOP': desktop ? '"1"' : '""' },
  });
  let html = await readFile(source('index.html'), 'utf8');
  let style = await readFile(source('style.css'), 'utf8');
  if (desktop) {
    if (!webFonts.test(style)) throw new Error('style.css no longer starts with the web font import that the Mac app replaces.');
    style = style.replace(webFonts, fontFaces);
    html = html.replace('</head>', `  ${fontPreloads}\n</head>`);
  }
  return {
    '/index.html': ['text/html; charset=utf-8', Buffer.from(html)],
    '/favicon.svg': ['image/svg+xml', await readFile(source('favicon.svg'))],
    '/style.css': ['text/css; charset=utf-8', Buffer.from(style + await readFile(source('cv/editor.css'), 'utf8'))],
    '/app.js': ['text/javascript; charset=utf-8', browser.outputFiles[0].contents],
  };
}

async function buildWebsite() {
  const assets = {
    ...await browserAssets(),
    '/live.json': ['application/json; charset=utf-8', await readFile(path.join(root, 'data', 'live', 'live.json')).catch(() => Buffer.from('{}'))],
  };
  await mkdir(output(), { recursive: true });
  const virtualAssets = Object.fromEntries(
    Object.entries(assets).map(([name, [contentType, content]]) => [name, { contentType, base64: gzipSync(content).toString('base64') }]),
  );
  await build({
    ...config, entryPoints: [source('worker.mjs')], outfile: output('worker.mjs'),
    plugins: [{
      name: 'embed-workspace-assets',
      setup(builder) {
        builder.onResolve({ filter: /generated-assets\.mjs$/ }, () => ({ path: 'assets', namespace: 'workspace' }));
        builder.onLoad({ filter: /^assets$/, namespace: 'workspace' }, () => ({ contents: `export default ${JSON.stringify(virtualAssets)};` }));
      },
    }],
  });
  for (const [name, [, data]] of Object.entries(assets)) await writeFile(output(name.slice(1)), data);
  console.log(`Built PhD Workspace in ${output()}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildWebsite();
