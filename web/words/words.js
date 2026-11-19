(() => {
  'use strict';
  const key = 'singcanton:v1:vocabulary-book';
  const root = document.getElementById('word-cards');
  const count = document.getElementById('word-count');
  const node = (tag, className, content) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  };
  const loadScript = (src, globalName) => new Promise(resolve => {
    if (window[globalName]) return resolve(window[globalName]);
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(window[globalName] || {});
    script.onerror = () => resolve({});
    document.head.append(script);
  });
  const readFavorites = () => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? [...new Set(value.filter(item => typeof item === 'string' && item.includes('|')))] : [];
    } catch { return []; }
  };
  let cards = {};
  let glosses = {};
  let songs = new Map();
  const posNames = {'名詞':'noun','動詞':'verb','形容詞':'adjective','副詞':'adverb','量詞':'classifier','代詞':'pronoun','介詞':'preposition','連詞':'conjunction','詞綴':'affix','語素':'morpheme'};
  function render() {
    const favorites = readFavorites();
    count.textContent = ` · ${favorites.length}`;
    root.replaceChildren();
    if (!favorites.length) {
      const empty = node('p','words-empty','还没有收藏词汇。打开一首歌，在「词汇」里点击星星即可添加。');
      const link = node('a','word-source','浏览歌曲库 →'); link.href = '../songs/';
      empty.append(document.createElement('br'),link); root.append(empty);
      return;
    }
    for (const favoriteKey of favorites) {
      const separator = favoriteKey.indexOf('|');
      const slug = favoriteKey.slice(0, separator);
      const id = favoriteKey.slice(separator + 1);
      const split = id.lastIndexOf('|');
      if (!slug || split < 1) continue;
      const term = id.slice(0, split);
      const reading = id.slice(split + 1);
      const records = cards[id] || [];
      const card = node('article','word-card');
      const head = node('div','word-card-head');
      const title = node('div','');
      title.append(node('p','word-reading',reading),node('h2','word-term',term));
      const remove = node('button','word-favorite','★'); remove.type = 'button';
      remove.setAttribute('aria-label',`取消收藏${term}`);
      remove.setAttribute('aria-pressed','true');
      remove.addEventListener('click', () => {
        try { localStorage.setItem(key, JSON.stringify(readFavorites().filter(item => item !== favoriteKey))); } catch (_) {}
        render();
      });
      head.append(title,remove); card.append(head);
      const parts = [...new Set(records.flatMap(record => record.pos || []))];
      if (parts.length) {
        const types = node('div','word-types');
        for (const part of parts) {
          const type = node('span','word-type',part); type.dataset.part = posNames[part] || 'other'; types.append(type);
        }
        card.append(types);
      }
      const mandarin = glosses[id];
      const cantonese = [...new Set(records.flatMap(record => record.senses?.map(sense => sense.yue).filter(Boolean) || []))].join('；');
      for (const [label, text] of [['普',mandarin],['粤',cantonese]]) {
        if (!text) continue;
        const line = node('p','word-gloss'); line.append(node('strong','',label),document.createTextNode(text)); card.append(line);
      }
      const song = songs.get(slug);
      const link = node('a','word-source',`${song?.title || '返回歌曲'} →`);
      link.href = `../song/${encodeURIComponent(slug)}/?mode=vocab&word=${encodeURIComponent(id)}`;
      card.append(link); root.append(card);
    }
  }
  window.addEventListener('storage', event => { if (event.key === key) render(); });
  if (!readFavorites().length) { render(); return; }
  Promise.all([
    loadScript('../song/wordshk-cards.js','singcantonWordshkCards'),
    loadScript('../song/mandarin-glosses.js','singcantonMandarinGlosses'),
    fetch('../songs/songs.json').then(response => response.ok ? response.json() : []).catch(() => [])
  ]).then(([loadedCards, loadedGlosses, loadedSongs]) => {
    cards = loadedCards;
    glosses = loadedGlosses;
    songs = new Map(loadedSongs.map(song => [song.slug,song]));
    render();
  });
})();
