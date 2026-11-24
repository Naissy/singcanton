import fs from 'node:fs';
import {applySeo} from '../web/seo-meta.mjs';
import path from 'node:path';
import {renderLibrary, renderCatalog} from './library-page.mjs';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const outAt = args.indexOf('--out');
const onlyAt = args.indexOf('--only');
const dataAt = args.indexOf('--data');
const allowed = new Set(['--check', '--out', '--only', '--data']);
if (args.some((arg, index) => arg.startsWith('--') && !allowed.has(arg)) ||
    (outAt >= 0 && (!args[outAt + 1] || args[outAt + 1].startsWith('--'))) ||
    (onlyAt >= 0 && (!args[onlyAt + 1] || args[onlyAt + 1].startsWith('--'))) ||
    (dataAt >= 0 && (!args[dataAt + 1] || args[dataAt + 1].startsWith('--'))) ||
    (check && outAt >= 0)) throw new Error('Usage: build.mjs [--check | --out DIR] [--only SLUG]');
const output = outAt >= 0 ? path.resolve(args[outAt + 1]) : path.join(root, 'web');
const only = onlyAt >= 0 ? args[onlyAt + 1] : null;
const dataDir = dataAt >= 0 ? path.resolve(args[dataAt + 1]) : path.join(root, 'data/songs');
const files = fs.readdirSync(dataDir).filter(name => name.endsWith('.json')).sort();
const songs = files.map(name => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8')));
const seen = new Set();
const outputs = [];

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function encoded(value, raw, label) {
  if (raw === undefined) return JSON.stringify(value);
  requireValue(JSON.stringify(JSON.parse(raw)) === JSON.stringify(value), `Stale raw JSON: ${label}`);
  return raw;
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function updateLegacyPlayback(html) {
  return html
    .replace(/<strong>发音版本<\/strong>\s*<div class="source-tabs"[^>]*>.*?<\/div>/s, '')
    .replace('<div id="audio-content" role="tabpanel" aria-labelledby="source-local">', '<div id="audio-content">')
    .replace(/<p id="source-note" class="source-note">.*?<\/p>/s, '<p id="source-note" class="source-note">微软粤语朗读</p>')
    .replace(/<script src="\.\.\/syllable-onsets\.js[^"]*"><\/script>/, '<script src="../microsoft-syllables.js?v=1"></script>')
    .replace(/<script src="\.\.\/learning\.js[^"]*"><\/script>/, '<script src="../learning.js?v=microsoft-timing-1"></script>')
    .replace('<script src="../learning-refined.js">', '<script src="../learning-refined.js?v=microsoft-timing-1">')
    .replace('href="../learning-refined.css"', 'href="../learning-refined.css?v=microsoft-timing-1"')
    .replace('选择发音版本后，点粤拼听当前版本的单字发音', '点粤拼听单字发音')
    .replace('微软合成单字可能读错多音字；学习目标读音时请对照本地版的粤拼音节录音。', '个别多音字请结合整句发音学习。');
}

function standardPage(item) {
  const {slug, song, dictionary, library, render} = item;
  requireValue(render?.variant === 'standard', `Missing shell or standard variant: ${slug}`);
  requireValue(render.albumUrl && render.coverAlt && render.noticeHtml, `Missing standard page metadata: ${slug}`);
  let html = fs.readFileSync(path.join(root, 'tools/templates/song-standard.html'), 'utf8');
  const replacements = {
    SLUG: escapeHtml(slug), TITLE: escapeHtml(song.title), ARTIST: escapeHtml(song.artist),
    YEAR: escapeHtml(library.year), CSS_VERSION: escapeHtml(render.cssVersion || ''), ALBUM_URL: escapeHtml(render.albumUrl),
    COVER_ALT: escapeHtml(render.coverAlt), TAGS: render.tagHtml || '',
    INTRO: render.introHtml || '', NOTICE: render.noticeHtml,
    DICTIONARY_DATA: encoded(dictionary, render.dictionaryJsonRaw, `${slug} dictionary`),
    SONG_DATA: encoded(song, render.songJsonRaw, `${slug} song`)
  };
  for (const [key, value] of Object.entries(replacements)) {
    const token = `{{${key}}}`;
    requireValue(html.includes(token), `Missing standard template token: ${key}`);
    html = html.replaceAll(token, value);
  }
  return html;
}

for (const item of songs) {
  const {slug, song, dictionary, library, audio, render} = item;
  requireValue(typeof slug === 'string' && /^[a-z0-9-]+$/.test(slug), `Invalid slug: ${slug}`);
  requireValue(!seen.has(slug), `Duplicate slug: ${slug}`);
  seen.add(slug);
  requireValue(library?.slug === slug, `Library slug mismatch: ${slug}`);
  requireValue(library.title === song?.title && library.artist === song?.artist, `Library title/artist mismatch: ${slug}`);
  requireValue(audio?.ready === Boolean(song?.audioReady) && audio?.voice === (song?.ttsVoice || null), `Audio metadata mismatch: ${slug}`);
  requireValue(song && dictionary && render, `Missing song fields: ${slug}`);
  requireValue(render.catalogVersionOf === undefined
    ? Number.isInteger(render.libraryIndex)
    : !Object.hasOwn(render, 'libraryIndex'), `Invalid catalog position: ${slug}`);
  if (render.shell) for (const key of ['beforeDictionary', 'between', 'afterSong'])
    requireValue(typeof render.shell[key] === 'string', `Missing ${key}: ${slug}`);
  requireValue(typeof render.staticLinkHtml === 'string', `Missing static link: ${slug}`);
  requireValue(render.staticLinkHtml.includes(`../song/${slug}/index.html`), `Static link slug mismatch: ${slug}`);
  if (only && slug !== only) continue;
  const html = render.shell ? updateLegacyPlayback(
    render.shell.beforeDictionary + encoded(dictionary, render.dictionaryJsonRaw, `${slug} dictionary`) +
    render.shell.between + encoded(song, render.songJsonRaw, `${slug} song`) + render.shell.afterSong
  ) : standardPage(item);
  outputs.push([path.join(output, 'song', slug, 'index.html'), html]);
}
requireValue(!only || seen.has(only), `Unknown slug: ${only}`);

const catalogSongs = songs.filter(item => item.render.catalogVersionOf === undefined);
const catalogSlugs = new Set(catalogSongs.map(item => item.slug));
for (const {slug, render} of songs) {
  if (render.catalogVersionOf !== undefined) {
    requireValue(catalogSlugs.has(render.catalogVersionOf), `Invalid catalog song for version: ${slug}`);
  }
}
const ordered = catalogSongs.sort((a, b) => a.render.libraryIndex - b.render.libraryIndex);
requireValue(ordered.every((item, index) => item.render.libraryIndex === index), 'Invalid library order');
const template = fs.readFileSync(path.join(root, 'tools/templates/library.html'), 'utf8');
const collections = JSON.parse(fs.readFileSync(path.join(root, 'data/collections.json'), 'utf8'));
for (const token of ['{{STATIC_LINKS}}', '{{LIBRARY_DATA}}', '{{COLLECTIONS_DATA}}', '{{LIBRARY_SUMMARY}}'])
  requireValue(template.split(token).length === 2, `Invalid library template token: ${token}`);
const profiles = JSON.parse(fs.readFileSync(path.join(root, 'web/discover/artists.json'), 'utf8'));
const links = ordered.map(item => item.render.staticLinkHtml);
const libraryHtml = renderLibrary(template, ordered.map(item => item.library), links, collections, profiles);
outputs.push([path.join(output, 'songs/catalog.html'), renderCatalog(links)]);
outputs.push([path.join(output, 'songs/index.html'), libraryHtml]);
outputs.push([path.join(output, 'songs/songs.json'), JSON.stringify(ordered.map(item => item.library), null, 2) + '\n']);

let mismatches = 0;
for (const [filename, original] of outputs) {
  const html = filename.endsWith('.html') ? applySeo(original, path.relative(output, filename).split(path.sep).join('/')) : original;
  if (check) {
    if (!fs.existsSync(filename) || !fs.readFileSync(filename).equals(Buffer.from(html))) {
      console.error(`Mismatch: ${path.relative(root, filename)}`);
      mismatches++;
    }
  } else {
    fs.mkdirSync(path.dirname(filename), {recursive: true});
    fs.writeFileSync(filename, html);
  }
}
if (mismatches) process.exitCode = 1;
else console.log(`${check ? 'Verified' : 'Built'} ${outputs.length} files`);
