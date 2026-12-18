import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {applySeo, pageMetadata, sitemap, ORIGIN} from './seo-meta.mjs';
import {connect, forSearch, removeExtras, songIndex} from './seo-discovery.mjs';
import {publishGuides} from './seo-guides.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const rootAt = args.indexOf('--root');
if (rootAt >= 0 && (!args[rootAt + 1] || args[rootAt + 1].startsWith('--'))) throw new Error('--root requires a directory');
const root = rootAt < 0 ? path.dirname(fileURLToPath(import.meta.url)) : path.resolve(args[rootAt + 1]);
if (args.some(arg => arg.startsWith('--') && !['--check','--root'].includes(arg))) throw new Error('Usage: seo-build.mjs [--check] [--root DIR]');
const files = ['index.html', 'songs/index.html', 'songs/catalog.html', 'learn/index.html', 'artists/index.html', 'credits/index.html', 'words/index.html', 'account/index.html', 'support/index.html', 'about/index.html', 'contact/index.html'];
for (const dir of ['song', 'artists']) {
  if (!fs.existsSync(path.join(root, dir))) continue;
  for (const entry of fs.readdirSync(path.join(root, dir), {withFileTypes:true})) {
    if (entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name)) files.push(`${dir}/${entry.name}/index.html`);
  }
}
const exists = file => fs.existsSync(path.join(root,file));
const data = file => JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const hasGuides = exists('learn/index.html') && exists('learn/data/content.json');
const catalog = exists('songs/songs.json') ? data('songs/songs.json') : [];
const index = songIndex(catalog, new Set(files.filter(exists)));
let changes = 0, scanned = 0;
const publicPaths = [];
function write(relative, content) {
  const target = path.join(root, relative);
  if (fs.existsSync(target) && fs.readFileSync(target, 'utf8') === content) return;
  changes++;
  if (check) console.error(`SEO mismatch: ${relative}`);
  else {
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target, content);
  }
}
for (const relative of [...new Set(files)].sort()) {
  const filename = path.join(root, relative);
  if (!fs.existsSync(filename)) continue;
  const html = removeExtras(fs.readFileSync(filename, 'utf8'));
  const metadata = pageMetadata(html, relative);
  if (!metadata) continue;
  const rich = forSearch(metadata, relative, html);
  const updated = connect(applySeo(html, relative, rich),relative,rich,index,hasGuides);
  scanned++;
  write(relative, updated);
  if (!metadata.privatePage && !metadata.redirect && !/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(updated)) publicPaths.push(relative);
}
if (hasGuides) {
  const generated = publishGuides(data('learn/data/content.json'), exists, write);
  publicPaths.push(...generated);
  scanned += generated.length;
}
write('sitemap.xml', sitemap(publicPaths));
const robotsPath = path.join(root, 'robots.txt');
const robots = fs.existsSync(robotsPath) ? fs.readFileSync(robotsPath, 'utf8') : 'User-agent: *\nAllow: /\n';
const withoutMap = robots.replace(/^Sitemap:\s*https:\/\/singcanton\.com\/sitemap\.xml\s*$/gim, '').trimEnd();
write('robots.txt', withoutMap + '\n\nSitemap: ' + ORIGIN + '/sitemap.xml\n');
console.log(`${check ? 'Checked' : 'Updated'} SEO for ${scanned} pages; ${changes} files ${check ? 'need updates' : 'changed'}.`);
if (check && changes) process.exitCode = 1;
