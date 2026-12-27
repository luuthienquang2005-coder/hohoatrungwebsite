import { mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve('index.html');
if (!existsSync(src)) {
  throw new Error('Missing index.html in project root');
}
mkdirSync(resolve('dist'), { recursive: true });
copyFileSync(src, resolve('dist', 'index.html'));
console.log('[build] Copied index.html -> dist/index.html');
