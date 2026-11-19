(() => {
  'use strict';
  const D = window.Demo;
  const root = document.getElementById('view-song');
  const { text, icon, escape } = D;
  const storageKey = 'singcanton:design-demo:reader:v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (_) {}
  const settings = { readings: saved.readings !== false, tones: saved.tones !== false, size: saved.size === 'large' ? 'large' : 'normal', speed: [0.75, 1, 1.25].includes(saved.speed) ? saved.speed : 1 };
  let song = null, current = 0, mode = 'lyrics', repeat = false, word = null, wordQuery = '';
  const simplify = window.OpenCC ? OpenCC.Converter({from:'hk',to:'cn'}) : value => value;
  const normalize = value => simplify(String(value)).toLowerCase().trim();
  const player = { token: 0, clip: null, cancel: null, frame: 0, running: false, kind: 'line' };
  const tones = ['高平', '中升', '中平', '低降', '低升', '低平'];
  const pitches = [[5,5], [3,5], [3,3], [2,1], [2,3], [2,2]];
  const $ = selector => root.querySelector(selector);
  const line = () => song?.lines[current];
  function persist() { try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch (_) {} }
  function toneSVG(reading) {
    const tone = Number(reading.slice(-1));
    if (!pitches[tone - 1]) return '';
    const [a, b] = pitches[tone - 1];
    const short = /[ptk][1-6]$/.test(reading);
    return `<svg class="tone-line" viewBox="0 0 60 40" aria-hidden="true"><path d="M${short ? 22 : 14} ${34-(a-1)*7}L${short ? 38 : 46} ${34-(b-1)*7}"/></svg>`;
  }
  function readingHTML(reading) {
    return /^[a-z]+[1-6]$/.test(reading) ? `${escape(reading.slice(0,-1))}<sup>${reading.slice(-1)}</sup>` : escape(reading);
  }
  function syllables(item, row) {
    return item.units.map((unit, index) => {
      if (!unit.jyutping) return `<span class="song-punctuation">${text(unit.character)}</span>`;
      return `<span class="song-syllable" data-syllable="${row}-${index}" data-tone="${unit.jyutping.slice(-1)}"><button class="reading-part" data-read-line="${row}" data-read-index="${index}" aria-label="${text('听 ' + unit.character + '，' + unit.jyutping)}">${toneSVG(unit.jyutping)}<span class="reading" lang="yue-Latn">${readingHTML(unit.jyutping)}</span></button><button class="han-part" data-word-line="${row}" data-word-index="${index}" aria-label="${text('查看 ' + unit.character + ' 的释义')}">${text(unit.character)}</button></span>`;
    }).join('');
  }
  function applySettings() {
    root.dataset.readings = String(settings.readings);
    root.dataset.tones = String(settings.tones);
    root.dataset.lyricSize = settings.size;
    root.querySelectorAll('[data-reader-setting]').forEach(button => {
      const setting = button.dataset.readerSetting;
      button.setAttribute('aria-pressed', String(setting === 'size' ? settings.size === 'large' : settings[setting]));
    });
  }
  function render(id) {
    const next = D.byId.get(id);
    if (!next?.lines?.length) return;
    if (song?.id !== id) { current = 0; mode = 'lyrics'; repeat = false; wordQuery = ''; }
    song = next;
    root.innerHTML = `<div class="song-breadcrumb"><a href="#songs">${icon('arrow-left')}${text('返回歌曲库')}</a><span>${text('完整歌词与点读练习')}</span></div>
      <div class="song-workspace"><aside class="song-sidebar"><div class="song-artwork"><img src="${escape(song.cover)}" alt="${text(song.title + '专辑封面')}" width="480" height="480"><span class="artwork-shadow" aria-hidden="true"></span></div><div class="song-identity"><h1>${text(song.title)}</h1><p>${text(song.artist)}<span>${song.year}</span></p><button class="button song-save" data-save="${song.id}" aria-pressed="${D.state.saved.includes(song.id)}">${text(D.state.saved.includes(song.id) ? '已收藏' : '收藏这首歌')}</button></div><div id="line-insight" class="line-insight"></div></aside>
      <section class="song-reading" aria-label="${text(song.title + '学习内容')}"><div class="reader-toolbar"><div class="reader-tabs" role="tablist" aria-label="${text('学习方式')}">${[['lyrics','歌词'],['practice','逐句学'],['vocabulary','词汇']].map(([value,label]) => `<button id="tab-${value}" role="tab" data-reader-mode="${value}" aria-selected="${mode===value}" aria-controls="reader-content">${text(label)}</button>`).join('')}</div><div class="reader-settings" role="group" aria-label="${text('歌词显示设置')}"><button data-reader-setting="readings" aria-pressed="${settings.readings}">${text('粤拼')}</button><button data-reader-setting="tones" aria-pressed="${settings.tones}">${text('六声线')}</button><button data-reader-setting="size" aria-pressed="${settings.size==='large'}" aria-label="${text('放大歌词')}">${icon('text-aa')}</button></div></div><div id="reader-content" role="tabpanel" aria-labelledby="tab-${mode}"></div><p class="reader-footnote">${text('粤拼听音 · 汉字查词。发音为逐字录音串联，非原唱。')}</p></section></div>
      <section class="song-player-dock" aria-label="${text('歌曲点读播放器')}"><div class="dock-track"><img src="${escape(song.cover)}" alt="" width="48" height="48"><div><strong>${text(song.title)}</strong><span id="dock-line-caption"></span></div></div><div class="dock-transport"><button class="transport-button" data-song-action="previous" aria-label="${text('上一句')}">${icon('skip-back')}</button><button class="dock-play" data-song-action="play" aria-label="${text('听这一句')}">${icon('play-fill')}</button><button class="transport-button" data-song-action="next" aria-label="${text('下一句')}">${icon('skip-forward')}</button></div><div class="dock-options"><label class="speed-control"><span>${text('速度')}</span><select id="reader-speed" aria-label="${text('点读速度')}"><option value="0.75" ${settings.speed===0.75?'selected':''}>0.75×</option><option value="1" ${settings.speed===1?'selected':''}>1×</option><option value="1.25" ${settings.speed===1.25?'selected':''}>1.25×</option></select></label><button class="transport-button" data-song-action="repeat" aria-pressed="${repeat}" aria-label="${text('循环当前句')}">${icon('repeat')}</button></div><div class="dock-progress" aria-hidden="true"><span id="reader-progress"></span></div><p id="reader-status" class="visually-hidden" aria-live="polite"></p></section>`;
    renderContent(); updateInsight(); updateControls(); applySettings();
  }
  function renderContent() {
    const content = $('#reader-content');
    if (!content) return;
    content.setAttribute('aria-labelledby', 'tab-' + mode);
    root.querySelectorAll('[data-reader-mode]').forEach(button => { button.setAttribute('aria-selected', String(button.dataset.readerMode === mode)); button.tabIndex = button.dataset.readerMode === mode ? 0 : -1; });
    $('.reader-settings').hidden = mode === 'vocabulary';
    if (mode === 'lyrics') {
      content.innerHTML = `<div class="lyrics-intro"><p>${text('点粤拼听发音，点汉字看释义。')}</p><span>${song.lines.length} ${text('句歌词')}</span></div><div class="song-lyric-list">${song.lines.map((item,index) => `<article class="lyric-line ${index===current?'is-current':''}" data-lyric-line="${index}"><span class="lyric-number" aria-hidden="true">${String(index+1).padStart(2,'0')}</span><div class="song-line-units">${syllables(item,index)}</div><button class="line-listen" data-line-play="${index}" aria-label="${text('听第 '+(index+1)+' 句')}">${icon('play-fill')}</button><div class="line-mobile-note">${text(item.meaning || '')}${item.spoken ? `<details><summary>${text('换成日常说法')}</summary><p>${text(item.spoken)}</p></details>` : ''}</div></article>`).join('')}</div>`;
    } else if (mode === 'practice') {
      content.innerHTML = `<div class="practice-heading"><span>${text('逐句学')}</span><label><span class="visually-hidden">${text('跳到歌词')}</span><select id="line-select">${song.lines.map((item,index) => `<option value="${index}" ${index===current?'selected':''}>${index+1}. ${text(item.text)}</option>`).join('')}</select></label></div><div class="practice-lesson"><p class="practice-count">${String(current+1).padStart(2,'0')}<span> / ${String(song.lines.length).padStart(2,'0')}</span></p><div class="song-line-units">${syllables(line(),current)}</div><p class="practice-meaning">${text(line().meaning || '点粤拼听发音，点汉字查释义。')}</p><button class="button primary" data-line-play="${current}">${icon('speaker-high')}${text('听这一句')}</button></div>${line().spoken ? `<div class="practice-spoken"><span>${text('在日常里，可以这样说')}</span><h2>${text(line().spoken)}</h2>${line().note ? `<p>${text(line().note)}</p>`:''}</div>`:''}<div class="practice-navigation"><button data-song-action="previous" ${current===0?'disabled':''}>${icon('arrow-left')}${text('上一句')}</button><button data-song-action="next" ${current===song.lines.length-1?'disabled':''}>${text('下一句')}${icon('arrow-up-right')}</button></div>`;
    } else {
      const entries = Object.entries(song.dictionary || {});
      content.innerHTML = `<div class="lyrics-intro"><p>${text('从这首歌里，认识更多字词。')}</p><span id="word-count">${entries.length} ${text('个词条')}</span></div><label class="vocabulary-search">${icon('magnifying-glass')}<span class="visually-hidden">${text('搜索本曲词汇')}</span><input id="vocabulary-search" type="search" value="${escape(wordQuery)}" placeholder="${text('搜索字词、粤拼或释义')}" autocomplete="off"></label><div class="vocabulary-grid">${entries.map(([key, entry]) => { const [han, reading] = key.split('|'); return `<button class="vocabulary-word" data-word-key="${escape(key)}" data-word-search="${escape(normalize(key + ' ' + (entry.definitions || []).map(def => def.text).join(' ')))}"><span lang="yue-Latn">${escape(reading || '')}</span><strong>${text(han)}</strong><small>${escape(entry.definitions?.[0]?.text || '')}</small>${icon('book-open-text')}</button>`; }).join('')}</div><p id="vocabulary-empty" class="vocabulary-empty" role="status" hidden>${text('没有找到这个词，试试其他字词或粤拼。')}</p>`;
      filterWords();
    }
    applySettings();
  }
  function filterWords() {
    let count = 0;
    const query = normalize(wordQuery);
    root.querySelectorAll('[data-word-search]').forEach(button => { button.hidden = !button.dataset.wordSearch.includes(query); if (!button.hidden) count++; });
    if ($('#word-count')) $('#word-count').innerHTML = count + ' ' + text('个词条');
    if ($('#vocabulary-empty')) $('#vocabulary-empty').hidden = count !== 0;
  }
  function updateInsight() {
    if (!$('#line-insight')) return;
    $('#line-insight').innerHTML = `<p class="insight-label">${text('这一句')}<span>${current+1} / ${song.lines.length}</span></p><p class="insight-line">${text(line().text)}</p>${line().meaning ? `<p class="insight-meaning">${text(line().meaning)}</p>`:''}${line().spoken ? `<details class="spoken-disclosure"><summary>${text('换成日常说法')}${icon('caret-down')}</summary><p>${text(line().spoken)}</p>${line().note ? `<small>${text(line().note)}</small>`:''}</details>`:''}`;
  }
  function updateControls() {
    if (!song || !$('#dock-line-caption')) return;
    $('#dock-line-caption').textContent = D.text('第 ' + (current+1) + ' / ' + song.lines.length + ' 句 · 逐字发音').replace(/&amp;/g,'&');
    root.querySelectorAll('[data-song-action="play"]').forEach(button => {
      button.innerHTML = icon(player.running ? 'stop' : 'play-fill');
      button.setAttribute('aria-label', player.running ? '停止点读' : '听这一句');
      button.setAttribute('aria-pressed', String(player.running));
    });
    root.querySelectorAll('[data-song-action="previous"]').forEach(button => button.disabled = current===0);
    root.querySelectorAll('[data-song-action="next"]').forEach(button => button.disabled = current===song.lines.length-1);
    root.querySelectorAll('[data-song-action="repeat"]').forEach(button => button.setAttribute('aria-pressed', String(repeat)));
    const wordPlay = document.querySelector('[data-word-play]');
    if (wordPlay) { wordPlay.innerHTML = icon(player.running && player.kind==='word' ? 'stop' : 'speaker-high') + text(player.running && player.kind==='word' ? '停止点读' : '听发音'); }
  }
  function stop() {
    player.token++; player.running = false;
    cancelAnimationFrame(player.frame);
    if (player.clip) { player.clip.pause(); player.clip.currentTime = 0; player.clip = null; }
    if (player.cancel) { player.cancel(); player.cancel = null; }
    root.querySelectorAll('.is-reading').forEach(element => element.classList.remove('is-reading'));
    if ($('#reader-progress')) $('#reader-progress').style.width = '0%';
    updateControls();
  }
  function setLine(index, scroll = false) {
    const next = Math.max(0, Math.min(song.lines.length-1, index));
    const changed = next !== current;
    const focusedAction = $('.practice-navigation')?.contains(document.activeElement) ? document.activeElement.dataset.songAction : null;
    stop(); current = next;
    if (mode === 'practice' && changed) {
      renderContent();
      if (focusedAction) ($(`.practice-navigation [data-song-action="${focusedAction}"]:not(:disabled)`) || $('.practice-navigation button:not(:disabled)'))?.focus({preventScroll:true});
    }
    else root.querySelectorAll('[data-lyric-line]').forEach(element => element.classList.toggle('is-current', Number(element.dataset.lyricLine)===current));
    updateInsight(); updateControls();
    if (scroll && mode === 'lyrics') $(`[data-lyric-line="${current}"]`)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth', block:'center'});
  }
  async function play(index = null, wordUnits = null) {
    D.stopAudio();
    const token = player.token;
    const entries = (wordUnits || line().units).map((unit,i) => ({unit,index:i})).filter(item => (index===null || index===item.index) && window.DEMO_DATA.audio[item.unit.jyutping]);
    if (!entries.length) { D.showToast('这处暂时没有可用的逐字录音。'); return; }
    player.running = true; player.kind = wordUnits ? 'word' : 'line'; updateControls();
    try {
      do {
        for (let step=0; step<entries.length; step++) {
          if (token!==player.token) return;
          const entry=entries[step], clip = player.clip = new Audio(window.DEMO_DATA.audio[entry.unit.jyutping]);
          clip.playbackRate=settings.speed; clip.preload='auto';
          const target = wordUnits ? null : $(`[data-syllable="${current}-${entry.index}"]`);
          await new Promise((resolve,reject) => {
            player.cancel=resolve;
            clip.addEventListener('playing', () => {
              if (token!==player.token) return;
              target?.classList.add('is-reading');
              if ($('#reader-status')) $('#reader-status').textContent = `正在读 ${entry.unit.character}，${entry.unit.jyutping}`;
              const tick=()=>{
                if (token!==player.token) return;
                const fraction=Number.isFinite(clip.duration)&&clip.duration ? clip.currentTime/clip.duration : 0;
                if ($('#reader-progress')) $('#reader-progress').style.width=`${(step+fraction)/entries.length*100}%`;
                player.frame=requestAnimationFrame(tick);
              }; tick();
            },{once:true});
            clip.addEventListener('ended',resolve,{once:true});
            clip.addEventListener('error',()=>reject(new Error('audio-unavailable')),{once:true});
            clip.play().catch(reject);
          });
          cancelAnimationFrame(player.frame);target?.classList.remove('is-reading');
        }
      } while (token===player.token && repeat && index===null && !wordUnits);
    } catch (_) { if (token===player.token) D.showToast('这段发音暂时无法播放，请再试一次。'); }
    finally { if (token===player.token) stop(); }
  }
  function openWord(key, units = null) {
    D.stopAudio();
    const [han,reading=''] = key.split('|');
    const entry = song.dictionary?.[key];
    word = { key, units: units || reading.split(' ').filter(Boolean).map((jyutping,index)=>({character:[...han][index] || han,jyutping})) };
    const definitions = entry?.definitions?.slice(0,4) || [];
    document.getElementById('word-body').innerHTML = `<p class="word-kicker">${text('歌词里的字词')}</p><h2 id="word-heading">${text(han)}</h2><p class="word-reading" lang="yue-Latn">${escape(reading)}</p><button class="button primary" data-word-play>${icon('speaker-high')}${text('听发音')}</button>${definitions.length ? `<ul class="word-definitions">${definitions.map(def => `<li>${escape(def.text)}</li>`).join('')}</ul>` : `<p class="word-empty">${text('这份示例词典暂未收录该字。可以先听发音，结合本句理解。')}</p>`}<p class="word-context">${text(line().meaning || line().text)}</p><p class="word-source">${text('释义来自项目已有词典数据：CC-CEDICT、CC-CANTO 与粤语词典。请结合歌词语境理解。')}</p>`;
    document.getElementById('word-dialog').showModal();
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.readerMode) { stop(); mode=button.dataset.readerMode; renderContent(); }
    else if (button.dataset.readerSetting) {
      const key=button.dataset.readerSetting;settings[key]=key==='size'?(settings.size==='large'?'normal':'large'):!settings[key];persist();applySettings();
    } else if (button.dataset.linePlay!==undefined) { setLine(Number(button.dataset.linePlay));play(); }
    else if (button.dataset.readLine!==undefined) { setLine(Number(button.dataset.readLine));play(Number(button.dataset.readIndex)); }
    else if (button.dataset.wordLine!==undefined) {
      setLine(Number(button.dataset.wordLine));const unit=line().units[Number(button.dataset.wordIndex)];openWord(unit.character+'|'+unit.jyutping,[unit]);
    } else if (button.dataset.wordKey) openWord(button.dataset.wordKey);
    else if (button.dataset.songAction==='previous') setLine(current-1,true);
    else if (button.dataset.songAction==='next') setLine(current+1,true);
    else if (button.dataset.songAction==='play') { if(player.running) stop(); else play(); }
    else if (button.dataset.songAction==='repeat') { repeat=!repeat;updateControls(); }
  });
  root.addEventListener('input',event=>{if(event.target.id==='vocabulary-search'){wordQuery=event.target.value;filterWords();}});
  root.addEventListener('change',event=>{
    if(event.target.id==='reader-speed'){settings.speed=Number(event.target.value);persist();if(player.clip)player.clip.playbackRate=settings.speed;}
    if(event.target.id==='line-select')setLine(Number(event.target.value));
  });
  root.addEventListener('keydown',event=>{
    const tab=event.target.closest('[data-reader-mode]');
    if(tab&&['ArrowLeft','ArrowRight'].includes(event.key)){
      event.preventDefault();const tabs=[...root.querySelectorAll('[data-reader-mode]')],index=tabs.indexOf(tab);const next=tabs[(index+(event.key==='ArrowRight'?1:2))%3];next.click();next.focus();
    }
  });
  document.getElementById('word-body').addEventListener('click',event=>{if(event.target.closest('[data-word-play]')){if(player.running)stop();else if(word)play(null,word.units);}});
  window.DemoSong={render,stop};
  if(D.state.view==='song')render(D.activeSong);
})();
