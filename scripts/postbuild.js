import { copyFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const site = resolve('site');
copyFileSync(resolve(site, 'index.html'), resolve(site, '404.html'));
writeFileSync(resolve(site, '.nojekyll'), '');
