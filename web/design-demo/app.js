(() => {
  'use strict';
  const { songs, scene, artists, audio: audioFiles } = window.DEMO_DATA;
  const byId = new Map(songs.map(song => [song.id, song]));
  const key = 'singcanton:design-demo:v1';
  const $ = selector => document.querySelector(selector);
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) {}
  const state = {
    saved: Array.isArray(stored.saved) ? stored.saved.filter(id => byId.has(id)) : [],
    recent: Array.isArray(stored.recent) ? stored.recent.filter(id => byId.has(id)).slice(0, 4) : [],
    sceneSaved: stored.sceneSaved === true,
    language: stored.language === 'traditional' ? 'traditional' : 'simplified',
    font: stored.font === 'song' ? 'song' : 'sans',
    theme: ['light', 'dark'].includes(stored.theme) ? stored.theme : 'dark',
    filter: 'all', artistFilter: 'all', query: '', view: 'home'
  };
  let convert = value => value;
  let activeAudio = null;
  let cancelClip = null;
  let playback = 0;
  let toastTimer;
  let activeSong = null;
  let heroSong = songs[0].id;
  const sourceText = new WeakMap();
  const sourceAttrs = new WeakMap();
  const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const text = value => escape(convert(value));
  const image = (src, alt, attributes = '') => `<img src="${escape(src)}" alt="${text(alt)}" ${attributes}>`;
  function persist() {
    try { localStorage.setItem(key, JSON.stringify({ saved: state.saved, recent: state.recent, sceneSaved: state.sceneSaved, language: state.language, font: state.font, theme: state.theme })); }
    catch (_) { showToast('当前浏览器无法保存记录，本次操作仍然有效。'); }
  }
  function showToast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent = convert(message);
    $('#toast').hidden = false;
    toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3300);
  }
  function setLanguage() {
    if (window.OpenCC) convert = OpenCC.Converter({ from: state.language === 'traditional' ? 'cn' : 'hk', to: state.language === 'traditional' ? 'hk' : 'cn' });
    document.documentElement.lang = state.language === 'traditional' ? 'zh-Hant-HK' : 'zh-Hans';
    $('#language-toggle').textContent = state.language === 'traditional' ? '简' : '繁';
    $('#language-toggle').setAttribute('aria-label', state.language === 'traditional' ? '切換為簡體中文' : '切换为繁体中文');
  }
  function translate(root = document.body) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement.closest('script,style,#language-toggle')) continue;
      const prior = sourceText.get(node);
      const original = prior && prior.rendered === node.nodeValue ? prior.source : node.nodeValue;
      const rendered = convert(original);
      sourceText.set(node, { source: original, rendered });
      if (node.nodeValue !== rendered) node.nodeValue = rendered;
    }
    root.querySelectorAll('[placeholder],[aria-label],[alt],[title]').forEach(element => {
      if (element.id === 'language-toggle') return;
      const remembered = sourceAttrs.get(element) || {};
      for (const attribute of ['placeholder', 'aria-label', 'alt', 'title']) {
        if (!element.hasAttribute(attribute)) continue;
        const value = element.getAttribute(attribute);
        const prior = remembered[attribute];
        const original = prior && prior.rendered === value ? prior.source : value;
        const rendered = convert(original);
        remembered[attribute] = { source: original, rendered };
        element.setAttribute(attribute, rendered);
      }
      sourceAttrs.set(element, remembered);
    });
  }
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    $('#theme-toggle').setAttribute('aria-label', convert(state.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'));
    $('#theme-toggle').textContent = convert(state.theme === 'dark' ? '切换浅色' : '切换深色');
    document.dispatchEvent(new CustomEvent('demo:theme', { detail: state.theme }));
  }
  function units(items, group) {
    return items.map((unit, index) => {
      const match = /^([a-z]+)([1-6])$/i.exec(unit.jyutping);
      let toneLine = '', reading = escape(unit.jyutping), tone = '';
      if (match) {
        tone = match[2];
        const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]][Number(tone) - 1];
        const checked = /[ptk]$/i.test(match[1]);
        const y = pitch => 34 - (pitch - 1) * 7;
        toneLine = `<svg class="tone-line" viewBox="0 0 60 40" aria-hidden="true" focusable="false"><path d="M${checked ? 22 : 14} ${y(pitches[0])} L${checked ? 38 : 46} ${y(pitches[1])}"></path></svg>`;
        reading = `${escape(match[1])}<sup>${tone}</sup>`;
      }
      return `<button type="button" class="unit" data-unit="${index}" data-group="${group}" data-tone="${tone}" aria-label="${text('听 ' + unit.character + '，' + unit.jyutping)}">${toneLine}<span class="reading" lang="yue-Latn">${reading}</span><span class="han">${text(unit.character)}</span></button>`;
    }).join('');
  }
  function applyFont() {
    document.documentElement.dataset.font = state.font;
    $('#font-select').value = state.font;
  }
  function songCard(song) {
    const saved = state.saved.includes(song.id);
    return `<article class="song-card"><div class="cover">${image(song.cover, song.title + '专辑封面', 'width="480" height="480" loading="lazy"')}</div><button class="save-song" data-save="${song.id}" aria-pressed="${saved}" aria-label="${text((saved ? '取消收藏' : '收藏') + '《' + song.title + '》')}">${saved ? '♥' : '♡'}</button><div class="song-info"><h3><button class="song-title" data-open="${song.id}">${text(song.title)}</button></h3><p class="song-meta">${text(song.artist)} · ${song.year}</p><p class="song-description">${text(song.note)}</p><span class="card-arrow" aria-hidden="true">↗</span></div></article>`;
  }
  function applyColors() { window.applySongCardColors?.(document); }
  function focusUnit(unit) {
    const match = /^([a-z]+)([1-6])$/i.exec(unit.jyutping);
    const tone = Number(match?.[2] || 1);
    $('#focus-han').textContent = convert(unit.character);
    $('#focus-reading').innerHTML = match ? escape(match[1]) + '<sup>' + tone + '</sup>' : escape(unit.jyutping);
    $('#focus-tone').textContent = convert('第 ' + tone + ' 声 · ' + ['高平','中升','中平','低降','低升','低平'][tone-1]);
    $('.stage-counter').textContent = String(tone).padStart(2, '0') + ' / 06';
    const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]][tone-1];
    const y = pitch => 145 - pitch * 25;
    $('#pitch-trace').setAttribute('d', `M25 ${y(pitches[0])}L215 ${y(pitches[1])}`);
    $('#pitch-dot').setAttribute('cx', '25');
    $('#pitch-dot').setAttribute('cy', String(y(pitches[0])));
    document.dispatchEvent(new CustomEvent('demo:tone', { detail: { tone, unit } }));
  }
  function renderHero(announce = false) {
    const song = byId.get(heroSong);
    const cover = $('#hero-cover');
    cover.src = song.cover;
    cover.alt = convert(song.artist + '《' + song.title + '》专辑封面');
    $('#hero-song-title').textContent = convert(song.title);
    $('#hero-artist').textContent = convert(song.artist);
    $('#hero-year').textContent = convert(song.year + ' 年');
    $('#hero-meaning').textContent = convert(song.meaning);
    $('#hero-lesson-link').dataset.open = song.id;
    const playButton = document.querySelector('[data-play="hero"]');
    playButton.setAttribute('aria-label', convert('播放《' + song.title + '》这一句'));
    $('#hero-units').innerHTML = units(song.units, 'hero');
    $('#hero-units').style.setProperty('--unit-count', song.units.length);
    $('#hero-units').style.setProperty('--narrow-unit-count', song.units.length > 8 ? Math.ceil(song.units.length / 2) : Math.min(song.units.length, 8));
    document.querySelectorAll('[data-hero-song]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.heroSong === heroSong)));
    focusUnit(song.units[0]);
    if (announce) $('#hero-selection-status').textContent = convert('已选择《' + song.title + '》，点击歌词可以听发音。');
  }
  function renderRecordPicker() {
    $('#record-switcher').innerHTML = songs.map(song => `<button type="button" data-hero-song="${song.id}" aria-pressed="${song.id === heroSong}" aria-label="${text('试听《' + song.title + '》')}" title="${text(song.title)}">${image(song.cover, '', 'width="48" height="48"')}<span class="visually-hidden">${text(song.title)}</span></button>`).join('');
  }
  function renderHome() {
    $('#home-songs').innerHTML = songs.map(songCard).join('');
    renderContinue();
    renderArtists();
    applyColors();
  }
  function renderContinue() {
    const song = byId.get(state.recent[0]);
    const region = $('#continue-section');
    region.hidden = !song;
    if (!song) return;
    region.innerHTML = `${image(song.cover, '', 'width="52" height="52"')}<div class="continue-copy"><p>${text('再听一次，会多懂一点。')}</p><h2>${text('继续学习《' + song.title + '》')}</h2></div><button class="text-action" data-open="${song.id}">${text('回到这一句')} <span aria-hidden="true">↗</span></button>`;
  }
  function renderArtists() {
    const generations = state.artistFilter === 'all' ? ['new', 'classic'] : [state.artistFilter];
    $('#artist-list').innerHTML = generations.map(generation => `<div class="artist-group"><h3>${text(generation === 'new' ? '此刻的新声' : '一直在听的经典')}</h3><div class="artist-group-list">${artists.filter(artist => artist.generation === generation).map(artist => `<button class="artist-button" data-artist="${escape(artist.name)}">${image(artist.portrait, artist.name, 'width="160" height="160" loading="lazy"')}<span><strong>${text(artist.name)}</strong><small>${text(generation === 'new' ? '新生代' : '经典歌手')}</small></span><span aria-hidden="true">↗</span></button>`).join('')}</div></div>`).join('');
    document.querySelectorAll('[data-artist-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.artistFilter === state.artistFilter)));
  }
  function normalize(value) {
    const result = window.OpenCC ? OpenCC.Converter({ from: 'hk', to: 'cn' })(value) : value;
    return result.trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function renderCatalog() {
    if ($('#catalog-search-input').value !== state.query) $('#catalog-search-input').value = state.query;
    const query = normalize(state.query);
    const list = songs.filter(song => {
      const categoryMatch = state.filter === 'all' || (state.filter === 'saved' ? state.saved.includes(song.id) : state.filter === 'classic' ? song.year < 2010 : song.year >= 2010);
      return categoryMatch && (!query || normalize(song.title + ' ' + song.artist).includes(query));
    });
    $('#catalog-songs').innerHTML = list.length ? list.map(songCard).join('') : `<div class="empty-state"><h2>${text(state.filter === 'saved' && !query ? '先收藏一首喜欢的歌。' : '还没有找到这首歌。')}</h2><p>${text(state.filter === 'saved' && !query ? '点歌曲右上角的爱心，它就会出现在这里。' : 'Demo 提供四首示例歌曲，试试搜索“喜欢你”或“陈奕迅”。')}</p><button class="button secondary" data-reset-catalog>${text('查看全部示例歌曲')} ↗</button></div>`;
    $('#results-caption').textContent = convert(query ? `“${state.query}” · 找到 ${list.length} 首歌曲` : `本 Demo 收录 ${songs.length} 首示例歌曲 · 当前显示 ${list.length} 首`);
    $('#clear-search').hidden = !state.query;
    document.querySelectorAll('[data-song-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.songFilter === state.filter)));
    applyColors();
  }
  function renderLibrary() {
    let html = '';
    if (state.recent.length) html += `<section class="library-block"><h2>${text('最近学习')}</h2><div class="song-grid">${state.recent.map(id => songCard(byId.get(id))).join('')}</div></section>`;
    if (state.saved.length) html += `<section class="library-block"><h2>${text('收藏的歌曲')}</h2><div class="song-grid">${state.saved.map(id => songCard(byId.get(id))).join('')}</div></section>`;
    if (state.sceneSaved) html += `<section class="library-block"><h2>${text('会用到的一句话')}</h2><div class="saved-phrase"><div><strong>${text('唔該，一杯凍奶茶。')}</strong><p>${text('茶餐厅点餐 · 日常表达')}</p></div><a class="button secondary" href="#classroom">${text('再练一遍')} ↗</a></div></section>`;
    if (!html) html = `<div class="empty-state"><h2>${text('你的第一句粤语，从这里开始。')}</h2><p>${text('学过的歌曲、收藏的表达，会留在这里。')}</p><a class="button primary" href="#songs">${text('选一首歌')} ↗</a></div>`;
    html += `<p class="library-note">${text('这些记录只保存在当前浏览器的 Demo 中。正式网站的学习记录不受影响。')}</p>`;
    $('#library-content').innerHTML = html;
    applyColors();
  }
  function syncSavedButtons() {
    document.querySelectorAll('[data-save]').forEach(button => {
      const song = byId.get(button.dataset.save);
      const saved = state.saved.includes(song.id);
      button.setAttribute('aria-pressed', String(saved));
      button.setAttribute('aria-label', convert((saved ? '取消收藏' : '收藏') + '《' + song.title + '》'));
      button.textContent = button.classList.contains('save-song') ? (saved ? '♥' : '♡') : convert(saved ? '已收藏 ♥' : '收藏这首歌 ♡');
    });
    $('#save-scene').setAttribute('aria-pressed', String(state.sceneSaved));
    $('#save-scene').textContent = convert(state.sceneSaved ? '已收藏这句日常粤语 ♥' : '收藏这句日常粤语 ♡');
  }
  function toggleSong(id) {
    if (!byId.has(id)) return;
    const wasSaved = state.saved.includes(id);
    state.saved = wasSaved ? state.saved.filter(item => item !== id) : [...state.saved, id];
    persist();
    syncSavedButtons();
    showToast(wasSaved ? '已取消收藏' : '已收藏，可以在“我的学习”找到它。');
    if (state.view === 'songs' && state.filter === 'saved') renderCatalog();
    if (state.view === 'library') renderLibrary();
  }
  function stopAudio() {
    playback++;
    document.body.classList.remove('audio-active');
    document.dispatchEvent(new CustomEvent('demo:playback', { detail: { playing: false } }));
    if (activeAudio) { activeAudio.pause(); activeAudio.currentTime = 0; activeAudio = null; }
    if (cancelClip) { cancelClip(); cancelClip = null; }
    document.querySelectorAll('.unit.is-playing').forEach(element => element.classList.remove('is-playing'));
    document.querySelectorAll('[data-playing]').forEach(button => {
      button.innerHTML = button.dataset.idleContent;
      if (button.dataset.idleAria) button.setAttribute('aria-label', button.dataset.idleAria);
      button.removeAttribute('data-playing');
    });
  }
  async function playItems(items, group, button) {
    if (button?.hasAttribute('data-playing')) { stopAudio(); return; }
    stopAudio();
    const session = playback;
    if (button) {
      button.dataset.idleContent = button.innerHTML;
      button.dataset.idleAria = button.getAttribute('aria-label') || '';
      button.dataset.playing = 'true';
      button.innerHTML = button.classList.contains('circle-play') ? '<span aria-hidden="true">■</span>' : text('停止播放') + ' <span aria-hidden="true">■</span>';
      button.setAttribute('aria-label', convert('停止播放'));
    }
    try {
      for (const entry of items) {
        if (session !== playback) return;
        const src = audioFiles[entry.unit.jyutping];
        if (!src) throw new Error('audio-unavailable');
        const element = document.querySelector(`[data-group="${group}"][data-unit="${entry.index}"]`);
        const clip = new Audio(src);
        activeAudio = clip;
        clip.preload = 'auto';
        await new Promise((resolve, reject) => {
          cancelClip = resolve;
          clip.addEventListener('playing', () => { if (session === playback) {
            element?.classList.add('is-playing');
            if (group === 'hero') focusUnit(entry.unit);
            document.body.classList.add('audio-active');
            document.dispatchEvent(new CustomEvent('demo:playback', { detail: { playing: true, clip, group } }));
          } }, { once: true });
          clip.addEventListener('ended', resolve, { once: true });
          clip.addEventListener('error', () => reject(new Error('audio-load-failed')), { once: true });
          clip.play().catch(reject);
        });
        element?.classList.remove('is-playing');
        if (session === playback) { activeAudio = null; cancelClip = null; }
      }
    } catch (_) { if (session === playback) showToast('暂时无法播放，请再次点击，或检查音频文件是否完整。'); }
    finally { if (session === playback) stopAudio(); }
  }
  function groupUnits(group) { return group === 'hero' ? byId.get(heroSong).units : group === 'scene' ? scene.units : byId.get(activeSong)?.units || []; }
  function openSong(id) {
    const song = byId.get(id);
    if (!song) return;
    stopAudio();
    activeSong = id;
    state.recent = [id, ...state.recent.filter(item => item !== id)].slice(0, 4);
    persist();
    renderContinue();
    const saved = state.saved.includes(id);
    $('#lesson-body').innerHTML = `<div class="dialog-song-top">${image(song.cover, song.title + '专辑封面', 'width="90" height="90"')}<div><p>${text('从这一句开始')}</p><h2 id="dialog-heading">${text(song.title)}</h2><p>${text(song.artist)} · ${song.year}</p></div></div><div class="dialog-excerpt"><p>${text('点字听发音，慢慢读懂这一句。')}</p><div class="lyric-units">${units(song.units, 'lesson')}</div><p>${text(song.meaning)}</p></div><div class="dialog-actions"><button class="button primary" data-play="lesson">${text('听这一句')} <span aria-hidden="true">▶</span></button><button class="button secondary" data-save="${id}" aria-pressed="${saved}">${text(saved ? '已收藏 ♥' : '收藏这首歌 ♡')}</button></div>${song.spoken ? `<div class="spoken-note"><strong>${text('在日常里，可以这样说')}</strong><p>${text(song.spoken)}</p></div>` : ''}<p class="audio-note">${text('逐字发音串联示例，非原唱。此 Demo 展示一句歌词的学习流程。')}</p>`;
    if ($('#search-dialog').open) $('#search-dialog').close();
    if (!$('#lesson-dialog').open) $('#lesson-dialog').showModal();
  }
  function route(focus = false) {
    stopAudio();
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    const next = location.hash.slice(1) || 'home';
    state.view = ['home', 'songs', 'classroom', 'library'].includes(next) ? next : 'home';
    document.querySelectorAll('[data-view]').forEach(view => { view.hidden = view.dataset.view !== state.view; });
    document.querySelectorAll('[data-nav]').forEach(link => {
      if (link.dataset.nav === state.view) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    if (state.view === 'songs') renderCatalog();
    if (state.view === 'library') renderLibrary();
    if (state.view === 'home') { renderHome(); if (state.query) { state.query = ''; $('#search').value = ''; } }
    document.title = convert(({ home: '看见粤语的声音', songs: '歌曲库', classroom: '粤语课堂', library: '我的学习' })[state.view] + ' · SingCanton');
    if (focus) { window.scrollTo({ top: 0, behavior: 'instant' }); $('#main').focus({ preventScroll: true }); }
  }
  function resetCatalog() {
    state.query = ''; state.filter = 'all'; $('#search').value = ''; renderCatalog();
  }
  document.addEventListener('click', event => {
    const target = event.target.closest('button,a');
    if (!target) return;
    if (target.dataset.heroSong) { stopAudio(); heroSong = target.dataset.heroSong; renderHero(true); }
    else if (target.dataset.open) openSong(target.dataset.open);
    else if (target.dataset.save) toggleSong(target.dataset.save);
    else if (target.dataset.play) { const group = target.dataset.play; playItems(groupUnits(group).map((unit, index) => ({ unit, index })), group, target); }
    else if (target.dataset.unit !== undefined) {
      const group = target.dataset.group; const index = Number(target.dataset.unit); const unit = groupUnits(group)[index];
      if (unit) playItems([{ unit, index }], group, null);
    } else if (target.dataset.artistFilter) { state.artistFilter = target.dataset.artistFilter; renderArtists(); }
    else if (target.dataset.songFilter) { state.filter = target.dataset.songFilter; renderCatalog(); }
    else if (target.dataset.artist) { state.query = target.dataset.artist; state.filter = 'all'; $('#search').value = state.query; location.hash = 'songs'; }
    else if (target.hasAttribute('data-reset-catalog')) resetCatalog();
  });
  $('.header-search').addEventListener('submit', event => {
    event.preventDefault(); state.query = $('#search').value.trim(); state.filter = 'all';
    $('#search-dialog').close();
    if (state.view === 'songs') renderCatalog(); else location.hash = 'songs';
  });
  $('#search').addEventListener('input', renderSearchSuggestions);
  function renderSearchSuggestions() {
    const query = normalize($('#search').value);
    const matches = songs.filter(song => !query || normalize(song.title + ' ' + song.artist).includes(query));
    $('#search-suggestions').innerHTML = matches.length ? matches.map(song => `<button class="search-result" data-open="${song.id}">${image(song.cover, '', 'width="44" height="44"')}<span><strong>${text(song.title)}</strong><small>${text(song.artist)}</small></span>↗</button>`).join('') : `<p class="search-note">${text('这份 Demo 暂无此歌曲，试试“喜欢你”或“陈奕迅”。')}</p>`;
  }
  function openSearch() { $('#search').value = state.query; renderSearchSuggestions(); $('#search-dialog').showModal(); $('#search').focus(); }
  $('#search-toggle').addEventListener('click', openSearch);
  document.addEventListener('pointerdown', event => { const settings = $('.display-settings'); if (!settings.contains(event.target)) settings.open = false; });
  $('.catalog-search').addEventListener('submit', event => { event.preventDefault(); state.query = $('#catalog-search-input').value; $('#search').value = state.query; renderCatalog(); });
  $('#catalog-search-input').addEventListener('input', () => { state.query = $('#catalog-search-input').value; $('#search').value = state.query; renderCatalog(); });
  $('#clear-search').addEventListener('click', resetCatalog);
  $('#save-scene').addEventListener('click', () => { state.sceneSaved = !state.sceneSaved; persist(); syncSavedButtons(); showToast(state.sceneSaved ? '已加入“我的学习”。下次点餐前，再练一遍。' : '已取消收藏这句话'); });
  $('#theme-toggle').addEventListener('click', () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; applyTheme(); persist(); });
  $('#font-select').addEventListener('change', () => { state.font = $('#font-select').value === 'song' ? 'song' : 'sans'; applyFont(); persist(); });
  $('#language-toggle').addEventListener('click', () => {
    stopAudio(); state.language = state.language === 'simplified' ? 'traditional' : 'simplified'; setLanguage(); translate(); persist();
    renderHome(); renderCatalog(); renderLibrary(); syncSavedButtons(); applyTheme();
    renderRecordPicker(); renderHero();
    if ($('#lesson-dialog').open && activeSong) openSong(activeSong);
  });
  $('#about-demo').addEventListener('click', () => { stopAudio(); $('#about-dialog').showModal(); });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { stopAudio(); if (state.view === 'library') renderLibrary(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } });
  });
  window.addEventListener('hashchange', () => route(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') $('.display-settings').open = false;
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input,textarea,[contenteditable],dialog')) {
      event.preventDefault(); openSearch();
    }
  });
  setLanguage(); applyTheme(); applyFont();
  renderRecordPicker(); renderHero();
  $('#scene-units').innerHTML = units(scene.units, 'scene');
  renderHome(); renderCatalog(); syncSavedButtons(); translate(); route();
})();
