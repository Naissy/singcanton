import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageRoot = path.join(root, 'web/song');
const libraryHtml = fs.readFileSync(path.join(root, 'web/songs/index.html'), 'utf8');

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
}

function requiredMatch(source, expression, label) {
  const match = source.match(expression);
  if (!match) throw new Error(`Missing ${label}`);
  return match;
}

function libraryCards() {
  const raw = requiredMatch(libraryHtml, /<script id="library-data" type="application\/json">([\s\S]*?)<\/script>/, 'library-data')[1];
  const songs = JSON.parse(raw);
  const cards = new Map(songs.map(song => [song.slug, song]));
  if (cards.size !== songs.length) throw new Error('Duplicate library slug');
  return cards;
}

function scriptPart(html, id) {
  const match = requiredMatch(html, new RegExp(`<script id="${id}" type="application/json">([\\s\\S]*?)<\\/script>`), id);
  const openingLength = match[0].indexOf('>') + 1;
  return {start: match.index, bodyStart: match.index + openingLength, body: match[1], end: match.index + match[0].length};
}

function extractPage(slug, card) {
  const html = fs.readFileSync(path.join(pageRoot, slug, 'index.html'), 'utf8');
  const dictionaryPart = scriptPart(html, 'dictionary-data');
  const songPart = scriptPart(html, 'song-data');
  if (dictionaryPart.end > songPart.start) throw new Error(`Unexpected script order: ${slug}`);
  const rawDictionary = dictionaryPart.body;
  const rawSong = songPart.body;
  const dictionary = JSON.parse(rawDictionary);
  const song = JSON.parse(rawSong);
  const noticeHtml = html.match(/<p class="notice">[\s\S]*?<\/p>/)?.[0] || '';
  const introHtml = html.match(/<p class="intro">[\s\S]*?<\/p>/)?.[0] || '';
  const cssVersion = html.match(/site-glass\.css\?v=([^" ]+)/)?.[1] || null;
  const sources = [...noticeHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, tag, label]) => ({
    role: 'reference', label: label.replace(/<[^>]+>/g, ''), url: attributes(tag).href?.replaceAll('&amp;', '&') || ''
  }));
  const staticLinkHtml = requiredMatch(libraryHtml,
    new RegExp(`<a href="\\.\\.\\/song\\/${slug}\\/index\\.html"[^>]*>[\\s\\S]*?<\\/a>`), `${slug} static library link`)[0];
  const render = {
    variant: slug === 'hei-fun-nei' ? 'legacy' : 'modern', cssVersion, introHtml, noticeHtml,
    libraryIndex: libraryOrder.indexOf(slug), staticLinkHtml,
    shell: {
      beforeDictionary: html.slice(0, dictionaryPart.bodyStart),
      between: html.slice(dictionaryPart.bodyStart + rawDictionary.length, songPart.bodyStart),
      afterSong: html.slice(songPart.bodyStart + rawSong.length)
    }
  };
  if (JSON.stringify(song) !== rawSong) render.songJsonRaw = rawSong;
  if (JSON.stringify(dictionary) !== rawDictionary) render.dictionaryJsonRaw = rawDictionary;
  const voice = song.ttsVoice || null;
  return {
    slug, song, dictionary, library: card,
    audio: {
      ready: song.audioReady ?? false,
      voice,
      localSyllableRoot: '../../jyutping-audio/public/audio/',
      edgeRoot: voice === 'WanLung' ? '../../tts-samples/edge/wan-lung/' : '../../tts-samples/edge/'
    },
    sources, render
  };
}

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
if (outIndex >= 0 && !args[outIndex + 1]) throw new Error('--out needs a directory');
const output = outIndex >= 0 ? path.resolve(args[outIndex + 1]) : path.join(root, 'data/songs');
const cards = libraryCards();
const libraryOrder = [...cards.keys()];
const slugs = fs.readdirSync(pageRoot, {withFileTypes: true})
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(pageRoot, entry.name, 'index.html')))
  .map(entry => entry.name).sort();
if (cards.size !== slugs.length) throw new Error(`Card/page count mismatch: ${cards.size}/${slugs.length}`);
fs.mkdirSync(output, {recursive: true});
for (const slug of slugs) {
  const card = cards.get(slug);
  if (!card) throw new Error(`Missing library card: ${slug}`);
  fs.writeFileSync(path.join(output, `${slug}.json`), JSON.stringify(extractPage(slug, card), null, 2) + '\n');
}
if (outIndex < 0) {
  const collections = scriptPart(libraryHtml, 'collections-data');
  const library = scriptPart(libraryHtml, 'library-data');
  const links = requiredMatch(libraryHtml, /(<section id="static-song-links"[\s\S]*?<h2>全部歌曲<\/h2>)([\s\S]*?)(<\/section>)/, 'static song links');
  const template = libraryHtml.slice(0, links.index) + links[1] + '{{STATIC_LINKS}}' + links[3] + libraryHtml.slice(links.index + links[0].length);
  const templateWithData = template.replace(library.body, '{{LIBRARY_DATA}}').replace(collections.body, '{{COLLECTIONS_DATA}}');
  fs.mkdirSync(path.join(root, 'tools/templates'), {recursive: true});
  fs.writeFileSync(path.join(root, 'tools/templates/library.html'), templateWithData);
  fs.writeFileSync(path.join(root, 'data/collections.json'), JSON.stringify(JSON.parse(collections.body), null, 2) + '\n');
}
console.log(`Extracted ${slugs.length} song data files to ${output}`);
