const aliases = {'陈奕迅':'陳奕迅','陈慧娴':'陳慧嫻','邓紫棋':'鄧紫棋'};
const normalize = name => aliases[name] || name;
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');

export function libraryPayload(catalog, profiles = {}) {
  const artists = new Map();
  for (const song of catalog) {
    const name = normalize(song.artist);
    const row = artists.get(name) || {name, count: 0, latest: song, first: song};
    row.count++;
    if (song.year > row.latest.year) row.latest = song;
    artists.set(name, row);
  }
  const popular = [...artists.values()].sort((a,b) => b.count-a.count || b.latest.year-a.latest.year).slice(0,10);
  const names = new Set([...popular.map(a => a.name),'MC 張天賦','Gareth.T','李昊','張學友','張國榮','梅艷芳']);
  const discovery = [...names].map(name => {
    const artist = artists.get(name);
    return {name, ...profiles[name], songCount: artist?.count || 0, own: artist ? [artist.first] : []};
  });
  return {songs: catalog.slice(0,12), summary: {count:catalog.length, popular, discovery}};
}

export function renderLibrary(template, catalog, links, collections, profiles) {
  const payload = libraryPayload(catalog, profiles);
  return template
    .replaceAll('{{SONG_COUNT}}', String(catalog.length))
    .replace('{{STATIC_LINKS}}', links.slice(0,12).join('\n') + '\n<p><a href="catalog.html">浏览完整歌曲目录 →</a></p>')
    .replace('{{LIBRARY_DATA}}', json(payload.songs))
    .replace('{{LIBRARY_SUMMARY}}', json(payload.summary))
    .replace('{{COLLECTIONS_DATA}}', json(collections));
}

export function renderCatalog(links) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>粤唱粤识 SingCanton · 完整歌曲目录</title><link rel="stylesheet" href="library.css"><link rel="stylesheet" href="../site-header.css"></head><body><header class="library-top"><div class="library-wrap library-nav"><a class="library-brand" href="./"><img src="../logo.png" width="165" height="49" alt="粤唱粤识 SingCanton"></a></div></header><main class="library-wrap"><a href="./">返回歌曲库</a><h1>完整歌曲目录</h1><section class="static-song-links">' + links.join('\n') + '</section></main><script src="../script-switcher.js" defer></script></body></html>\n';
}
