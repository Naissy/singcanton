import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let html = fs.readFileSync(path.join(root, 'web/song/aa-mun/index.html'), 'utf8');
function replace(pattern, value, name) {
  const matches = [...html.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'))];
  if (matches.length !== 1) throw new Error(`Expected one ${name}, found ${matches.length}`);
  html = html.replace(pattern, value);
}
replace(/<title>[^<]*<\/title>/, '<title>{{TITLE}} · 粤唱粤识 SingCanton</title>', 'title');
replace(/site-glass\.css\?v=20261016-cover-colors/, 'site-glass.css?v={{CSS_VERSION}}', 'CSS version');
replace(/data-album="aa-mun"/, 'data-album="{{SLUG}}"', 'album slug');
replace(/<a class="cover" href="[^"]*"/, '<a class="cover" href="{{ALBUM_URL}}"', 'album link');
replace(/<img src="\.\.\/\.\.\/songs\/covers\/aa-mun\.webp" width="480" height="480" decoding="async" alt="[^"]*"/, '<img src="../../songs/covers/{{SLUG}}.webp" width="480" height="480" decoding="async" alt="{{COVER_ALT}}"', 'cover');
replace(/<h1>阿門<\/h1>/, '<h1>{{TITLE}}</h1>', 'heading');
replace(/<p class="meta">[^<]*<\/p>/, '<p class="meta">{{ARTIST}} · {{YEAR}}</p>', 'metadata');
replace(/<div class="tags"><span class="tag">[\s\S]*?<\/div>/, '<div class="tags">{{TAGS}}</div>', 'tags');
replace(/<p class="intro">[\s\S]*?<\/p>/, '{{INTRO}}', 'intro');
replace(/<p class="notice">[\s\S]*?<\/p>/, '{{NOTICE}}', 'notice');
replace(/(<script id="dictionary-data" type="application\/json">)[\s\S]*?(<\/script>)/, '$1{{DICTIONARY_DATA}}$2', 'dictionary');
replace(/(<script id="song-data" type="application\/json">)[\s\S]*?(<\/script>)/, '$1{{SONG_DATA}}$2', 'song');
const output = path.join(root, 'tools/templates/song-standard.html');
fs.mkdirSync(path.dirname(output), {recursive: true});
fs.writeFileSync(output, html);
console.log(output);
