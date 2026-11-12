(() => {
  'use strict';
  const observability = document.createElement('script');
  observability.src = new URL('../vercel-observability.js', document.currentScript.src);
  document.head.appendChild(observability);
  const song = JSON.parse(document.getElementById('song-data').textContent);
  const dictionary = JSON.parse(document.getElementById('dictionary-data').textContent);
  const $ = id => document.getElementById(id);
  let clip = new Audio();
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
    return `${edgeRoot}${edgeSongFolder}/${mode}/${String(number).padStart(2, '0')}.mp3`;
  }
  let source = 'local';
  let playId = 0;
  let clearWordReading = null;
  const status = message => { $('status').textContent = message; };
  let reading = null;
  let linePlayback = null;
  function clearReading() {
    if (!reading) return;
    clearInterval(reading.timer);
    clearTimeout(reading.stepTimer);
    cancelAnimationFrame(reading.frame);
    reading.activeNodes.forEach(node => node.classList.remove('is-reading'));
    reading.item?.classList.remove('is-playing');
    reading = null;
  }
  function markReading(index) {
    if (!reading || index === reading.index) return;
    reading.activeNodes.forEach(node => node.classList.remove('is-reading'));
    reading.index = index;
    reading.activeNodes = reading.nodes.filter(node => Number(node.dataset.readingIndex) === index);
    reading.activeNodes.forEach(node => node.classList.add('is-reading'));
  }
  function followReading(index) {
    if (!reading || index <= reading.target) return;
    const current = reading;
    current.target = index;
    if (current.stepTimer !== null) return;
    const advance = () => {
      if (reading !== current) return;
      current.stepTimer = null;
      if (current.index >= current.target) return;
      markReading(current.index + 1);
      current.stepTimer = setTimeout(advance, 180);
    };
    advance();
  }
  function beginReading(line, chars, highlightFirst = true) {
    clearReading();
    const item = chars.closest('.full-item');
    reading = {nodes: [...chars.querySelectorAll('[data-reading-index]')], activeNodes: [], index: -1, timer: null, stepTimer: null, frame: null, target: 0, item};
    item?.classList.add('is-playing');
    item?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
    if (highlightFirst) markReading(0);
    return characterOffset => {
      let count = 0;
      for (let i = 0; i <= characterOffset && i < line.text.length; i++) {
        if (line.units[count] && line.text[i] === line.units[count].character) count++;
      }
      followReading(Math.min(count - 1, line.units.length - 1));
    };
  }
  function stop() { playId++; clearReading(); clearWordReading?.(); clearWordReading=null; if (linePlayback) { linePlayback.timers.forEach(clearTimeout); linePlayback.sources.forEach(source => { try { source.stop(); } catch {} }); linePlayback.context.close(); linePlayback = null; } clip.ontimeupdate=null; clip.onplaying=null; clip.onended=null; clip.onerror=null; clip.pause(); clip.currentTime=0; clip.playbackRate=1; if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  function playSyllable(unit, reading) {
    stop();
    if (!reading) { status('这处粤拼缺少声调，待校订。'); return; }
    clip=getClip('../../jyutping-audio/public/audio/'+reading+'.mp3');
    clip.currentTime=0;
    clip.play().then(()=>status('正在播放本地音节：'+unit.character+' · '+reading)).catch(()=>status('本地音节 '+reading+' 暂无录音。'));
  }
  async function playLocalSyllableLine(number, line, chars) {
    if (!line.units.some(unit => unit.jyutping) || (typeof line.text === 'string' && /[A-Za-z]/.test(line.text))) { playEdgeLine(number, line, chars, true); return; }
    stop();
    const request = playId;
    const syllableOnsets = window.syllableOnsets || {};
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) { status('此浏览器不支持整句逐字播放，请使用微软版。'); return; }
    const context = new Context();
    const playback = {context, sources: [], timers: []};
    linePlayback = playback;
    beginReading(line, chars, false);
    const units = line.units.map((unit, index) => ({unit, index})).filter(({unit}) => unit.jyutping);
    status('');
    try {
      await context.resume();
      const buffers = await Promise.all(units.map(async ({unit}) => {
        const response = await fetch('../../jyutping-audio/public/audio/' + unit.jyutping + '.mp3');
        if (!response.ok) throw new Error(unit.jyutping);
        return context.decodeAudioData(await response.arrayBuffer());
      }));
      if (request !== playId) return;
      const rate = window.songSlowMode ? .75 : 1.08;
      let at = context.currentTime + .05;
      units.forEach(({unit, index}, i) => {
        const source = context.createBufferSource();
        source.buffer = buffers[i];
        source.playbackRate.value = rate;
        source.connect(context.destination);
        source.start(at);
        playback.sources.push(source);
        playback.timers.push(setTimeout(() => { if (request === playId) markReading(index); }, Math.max(0, (at - context.currentTime + (syllableOnsets[unit.jyutping] || 0) / rate) * 1000)));
        at += buffers[i].duration / rate;
      });
      playback.sources.at(-1).onended = () => { if (request === playId) { clearReading(); linePlayback = null; context.close(); status(''); } };
      status('');
    } catch (error) {
      if (request === playId) { clearReading(); linePlayback = null; context.close(); status('无法播放第 ' + number + ' 句本地音节。'); }
    }
  }
  function playEdgeLine(number, line, chars, englishFallback = false) {
    stop(); clip=getClip(recordedAudioUrl(number)); clip.currentTime=0;
    const request=playId;
    clip.onended=clearReading; clip.onerror=clearReading;
    clip.playbackRate=englishFallback||!line.units.some(unit=>unit.jyutping)?1:(window.songSlowMode?.4:.55);
    clip.play().then(()=>{if(request===playId){beginReading(line,chars);const advance=()=>{if(request!==playId||!reading)return;if(Number.isFinite(clip.duration)&&clip.duration>0)followReading(Math.min(line.units.length-1,Math.floor(clip.currentTime/clip.duration*line.units.length)));reading.frame=requestAnimationFrame(advance);};reading.frame=requestAnimationFrame(advance);status(englishFallback?'正在播放第 '+number+' 句含英文的整句录音。':'正在播放第 '+number+' 句 '+edgeVoice+' '+(edgeVoice==='WanLung'?'男声':'女声')+'。');}}).catch(()=>{if(request===playId){clearReading();status('无法播放第 '+number+' 句微软录音。');}});
  }
  function playEdgeCharacter(unit) {
    stop(); clip=getClip(edgeRoot+'chars/'+unit.character.codePointAt(0).toString(16)+'-'+(unit.jyutping||'unknown')+'.mp3'); clip.currentTime=0;
    clip.play().then(()=>status('')).catch(()=>status('无法播放「'+unit.character+'」的微软录音。'));
  }
  function playEdgeSpoken(number) {
    stop(); clip=getClip(recordedAudioUrl(number, 'spoken')); clip.currentTime=0;
    clip.playbackRate=window.songSlowMode?.4:.55;
    clip.play().then(()=>status('正在播放第 '+number+' 句的粤语口语说法。')).catch(()=>status('无法播放这句粤语口语说法。'));
  }
  function speak(text, line, chars) {
    stop();
    const request=playId;
    if (!('speechSynthesis' in window)) { status('浏览器不支持整句朗读。'); return; }
    const voice=speechSynthesis.getVoices().find(v=>/^yue[-_]/i.test(v.lang)||/^zh[-_]HK/i.test(v.lang));
    if (!voice) { status('设备未安装粤语语音；仍可使用逐字点读。'); return; }
    const utterance=new SpeechSynthesisUtterance(text); utterance.voice=voice; utterance.lang=voice.lang; utterance.rate=window.songSlowMode?.3:.35;
    if(line&&chars){
      let onPosition=null;
      utterance.onstart=()=>{if(request!==playId)return;onPosition=beginReading(line,chars);const started=performance.now();reading.timer=setInterval(()=>{if(request===playId) followReading(Math.min(line.units.length-1,Math.floor((performance.now()-started)/1100)));},120);};
      utterance.onboundary=e=>{if(request===playId&&onPosition)onPosition(e.charIndex);};
      utterance.onend=()=>{if(request===playId)clearReading();};
    }
    utterance.onerror=()=>{if(request===playId){clearReading();status('整句粤语语音播放失败。');}}; speechSynthesis.speak(utterance); status('系统朗读：'+text);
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
      unit.candidates.forEach(candidate=>choices.append(makeButton('▶ 本地 '+candidate,'action',()=>playSyllable(unit,candidate))));
      definitions.append(choices);
    }
    $('dialog-context').textContent='所在歌词：'+line.text;
    window.renderDictionaryDetails?.(term,reading,line,entry);
    $('word-dialog').showModal();
  }
  function playPronunciation(unit,line,index) {
    if(source==='microsoft') { playEdgeCharacter(unit); return; }
    playSyllable(unit,unit.jyutping||unit.candidates[0]);
  }
  function playWord(units, onUnit) {
    stop();
    clearWordReading = () => onUnit?.(-1);
    const request = playId;
    const audio = new Audio();
    clip = audio;
    const next = index => {
      if (request !== playId) return;
      if (index >= units.length) { clearWordReading?.(); clearWordReading=null; return; }
      const unit = units[index];
      const reading = unit.jyutping;
      if (!reading) { next(index + 1); return; }
      onUnit?.(index);
      audio.src = source === 'microsoft'
        ? edgeRoot + 'chars/' + unit.character.codePointAt(0).toString(16) + '-' + reading + '.mp3'
        : '../../jyutping-audio/public/audio/' + reading + '.mp3';
      audio.currentTime = 0;
      audio.playbackRate = window.songSlowMode ? .75 : 1;
      audio.onended = () => next(index + 1);
      audio.onerror = () => { clearWordReading?.(); clearWordReading=null; status('这个音节暂时无法播放。'); };
      audio.play().catch(() => audio.onerror?.());
    };
    next(0);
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
    if (!line.units.some(unit => unit.jyutping)) { const plain=document.createElement('span');plain.className='latin-line';plain.textContent=line.text;chars.append(plain);return chars; }
    for(let i=0;i<line.units.length;) {
      const phrase=phrases.find(([start])=>start===i);
      if(phrase){
        const [start,length,term]=phrase; const group=document.createElement('div');group.className='word-group';
        line.units.slice(start,start+length).forEach((unit,offset)=>{const cell=document.createElement('ruby');cell.className='char word-cell';const han=makeButton(unit.character,'word-han',()=>showDictionary(line,index,start));han.dataset.readingIndex=start+offset;han.setAttribute('aria-label','查看词语 '+term+' 的词卡');const rt=document.createElement('rt');const jp=makeButton(unit.jyutping||unit.candidates[0]||'待校订','jp',()=>playPronunciation(unit,line,index));jp.dataset.readingIndex=start+offset;jp.setAttribute('aria-label','听 '+unit.character+' 的标音，使用当前发音版本');rt.append(jp);cell.append(han,rt);group.append(cell);});chars.append(group);i+=length;continue;
      }
      const unit=line.units[i];if(!unit.jyutping&&!/\p{Script=Han}/u.test(unit.character)){let run='';while(i<line.units.length&&!line.units[i].jyutping&&!/\p{Script=Han}/u.test(line.units[i].character)){run+=line.units[i].character;i++;}const text=document.createElement('span');text.className='latin-line';text.style.whiteSpace='pre-wrap';text.style.minWidth='0';text.textContent=run;chars.append(text);continue;}const unitIndex=i;const cell=document.createElement('ruby');cell.className='char';const jp=makeButton(unit.jyutping||unit.candidates[0]||'待校订','jp',()=>playPronunciation(unit,line,index));jp.dataset.readingIndex=unitIndex;jp.setAttribute('aria-label','听 '+unit.character+' 的标音，使用当前发音版本');const han=makeButton(unit.character,'han',()=>showDictionary(line,index,unitIndex));han.dataset.readingIndex=unitIndex;han.setAttribute('aria-label','查看 '+unit.character+' 的字词卡片');const rt=document.createElement('rt');rt.append(jp);cell.append(han,rt);chars.append(cell);i++;
    }
    return chars;
  }
  function render(){
    const full=$('full-lines');const fragment=document.createDocumentFragment();song.lines.forEach((line,index)=>{
      const item=document.createElement('div');item.className='full-item';if(line.stanza)item.classList.add('stanza-break');
      const row=document.createElement('div');row.className='full-row';const chars=makeCharacters(line,index);chars.classList.add('full-characters');const controls=document.createElement('div');controls.className='full-actions';
      const listen=makeButton('▶','full-listen',()=>source==='local'?playLocalSyllableLine(index+1,line,chars):playEdgeLine(index+1,line,chars));listen.setAttribute('aria-label','用当前发音版本听第 '+(index+1)+' 句');
      const daily=document.createElement('div');daily.className='daily-panel';daily.hidden=true;daily.id='daily-'+(index+1);
      const title=document.createElement('div');title.className='panel-title';title.textContent='日常怎么说 · 粤语口语';
      const body=document.createElement('p');body.textContent=line.spoken||'这句的日常说法还没有经过校订。';if(!line.spoken)body.className='daily-unavailable';
      daily.append(title,body);if(line.note){const note=document.createElement('small');note.textContent=line.note;daily.append(note);}
      if(line.spoken){const play=makeButton('▶ 朗读日常说法','action',()=>source==='microsoft'?playEdgeSpoken(index+1):speak(line.spoken));daily.append(play);}
      const dailyButton=makeButton('日常用语','daily-button',()=>{daily.hidden=!daily.hidden;dailyButton.setAttribute('aria-expanded',String(!daily.hidden));});dailyButton.setAttribute('aria-expanded','false');dailyButton.setAttribute('aria-controls',daily.id);
      controls.append(listen);row.append(controls,chars);if(line.spoken)row.append(dailyButton);item.append(row);if(line.spoken)item.append(daily);fragment.append(item);
    });
    full.append(fragment);
  }
  function setSource(next){if(next==='microsoft'&&!song.audioReady)return;stop();source=next;const local=source==='local';$('source-local').setAttribute('aria-selected',String(local));$('source-microsoft').setAttribute('aria-selected',String(!local));$('audio-content').setAttribute('aria-labelledby',local?'source-local':'source-microsoft');$('source-note').textContent=local?'本地版：整句逐字播放已标注的粤拼音节录音，发声时点亮对应汉字。':'微软版：单字与整句使用预生成的 '+edgeVoice+(edgeVoice==='WanLung'?' 男声':' 女声')+'；单字合成未指定粤拼，可能读错多音字。';status('');}
  const microsoft=$('source-microsoft');if(song.audioReady){microsoft.disabled=false;microsoft.textContent='微软版';}else microsoft.hidden=true;
  $('source-local').addEventListener('click',()=>setSource('local'));microsoft.addEventListener('click',()=>setSource('microsoft'));
  $('toggle-jp')?.remove();
  document.body.classList.remove('hide-jp');
  const themeButtons=[...document.querySelectorAll('[data-theme-option]')];function setTheme(theme){if(!themeButtons.some(b=>b.dataset.themeOption===theme))return;document.body.dataset.theme=theme;themeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeOption===theme)));}
  themeButtons.forEach(b=>b.addEventListener('click',()=>setTheme(b.dataset.themeOption)));setTheme('forest');
  $('dialog-close').addEventListener('click',()=>$('word-dialog').close());$('word-dialog').addEventListener('click',e=>{if(e.target===$('word-dialog'))$('word-dialog').close();});
  render();setSource('local');
  window.songPlayer={stop, togglePause(){if(clip && !clip.paused){clip.pause();return false;}if(clip?.paused && clip.currentTime>0){clip.play();return true;}if('speechSynthesis' in window){if(speechSynthesis.paused){speechSynthesis.resume();return true;}speechSynthesis.pause();return false;}return false;}};
  window.songLearningApi = {
    song, dictionary, makeCharacters, showDictionary, openWord, playWord, stop, recordedAudioUrl,
    playLine(index, chars) {
      const line = song.lines[index];
      if (line) return source === 'local' ? playLocalSyllableLine(index + 1, line, chars) : playEdgeLine(index + 1, line, chars);
    },
    playSpoken(index) {
      const line = song.lines[index];
      if (line?.spoken) return source === 'microsoft' ? playEdgeSpoken(index + 1) : speak(line.spoken);
    },
    playUnit(unit) { playPronunciation(unit); }
  };
  // Older song pages omit the shared word-card presentation files.
  // Load them once here so every song uses the same dictionary card.
  const learningScript = document.currentScript.src;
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
  // Warm only the first few local sounds after the page has loaded. Mobile connections
  // should not compete with the page or download the unused Microsoft version.
  if (!navigator.connection?.saveData) {
    window.addEventListener('load', () => {
      const warm = () => {
        const readings = [...new Set(song.lines[0].units.map(unit => unit.jyutping).filter(Boolean))].slice(0, 6);
        readings.forEach(reading => {
          getClip('../../jyutping-audio/public/audio/' + reading + '.mp3').load();
        });
      };
      if ('requestIdleCallback' in window) requestIdleCallback(warm);
      else setTimeout(warm, 200);
    }, {once: true});
  }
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
