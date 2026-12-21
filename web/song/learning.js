(() => {
  'use strict';
  const observability = document.createElement('script');
  observability.src = new URL('../vercel-observability.js', document.currentScript.src);
  document.head.appendChild(observability);
  const typographyStyle = document.createElement('link');
  typographyStyle.rel = 'stylesheet';
  typographyStyle.href = new URL('learning-typography.css', document.currentScript.src).href;
  document.head.append(typographyStyle);
  const readerStyle = document.createElement('link'); readerStyle.rel = 'stylesheet';
  readerStyle.href = new URL('reader-controls.css', document.currentScript.src).href;
  document.head.append(readerStyle);
  const song = JSON.parse(document.getElementById('song-data').textContent);
  const dictionary = JSON.parse(document.getElementById('dictionary-data').textContent);
  const $ = id => document.getElementById(id);
  let clip = new Audio();
  let playbackKind = 'line';
  window.songPlaybackSpeed = 1;
  const audioCache = new Map();
  function getClip(url) {
    if (audioCache.has(url)) {
      const audio = audioCache.get(url);
      audioCache.delete(url);
      audioCache.set(url, audio);
      return audio;
    }
    const audio = new Audio(url);
    audio.preload = 'auto';
    audioCache.set(url, audio);
    if (audioCache.size > 64) audioCache.delete(audioCache.keys().next().value);
    return audio;
  }
  const tones = {'1':'高平','2':'高升','3':'中平','4':'低降','5':'低升','6':'低平'};
  const edgeVoice = song.ttsVoice === 'WanLung' ? 'WanLung' : 'HiuGaai';
  const edgeRoot = edgeVoice === 'WanLung' ? '../../tts-samples/edge/wan-lung/' : '../../tts-samples/edge/';
  const edgeSongFolder = (song.edgeAudioPrefix || song.id).replace(/\/$/, '');
  function recordedAudioUrl(number, mode = 'lines') {
    const version = mode === 'lines' && song.recordedAudioVersion ? '?v=' + encodeURIComponent(song.recordedAudioVersion) : '';
    return `${edgeRoot}${edgeSongFolder}/${mode}/${String(number).padStart(2, '0')}.mp3${version}`;
  }
  const learningScript = document.currentScript.src;
  const microsoftSyllablesReady = window.singcantonMicrosoftSyllables ? Promise.resolve() : new Promise(resolve => {
    const script = document.createElement('script');
    script.src = new URL('microsoft-syllables.js', learningScript).href;
    script.onload = script.onerror = resolve;
    document.head.append(script);
  });
  const edgeDirectory = new URL('../tts-samples/edge/', learningScript);
  const cueCache = new Map();
  let timingModule;
  let currentLine = null;
  let playId = 0;
  let clearWordReading = null;
  const status = message => { $('status').textContent = message; };

  function stop() {
    playId++;
    const previous = currentLine;
    clearLine();
    clearWordReading?.();
    clearWordReading = null;
    clip.onplaying = clip.onpause = clip.onended = clip.onerror = null;
    clip.pause();
    clip.currentTime = 0;
    previous?.onCancel?.();
  }
  function clearLine() {
    if (!currentLine) return;
    cancelAnimationFrame(currentLine.frame);
    for (const node of currentLine.active) node.classList.remove('is-reading');
    currentLine.item?.classList.remove('is-playing');
    currentLine = null;
  }
  function rate(kind = playbackKind) {
    return (kind === 'syllable' ? 1 : .8) * window.songPlaybackSpeed;
  }
  function timing() {
    return timingModule ||= import(new URL('recorded-timing.mjs', learningScript).href);
  }
  function prepareCues(url, line) {
    if (cueCache.has(url)) return cueCache.get(url);
    const words = line.recordedWordTimings || [];
    const cues = (async () => {
      const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Context) return words;
      const response = await fetch(url);
      if (!response.ok) return words;
      const buffer = await new Context(1, 1, 16000).decodeAudioData(await response.arrayBuffer());
      const {recordedCues} = await timing();
      return recordedCues(line.units, buffer.getChannelData(0), buffer.sampleRate, words);
    })().catch(() => words);
    cueCache.set(url, cues);
    return cues;
  }
  function syncLine(state) {
    if (currentLine !== state || state.audio.paused) return;
    const cue = state.cueAt?.(state.cues, state.audio.currentTime);
    if (cue !== state.cue) {
      for (const node of state.active) node.classList.remove('is-reading');
      state.active = cue ? state.nodes.filter(({from, to}) => from < cue[1] && to > cue[0]).map(({node}) => node) : [];
      for (const node of state.active) node.classList.add('is-reading');
      state.cue = cue;
    }
    state.frame = requestAnimationFrame(() => syncLine(state));
  }
  function playEdgeLine(number, line, chars, {onStart, onEnd, onError, onCancel} = {}) {
    stop();
    playbackKind = 'line';
    const url = recordedAudioUrl(number);
    const audio = clip = getClip(url);
    audio.playbackRate = rate();
    const state = {
      audio, onCancel, cues: line.recordedWordTimings || [], active: [],
      item: chars.closest('.full-item'),
      nodes: [...chars.querySelectorAll('[data-reading-index]')].map(node => {
        const from = Number(node.dataset.readingIndex);
        return {node, from, to: Number(node.dataset.readingEnd || from + 1)};
      }),
    };
    currentLine = state;
    const failed = () => {
      if (currentLine !== state) return;
      clearLine();
      status('无法播放第 ' + number + ' 句微软录音。');
      onError?.();
    };
    audio.onplaying = () => {
      if (currentLine !== state) return;
      if (!state.started) {
        state.started = true;
        window.scMetric?.('line');
        state.item?.classList.add('is-playing');
        state.item?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
        onStart?.();
      }
      cancelAnimationFrame(state.frame);
      syncLine(state);
    };
    audio.onpause = () => cancelAnimationFrame(state.frame);
    audio.onended = () => {
      if (currentLine !== state) return;
      clearLine();
      onEnd?.();
    };
    audio.onerror = failed;
    audio.currentTime = 0;
    status('');
    audio.play().catch(failed);
    Promise.all([timing(), prepareCues(url, line)]).then(([{cueAt}, cues]) => {
      state.cues = cues;
      state.cueAt = cueAt;
    }).catch(() => {});
  }
  function playEdgeSpoken(number) {
    stop();
    playbackKind = 'spoken';
    clip = getClip(recordedAudioUrl(number, 'spoken'));
    clip.currentTime = 0;
    clip.playbackRate = rate();
    const request = playId;
    clip.play().then(() => {
      if (request === playId) window.scMetric?.('spoken');
      if (request === playId) status('正在播放第 ' + number + ' 句的粤语口语说法。');
    }).catch(() => {
      if (request === playId) status('无法播放这句粤语口语说法。');
    });
  }
  function syllablePath(reading) {
    const matches = window.singcantonMicrosoftSyllables?.[reading];
    return matches?.[edgeVoice] || matches?.WanLung || matches?.HiuGaai;
  }
  async function playReadings(readings, onUnit) {
    stop();
    clearWordReading = () => onUnit?.(-1);
    const request = playId;
    await microsoftSyllablesReady;
    if (request !== playId) return;
    const finish = () => {
      if (request !== playId) return;
      clearWordReading?.();
      clearWordReading = null;
    };
    const failed = () => {
      if (request !== playId) return;
      finish();
      status('这处粤拼暂无微软单字录音。');
    };
    const paths = readings.map(syllablePath);
    if (!paths.length || paths.some(path => !path)) { failed(); return; }
    playbackKind = 'syllable';
    const audio = clip = new Audio();
    const next = index => {
      if (request !== playId) return;
      if (index === paths.length) { finish(); return; }
      audio.src = new URL(paths[index], edgeDirectory).href;
      audio.playbackRate = rate('syllable');
      audio.onplaying = () => { if (request === playId) {
        if (index === 0) window.scMetric?.('tap');
        onUnit?.(index);
      } };
      audio.onended = () => next(index + 1);
      audio.onerror = failed;
      audio.play().catch(failed);
    };
    status('');
    next(0);
  }
  function makeButton(label,className,action) { const button=document.createElement('button'); button.type='button'; button.className=className; button.textContent=label; button.addEventListener('click',action); return button; }
  function showDictionary(line,lineIndex,unitIndex) {
    const unit=line.units[unitIndex];
    const phrase=dictionary.placements[lineIndex].find(([start,length])=>unitIndex>=start&&unitIndex<start+length);
    const term=phrase?phrase[2]:unit.character;
    const reading=phrase?phrase[3]:(unit.candidates.length?unit.candidates.join(' / '):'待校订');
    const lookup=phrase?phrase[3]:unit.jyutping;
    const entry=dictionary.entries[term+'|'+lookup];
    $('dialog-char').textContent=entry&&entry.traditional!==term?entry.traditional+'（'+term+'）':term;
    $('dialog-heading').textContent=reading;
    $('dialog-tone').textContent=phrase?'':tones[unit.jyutping.slice(-1)]?'声调 '+unit.jyutping.slice(-1)+' · '+tones[unit.jyutping.slice(-1)]:'';
    $('dialog-tone').hidden=!$('dialog-tone').textContent;
    const definitions=$('dialog-definitions'); definitions.replaceChildren();
    const label=document.createElement('div'); label.className='dict-label'; label.textContent='Jyut Dictionary · 英文释义'; definitions.append(label);
    if(entry) entry.definitions.forEach(item=>{const row=document.createElement('p'); row.className='dict-definition'; row.textContent=item.text; const tag=document.createElement('span'); tag.className='dict-source'; tag.textContent='CC-CANTO'; row.append(tag); definitions.append(row);});
    else {const row=document.createElement('p');row.className='dict-note';row.textContent='此读音暂未在现有词典资料中找到对应释义。';definitions.append(row);}
    const note=document.createElement('p');note.className='dict-note';note.textContent='词义会随语境变化。';definitions.append(note);
    if (!phrase && unit.candidates.length > 1) {
      const choices=document.createElement('div');choices.className='reading-choices';
      unit.candidates.forEach(candidate=>choices.append(makeButton('▶ '+candidate,'action',()=>playReadings([candidate]))));
      definitions.append(choices);
    }
    $('dialog-context').textContent='所在歌词：'+line.text+(line.meaning?'。本句意思：'+line.meaning:'');
    window.renderDictionaryDetails?.(term,reading,line,entry);
    $('word-dialog').showModal();
  }
  async function playPronunciation(unit, index, chars) {
    stop();
    const request = playId;
    await microsoftSyllablesReady;
    if (request !== playId) return;
    const reading = unit.jyutping || unit.candidates[0];
    if (chars && !syllablePath(reading)) {
      playEdgeLine(index + 1, song.lines[index], chars, {onStart: () => status('此处暂无微软单字录音，正在播放原句。')});
      return;
    }
    playReadings([reading]);
  }
  function playWord(units, onUnit) {
    const spoken = units.flatMap((unit, index) => unit.jyutping ? [{reading: unit.jyutping, index}] : []);
    playReadings(spoken.map(unit => unit.reading), index => onUnit?.(spoken[index]?.index ?? -1));
  }
  function openWord(term, reading, line) {
    const entry = dictionary.entries[term + '|' + reading];
    $('dialog-char').textContent = term;
    $('dialog-heading').textContent = reading;
    $('dialog-tone').textContent = '粤典词汇 · 点粤拼听发音';
    $('dialog-definitions').replaceChildren();
    $('dialog-context').textContent = '所在歌词：' + line.text;
    window.renderDictionaryDetails?.(term, reading, line, entry);
    $('word-dialog').showModal();
  }
  function makeCharacters(line,index) {
    const chars=document.createElement('div'); chars.className='characters'; const phrases=dictionary.placements[index];
    const unitWeight = unit => unit.jyutping || /\p{Script=Han}/u.test(unit.character) ? 1
      : /[\p{Script=Latin}\p{N}'’]/u.test(unit.character) ? .55 : /^\s+$/.test(unit.character) ? 10 / 42 : 14 / 42;
    chars.style.setProperty('--lyric-units', Math.max(1, line.units.reduce((sum, unit) => sum + unitWeight(unit), 0)));
    function makeReading(unit, unitIndex, cell) {
      const reading = unit.jyutping || unit.candidates[0] || '待校订';
      const rt = document.createElement('rt');
      const jp = makeButton(reading, 'jp', () => playPronunciation(unit, index, chars));
      jp.dataset.readingIndex = unitIndex;
      jp.setAttribute('aria-label', '听 ' + unit.character + ' ' + reading + ' 的微软粤语发音');
      const match = /^([a-z]+)([1-6])$/i.exec(reading);
      if (match) {
        const tone = Number(match[2]);
        const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]][tone - 1];
        const checked = /[ptk]$/i.test(match[1]);
        const y = pitch => 34 - (pitch - 1) * 7;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'lyric-tone');
        svg.setAttribute('viewBox', '0 0 60 40');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        const contour = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        contour.setAttribute('d', `M${checked ? 22 : 14} ${y(pitches[0])} L${checked ? 38 : 46} ${y(pitches[1])}`);
        svg.append(contour);
        cell.dataset.lyricTone = match[2];
        const number = document.createElement('sup');
        number.textContent = match[2];
        jp.textContent = match[1];
        jp.append(number);
        rt.append(svg);
      }
      rt.append(jp);
      return rt;
    }
    for(let i=0;i<line.units.length;) {
      const phrase=phrases.find(([start])=>start===i);
      if(phrase){
        const [start,length,term]=phrase; const group=document.createElement('div');group.className='word-group';
        line.units.slice(start,start+length).forEach((unit,offset)=>{const cell=document.createElement('ruby');cell.className='char word-cell';const han=makeButton(unit.character,'word-han',()=>showDictionary(line,index,start));han.dataset.readingIndex=start+offset;han.setAttribute('aria-label','查看词语 '+term+' 的词卡');cell.append(han,makeReading(unit,start+offset,cell));group.append(cell);});chars.append(group);i+=length;continue;
      }
      const unit = line.units[i];
      if (!unit.jyutping && !/\p{Script=Han}/u.test(unit.character)) {
        const start = i;
        const isWord = /[\p{Script=Latin}\p{N}'’]/u;
        const word = isWord.test(unit.character);
        let run = '';
        while (i < line.units.length && !line.units[i].jyutping && !/\p{Script=Han}/u.test(line.units[i].character) && word === isWord.test(line.units[i].character)) {
          run += line.units[i++].character;
        }
        const text = document.createElement('span');
        text.className = word ? 'latin-line' : 'lyric-inline-text';
        text.style.setProperty('--lyric-run-units', line.units.slice(start, i).reduce((sum, part) => sum + unitWeight(part), 0));
        text.textContent = run;
        if (word) {
          text.dataset.readingIndex = start;
          text.dataset.readingEnd = i;
        }
        chars.append(text);
        continue;
      }
      const unitIndex=i;const cell=document.createElement('ruby');cell.className='char';const han=makeButton(unit.character,'han',()=>showDictionary(line,index,unitIndex));han.dataset.readingIndex=unitIndex;han.setAttribute('aria-label','查看 '+unit.character+' 的字词卡片');cell.append(han,makeReading(unit,unitIndex,cell));chars.append(cell);i++;
    }
    return chars;
  }
  function render(){
    const full=$('full-lines');const fragment=document.createDocumentFragment();song.lines.forEach((line,index)=>{
      const item=document.createElement('div');item.className='full-item';if(line.stanza)item.classList.add('stanza-break');
      const row=document.createElement('div');row.className='full-row';const chars=makeCharacters(line,index);chars.classList.add('full-characters');const controls=document.createElement('div');controls.className='full-actions';
      const listen=makeButton('▶','full-listen',()=>playEdgeLine(index+1,line,chars));listen.setAttribute('aria-label','听第 '+(index+1)+' 句');
      const daily=document.createElement('div');daily.className='daily-panel';daily.hidden=true;daily.id='daily-'+(index+1);
      const title=document.createElement('div');title.className='panel-title';title.textContent='日常怎么说 · 粤语口语';
      const body=document.createElement('p');body.textContent=line.spoken||'这句的日常说法还没有经过校订。';if(!line.spoken)body.className='daily-unavailable';
      daily.append(title,body);if(line.note){const note=document.createElement('small');note.textContent=line.note;daily.append(note);}
      if(line.spoken){const play=makeButton('▶ 朗读日常说法','action',()=>playEdgeSpoken(index+1));daily.append(play);}
      const dailyButton=makeButton('','daily-button',()=>{daily.hidden=!daily.hidden;dailyButton.setAttribute('aria-expanded',String(!daily.hidden));});dailyButton.setAttribute('aria-label','日常用语');dailyButton.title='日常用语';dailyButton.setAttribute('aria-expanded','false');dailyButton.setAttribute('aria-controls',daily.id);
      const dailyIcon=document.createElement('span');dailyIcon.textContent='🗣';dailyIcon.setAttribute('aria-hidden','true');dailyButton.append(dailyIcon);
      controls.append(listen);row.append(controls,chars);if(line.spoken)row.append(dailyButton);item.append(row);if(line.spoken)item.append(daily);fragment.append(item);
    });
    full.append(fragment);
  }
  $('source-local')?.remove();
  $('source-microsoft')?.remove();
  $('audio-content').removeAttribute('aria-labelledby');
  $('audio-content').setAttribute('aria-label', '歌曲学习内容');
  $('toggle-jp')?.remove();
  document.body.classList.remove('hide-jp');
  const themeButtons=[...document.querySelectorAll('[data-theme-option]')];function setTheme(theme){if(!themeButtons.some(b=>b.dataset.themeOption===theme))return;document.body.dataset.theme=theme;themeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeOption===theme)));}
  themeButtons.forEach(b=>b.addEventListener('click',()=>setTheme(b.dataset.themeOption)));setTheme('forest');
  $('dialog-close').addEventListener('click',()=>$('word-dialog').close());$('word-dialog').addEventListener('click',e=>{if(e.target===$('word-dialog'))$('word-dialog').close();});
  render();
  window.songPlayer = {
    stop,
    setRate() { clip.playbackRate = rate(); },
    setSpeed(value) {
      const speed = Number(value);
      if (![.75, 1, 1.25].includes(speed)) return;
      window.songPlaybackSpeed = speed;
      window.songSlowMode = speed < 1;
      clip.playbackRate = rate();
      window.dispatchEvent(new CustomEvent('song:ratechange', {detail:speed}));
    },
    togglePause() {
      if (!clip.paused) { clip.pause(); return false; }
      if (clip.currentTime > 0 && !clip.ended) { clip.play().catch(() => {}); return true; }
      return false;
    },
  };
  window.songLearningApi = {
    song, dictionary, makeCharacters, showDictionary, openWord, playWord, playReadings, stop,
    playLine(index, chars, options) {
      const line = song.lines[index];
      if (line && chars) playEdgeLine(index + 1, line, chars, options);
    },
    playSpoken(index) {
      if (song.lines[index]?.spoken) playEdgeSpoken(index + 1);
    },
    playUnit: playPronunciation,
  };
  const loadRefinedIfMissing = () => {
    if (document.querySelector('script[src*="learning-refined.js"]')) return;
    if (!document.querySelector('link[href*="learning-refined.css"]')) {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = new URL('learning-refined.css', learningScript).href;
      document.head.append(style);
    }
    const refined = document.createElement('script');
    refined.src = new URL('learning-refined.js', learningScript).href;
    document.body.append(refined);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadRefinedIfMissing, {once:true});
  else loadRefinedIfMissing();
  const modesStyle = document.createElement('link');
  modesStyle.rel = 'stylesheet';
  modesStyle.href = new URL('learning-modes.css', learningScript).href;
  document.head.append(modesStyle);
  const modesScript = document.createElement('script');
  modesScript.src = new URL('learning-modes.js', learningScript).href;
  document.body.append(modesScript);
  const navigationScript = document.createElement('script');
  navigationScript.src = new URL('../navigation-progress.js', document.currentScript.src).href;
  document.head.append(navigationScript);
})();

if (!window.__singcantonScriptSwitcherLoading) {
  window.__singcantonScriptSwitcherLoading = true;
  const switcherScript = document.createElement('script');
  switcherScript.src = '../../script-switcher.js';
  document.head.append(switcherScript);
}

if (!window.__singcantonProgressLoading) {
  window.__singcantonProgressLoading = true;
  const progressScript = document.createElement('script');
  progressScript.src = '../../progress.js';
  document.head.append(progressScript);
}
