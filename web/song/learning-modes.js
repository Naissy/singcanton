(() => {
  'use strict';
  const api = window.songLearningApi;
  const scriptBase = document.currentScript.src;
  const host = document.getElementById('audio-content');
  const read = document.getElementById('lyrics-view');
  if (!api || !host || !read) return;

  const slug = document.body.dataset.album || api.song.id;
  const progressKey = `singcanton:v1:progress:${slug}`;
  const favoritesKey = 'singcanton:v1:vocabulary-book';
  const readJson = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
  };
  const writeJson = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Reading still works. */ } };
  const saved = readJson(progressKey, {});
  const progress = {
    lines: new Set(Array.isArray(saved.lines) ? saved.lines : []),
    words: new Set(Array.isArray(saved.words) ? saved.words : []),
    last: saved.last || null
  };
  const favorites = new Set(readJson(favoritesKey, []));
  const lineIds = api.song.lines.map((line, index) => {
    if (line.id) return line.id;
    let hash = 2166136261;
    for (const char of line.text + '|' + line.units.map(unit => unit.jyutping).join(' ')) {
      hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    }
    const base = `l${(hash >>> 0).toString(36)}`;
    return base + (api.song.lines.slice(0, index).filter(previous => previous.text === line.text).length || '');
  });
  const save = () => writeJson(progressKey, {
    lines: [...progress.lines], words: [...progress.words], last: progress.last, t: Date.now()
  });
  const node = (tag, className, content) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  };
  const button = (label, className, action) => {
    const element = node('button', className, label);
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  };
  const params = new URLSearchParams(location.search);
  let mode = ['read', 'learn', 'vocab'].includes(params.get('mode')) ? params.get('mode') : (params.has('word') ? 'vocab' : 'read');
  let current = Math.max(0, lineIds.indexOf(params.get('line') || progress.last));
  let words = null;
  let cardsPromise = null;
  let glossesPromise = null;
  let completed = false;

  const tabs = node('div', 'learning-mode-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', '歌曲学习视图');
  const panels = {read, learn:node('section', 'full-lyrics learning-mode-panel'), vocab:node('section', 'learning-mode-panel learning-vocab')};
  read.setAttribute('role', 'tabpanel');
  for (const [key, panel] of Object.entries(panels)) {
    panel.id = `mode-panel-${key}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `mode-${key}`);
    if (key !== 'read') host.append(panel);
    const tab = button(({read:'歌词',learn:'逐句学',vocab:'词汇'})[key], 'learning-mode-tab', () => switchMode(key));
    tab.id = `mode-${key}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.dataset.mode = key;
    tabs.append(tab);
  }
  host.prepend(tabs);
  if (document.getElementById('status')) host.append(document.getElementById('status'));
  tabs.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const available = [...tabs.querySelectorAll('[role=tab]:not([hidden])')];
    const index = available.indexOf(document.activeElement);
    const next = available[(index + (event.key === 'ArrowRight' ? 1 : -1) + available.length) % available.length];
    next.focus(); switchMode(next.dataset.mode);
  });

  function updateUrl(push = false) {
    const url = new URL(location.href);
    if (mode === 'read') url.searchParams.delete('mode');
    else url.searchParams.set('mode', mode);
    if (mode === 'learn' && !completed) url.searchParams.set('line', lineIds[current]);
    else url.searchParams.delete('line');
    url.searchParams.delete('word');
    history[push ? 'pushState' : 'replaceState']({}, '', url);
  }
  function switchMode(next, push = true) {
    if (next === mode && push) return;
    api.stop();
    mode = next;
    for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== mode;
    for (const tab of tabs.children) {
      const active = tab.dataset.mode === mode;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    if (mode === 'learn') {
      renderLearn();
      if (!words) ensureCards().then(cards => {
        if (!words) { words = buildWords(cards); updateVocabAvailability(); }
        if (mode === 'learn') renderLearn();
      });
    }
    if (mode === 'vocab') renderVocab();
    if (push) updateUrl(true);
  }
  function setLine(index) {
    api.stop();
    if (index >= api.song.lines.length) { completed = true; renderLearn(); updateUrl(); return; }
    completed = false;
    current = Math.max(0, index);
    progress.last = lineIds[current]; save();
    renderLearn(); updateUrl();
  }
  function renderLearn() {
    const panel = panels.learn;
    panel.replaceChildren();
    if (completed) {
      const count = lineIds.filter(id => progress.lines.has(id)).length;
      panel.append(node('h2', '', count === lineIds.length ? '这首歌学完了' : '已看完所有句子'),
        node('p', 'learning-count', `已学会 ${count} / ${lineIds.length} 句`));
      panel.append(button('回到歌词', 'mode-secondary', () => switchMode('read')),
        button('重新开始', 'mode-primary', () => setLine(0)));
      if (words?.length) panel.append(button('去看词汇', 'mode-secondary', () => switchMode('vocab')));
      const first = lineIds.findIndex(id => !progress.lines.has(id));
      if (first >= 0) panel.append(button('回到第一个没学会的句子', 'mode-primary', () => setLine(first)));
      return;
    }
    const line = api.song.lines[current];
    if (!line) return;
    const count = node('p', 'learning-count', `第 ${current + 1} / ${lineIds.length} 句${progress.lines.has(lineIds[current]) ? ' · ✓ 已学会' : ''}`);
    count.setAttribute('aria-live', 'polite');
    const track = node('div', 'learning-track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuenow', String(current + 1));
    track.setAttribute('aria-valuemin', '1');
    track.setAttribute('aria-valuemax', String(lineIds.length));
    const fill = node('span'); fill.style.width = `${(current + 1) / lineIds.length * 100}%`; track.append(fill);
    const item = node('div', 'full-item learning-current');
    const chars = api.makeCharacters(line, current);
    chars.classList.add('full-characters');
    item.append(chars);
    panel.append(count, track, item);
    if (line.spoken) {
      const spoken = node('div', 'learning-spoken');
      spoken.append(node('strong', '', '日常怎么说'), node('p', '', line.spoken),
        button('▶ 听日常说法', 'mode-secondary', () => api.playSpoken(current)));
      panel.append(spoken);
    }
    if (words?.length) {
      const related = words.filter(word => word.lines.includes(current));
      if (related.length) {
        const group = node('div', 'learning-related');
        group.append(node('strong', '', '本句词汇'));
        related.forEach(word => group.append(button(word.term, 'mode-chip', () => api.openWord(word.term, word.reading, line))));
        panel.append(group);
      }
    }
    const actions = node('div', 'learning-actions');
    const previous = button('‹ 上一句', 'mode-secondary', () => setLine(current - 1));
    previous.disabled = current === 0;
    const listen = button('▶ 听这一句', 'mode-primary', () => api.playLine(current, chars));
    const next = button('下一句 ›', 'mode-secondary', () => setLine(current + 1));
    actions.append(previous, listen, next);
    const learned = button(progress.lines.has(lineIds[current]) ? '✓ 已学会' : '标记学会', 'mode-learned', () => {
      const id = lineIds[current];
      if (progress.lines.has(id)) progress.lines.delete(id); else progress.lines.add(id);
      save(); renderLearn();
    });
    learned.setAttribute('aria-pressed', String(progress.lines.has(lineIds[current])));
    const slow = button('慢速听', 'mode-learned', () => {
      const shared = document.querySelector('.reading-bar [data-control="slow"]');
      if (shared) shared.click(); else window.songSlowMode = !window.songSlowMode;
      slow.setAttribute('aria-pressed', String(Boolean(window.songSlowMode)));
    });
    slow.dataset.songSlow = '';
    slow.setAttribute('aria-pressed', String(Boolean(window.songSlowMode)));
    const options = node('div', 'learning-options'); options.append(slow, learned);
    panel.append(actions, options);
  }

  function ensureCards() {
    if (window.singcantonWordshkCards) return Promise.resolve(window.singcantonWordshkCards);
    if (cardsPromise) return cardsPromise;
    cardsPromise = new Promise(resolve => {
      let script = document.querySelector('script[src*="wordshk-cards.js"]');
      if (!script) {
        script = document.createElement('script');
        script.src = new URL('wordshk-cards.js', scriptBase).href;
        document.head.append(script);
      }
      script.addEventListener('load', () => resolve(window.singcantonWordshkCards || {}), {once:true});
      script.addEventListener('error', () => resolve({}), {once:true});
    });
    return cardsPromise;
  }
  function ensureGlosses() {
    if (window.singcantonMandarinGlosses) return Promise.resolve(window.singcantonMandarinGlosses);
    if (glossesPromise) return glossesPromise;
    glossesPromise = new Promise(resolve => {
      let script = document.querySelector('script[src*="mandarin-glosses.js"]');
      if (!script) {
        script = document.createElement('script');
        const source = new URL('mandarin-glosses.js', scriptBase);
        source.searchParams.set('v', '2');
        script.src = source.href;
        document.head.append(script);
      }
      script.addEventListener('load', () => resolve(window.singcantonMandarinGlosses || {}), {once:true});
      script.addEventListener('error', () => resolve({}), {once:true});
    });
    return glossesPromise;
  }
  const common = new Set('我你他她它的是有在不也都很太多了着过到为会可以要让得把被和与或这那一个人自说想好只就如还来去上中下');
  function buildWords(cards) {
    const result = new Map();
    api.song.lines.forEach((line, lineIndex) => {
      for (let start = 0; start < line.units.length; start++) {
        for (let length = Math.min(4, line.units.length - start); length >= 1; length--) {
          const units = line.units.slice(start, start + length);
          if (units.some(unit => !unit.jyutping)) continue;
          const term = units.map(unit => unit.character).join('');
          if (length === 1 && common.has(term)) continue;
          const reading = units.map(unit => unit.jyutping).join(' ');
          const key = `${term}|${reading}`;
          if (!cards[key]?.length) continue;
          const existing = result.get(key);
          if (existing) { if (!existing.lines.includes(lineIndex)) existing.lines.push(lineIndex); }
          else result.set(key, {id:key, term, reading, units, lines:[lineIndex], records:cards[key].slice(0,2)});
          if (length > 1) { start += length - 1; break; }
        }
      }
    });
    return [...result.values()].sort((a,b) => b.term.length - a.term.length || a.lines[0] - b.lines[0]).slice(0,20)
      .sort((a,b) => a.lines[0] - b.lines[0]);
  }
  function updateVocabAvailability() {
    tabs.querySelector('[data-mode="vocab"]').hidden = !words?.length;
    if (!words?.length && mode === 'vocab') switchMode('read');
  }
  async function renderVocab() {
    const panel = panels.vocab;
    if (!words) {
      panel.replaceChildren(node('p', 'learning-count', '正在查找本曲的粤典词汇…'));
      const [cards] = await Promise.all([ensureCards(), ensureGlosses()]);
      words = buildWords(cards);
      updateVocabAvailability();
      if (mode === 'learn') renderLearn();
      if (mode !== 'vocab') return;
    }
    panel.replaceChildren();
    panel.setAttribute('aria-label', '词汇');
    for (const word of words) {
      const row = node('article', 'vocab-row'); row.id = `vocab-${encodeURIComponent(word.id)}`;
      const heading = button(word.term, 'vocab-headword', () => api.openWord(word.term, word.reading, api.song.lines[word.lines[0]]));
      const term = node('div', 'vocab-term');
      const reading = node('span', 'vocab-reading', word.reading);
      term.append(reading, heading);
      const body = node('div', 'vocab-body');
      const parts = [...new Set(word.records.flatMap(record => record.pos || []))];
      if (parts.length) {
        const types = node('div', 'vocab-types');
        for (const part of parts) {
          const type = node('span', 'vocab-type', part);
          type.dataset.part = ({'名詞':'noun','動詞':'verb','形容詞':'adjective','副詞':'adverb','量詞':'classifier','代詞':'pronoun','介詞':'preposition','連詞':'conjunction','詞綴':'affix','語素':'morpheme'})[part] || 'other';
          types.append(type);
        }
        body.append(types);
      }
      const mandarin = window.singcantonMandarinGlosses?.[word.id];
      const cantonese = [...new Set(word.records.flatMap(record => record.senses?.map(sense => sense.yue).filter(Boolean) || []))].join('；');
      const meaning = (label, text) => {
        const line = node('p', 'vocab-gloss');
        line.append(node('span', 'vocab-gloss-label', label), document.createTextNode(text));
        return line;
      };
      body.append(meaning('普', mandarin || '暂无普通话释义'), meaning('粤', cantonese || '暂无粤语解释'));
      const actions = node('div', 'vocab-actions');
      const play = button('▶', 'vocab-icon vocab-play', () => api.playWord(word.units, index => {
        reading.classList.toggle('is-playing', index >= 0);
      }));
      play.setAttribute('aria-label', `播放${word.term}`);
      const favoriteKey = `${slug}|${word.id}`;
      const favorite = button(favorites.has(favoriteKey) ? '★' : '☆', 'vocab-icon vocab-favorite', () => {
        if (favorites.has(favoriteKey)) favorites.delete(favoriteKey); else favorites.add(favoriteKey);
        writeJson(favoritesKey, [...favorites]); renderVocab();
      });
      favorite.setAttribute('aria-label', favorites.has(favoriteKey) ? `取消收藏${word.term}` : `收藏${word.term}`);
      favorite.setAttribute('aria-pressed', String(favorites.has(favoriteKey)));
      actions.append(play, favorite);
      row.append(term, body, actions); panel.append(row);
    }
    const credit = node('p', 'vocab-credit', '词条参考粤典 words.hk · 普通话释义由本站整理 · ');
    const link = node('a', '', '来源与致谢 →'); link.href = '../../credits/'; credit.append(link); panel.append(credit);
    const target = new URLSearchParams(location.search).get('word');
    if (target) requestAnimationFrame(() => panel.querySelectorAll('.vocab-row').forEach(row => {
      if (row.id === `vocab-${encodeURIComponent(target)}`) { row.scrollIntoView({block:'center'}); row.classList.add('learning-jump'); setTimeout(() => row.classList.remove('learning-jump'),1500); }
    }));
  }
  window.addEventListener('popstate', () => {
    const next = new URLSearchParams(location.search);
    current = Math.max(0, lineIds.indexOf(next.get('line') || progress.last));
    completed = false;
    switchMode(['read','learn','vocab'].includes(next.get('mode')) ? next.get('mode') : (next.has('word') ? 'vocab' : 'read'), false);
  });
  document.addEventListener('keydown', event => {
    if (mode !== 'learn' || /^(INPUT|TEXTAREA|BUTTON)$/.test(document.activeElement?.tagName)) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); setLine(current - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); setLine(current + 1); }
    if (event.key === ' ' && !event.repeat) { event.preventDefault(); api.playLine(current, panels.learn.querySelector('.full-characters')); }
  });
  let start = null;
  panels.learn.addEventListener('touchstart', event => {
    if (event.target.closest('button')) { start = null; return; }
    start = {x:event.touches[0].clientX, y:event.touches[0].clientY};
  }, {passive:true});
  panels.learn.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 70 && Math.abs(dx) > Math.abs(dy) * 1.5) setLine(current + (dx < 0 ? 1 : -1));
    start = null;
  }, {passive:true});
  switchMode(mode, false);
})();
