// Copies ONLY public website files into dist/, so backend code and secrets are never served.
import { rm, mkdir, cp } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist');
for (const item of ['index.html', 'favicon.png', '_headers', 'css', 'js', 'images']) {
  await cp(item, `dist/${item}`, { recursive: true });
}
