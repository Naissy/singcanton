(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const hero = document.querySelector('.learning-page .hero');
  const toolbar = $('learning-settings');
  const lines = [...document.querySelectorAll('#full-lines .full-item')];
  if (!hero || !toolbar || !lines.length) return;
  $('toggle-jp')?.remove();
  document.body.classList.remove('hide-jp');
  document.documentElement.lang = 'zh-HK';
  const eyebrow = hero.querySelector('.eyebrow');
  eyebrow?.remove();
  const artistMeta = hero.querySelector('.meta');
  if (artistMeta && !artistMeta.textContent.startsWith('歌手 · ')) artistMeta.prepend('歌手 · ');
  hero.querySelectorAll('.tags .tag').forEach(tag => {
    const label = tag.textContent;
    const palette = ['life', 'breakup', 'inspire', 'romance', 'nostalgia'];
    tag.dataset.category = /失戀|失恋|分手|離別|离别|心碎/.test(label) ? 'breakup'
      : /浪漫|愛|爱|情歌|暗戀|暗恋/.test(label) ? 'romance'
      : /勵志|励志|自信|堅持|坚持|自強|自强|希望/.test(label) ? 'inspire'
      : /懷舊|怀旧|經典|经典|復古|复古|年代|回憶|回忆/.test(label) ? 'nostalgia'
      : palette[[...label].reduce((sum, char) => sum + char.codePointAt(0), 0) % palette.length];
  });
  toolbar.remove();
  const fontKey = 'singcanton-lyric-font';
  const fontControl = document.createElement('div');
  fontControl.className = 'lyric-font-control';
  fontControl.setAttribute('role', 'group');
  fontControl.setAttribute('aria-label', '歌词字体');
  const fontLabel = document.createElement('span');
  fontLabel.textContent = '字体';
  fontControl.append(fontLabel);
  const fontButtons = ['sans', 'song'].map((font, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = ['正常字体', '宋体'][index];
    button.dataset.lyricFontOption = font;
    button.addEventListener('click', () => {
      setLyricFont(font);
      try { localStorage.setItem(fontKey, font); } catch { /* The font can still be changed. */ }
    });
    fontControl.append(button);
    return button;
  });
  function setLyricFont(font) {
    const selectedFont = font === 'song' ? 'song' : 'sans';
    document.body.dataset.lyricFont = selectedFont;
    window.SingCantonTypography?.select(selectedFont, false);
    fontButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lyricFontOption === selectedFont)));
  }
  let savedFont = 'sans';
  try { savedFont = localStorage.getItem(fontKey); } catch { /* Use sans-serif when storage is unavailable. */ }
  setLyricFont(savedFont);
  const songTags = hero.querySelector('.tags');
  if (songTags) songTags.after(fontControl);
  else hero.append(fontControl);
  window.addEventListener('storage', event => { if (event.key === fontKey) setLyricFont(event.newValue); });
  const readerKey = 'singcanton:reader-preferences';
  let savedReader = {};
  try { savedReader = JSON.parse(localStorage.getItem(readerKey) || '{}') || {}; } catch (_) {}
  const readerState = {
    size:['small','normal','large'].includes(savedReader.size) ? savedReader.size : 'normal',
    tones:savedReader.tones !== false,
    speed:[.75,1,1.25].includes(savedReader.speed) ? savedReader.speed : 1
  };
  const readerControls = document.createElement('div');
  readerControls.className = 'reader-controls'; readerControls.setAttribute('role','group');
  readerControls.setAttribute('aria-label','歌词显示与播放设置');
  readerControls.innerHTML = '<label for="reader-size">字号 <select id="reader-size"><option value="small">小</option><option value="normal">标准</option><option value="large">大</option></select></label><button id="reader-tones" type="button">六声线</button><label for="reader-speed">速度 <select id="reader-speed"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option></select></label>';
  $('audio-content').prepend(readerControls);
  const sizeControl = $('reader-size'), toneControl = $('reader-tones'), speedControl = $('reader-speed');
  function saveReader() { try { localStorage.setItem(readerKey, JSON.stringify(readerState)); } catch (_) {} }
  function applyReader() {
    document.body.dataset.readerSize = readerState.size;
    document.body.dataset.readerTones = String(readerState.tones);
    sizeControl.value = readerState.size;
    toneControl.setAttribute('aria-pressed', String(readerState.tones));
    speedControl.value = String(readerState.speed);
  }
  sizeControl.addEventListener('change', () => { readerState.size = sizeControl.value; applyReader(); saveReader(); });
  toneControl.addEventListener('click', () => { readerState.tones = !readerState.tones; applyReader(); saveReader(); });
  speedControl.addEventListener('change', () => window.songPlayer.setSpeed(speedControl.value));
  window.addEventListener('song:ratechange', event => {
    readerState.speed = event.detail; applyReader(); saveReader();
    document.querySelectorAll('[data-control="slow"], [data-song-slow]').forEach(button => button.setAttribute('aria-pressed', String(event.detail < 1)));
  });
  window.songPlayer.setSpeed(readerState.speed); applyReader();
  const {song, playLine, playReadings} = window.songLearningApi;
  let activeDictionary = null;
  const simplifiedTags = new Map([['動詞','动词'],['語素','语素'],['名詞','名词'],['形容詞','形容词'],['詞綴','词缀'],['量詞','量词'],['副詞','副词'],['介詞','介词'],['代詞','代词'],['連詞','连词'],['助詞','助词'],['數詞','数词'],['區別詞','区别词'],['語句','语句'],['書面語','书面语']]);
  let activeReadingButton = null;
  const syllablesIn = reading => (reading.split('/')[0].match(/[a-z]+[1-6]/gi) || []);
  $('word-dialog')?.addEventListener('close', () => {
    if (activeReadingButton) window.songPlayer.stop();
  });
  const readingButton = (reading, label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dict-reading';
    button.textContent = reading;
    button.lang = 'yue-Latn';
    button.title = '播放微软粤语录音';
    button.setAttribute('aria-label', `点读${label}的粤拼 ${reading}`);
    button.addEventListener('click', () => {
      const syllables = syllablesIn(reading);
      if (!syllables.length) return;
      playReadings(syllables, index => {
        button.classList.toggle('is-playing', index >= 0);
        activeReadingButton = index >= 0 ? button : null;
      });
    });
    return button;
  };
  const dictionaryScriptBase = document.currentScript.src;
  const dictionaryExtraStates = new Map();
  const refreshOpenDictionary = () => {
    if (activeDictionary && $('word-dialog')?.open) window.renderDictionaryDetails(...activeDictionary);
  };
  function loadDictionaryExtras() {
    for (const file of ['wordshk-cards.js', 'mandarin-glosses.js']) {
      if (file === 'wordshk-cards.js' && window.singcantonWordshkCards) continue;
      if (dictionaryExtraStates.has(file)) continue;
      const script = document.createElement('script');
      script.src = new URL(file, dictionaryScriptBase).href;
      dictionaryExtraStates.set(file, 'loading');
      script.onload = () => {
        dictionaryExtraStates.set(file, 'loaded');
        refreshOpenDictionary();
      };
      script.onerror = () => {
        dictionaryExtraStates.delete(file);
        script.remove();
        const status = $('status');
        if (status) status.textContent = '词卡补充资料加载失败，请再次打开词卡重试。';
      };
      document.head.append(script);
    }
  }
  window.renderDictionaryDetails = (term, reading, line, entry) => {
    loadDictionaryExtras();
    const container = $('dialog-definitions');
    if (!container) return;
    activeDictionary = [term, reading, line, entry];
    const dialog = $('word-dialog');
    dialog?.classList.add('word-card');
    dialog?.setAttribute('aria-labelledby', 'dialog-char');
    if (dialog && !dialog.querySelector('.dict-sticky-head')) {
      const header = document.createElement('div');
      header.className = 'dict-sticky-head';
      const handle = document.createElement('div');
      handle.className = 'dict-drag-handle';
      handle.setAttribute('aria-hidden', 'true');
      header.append(handle, $('dialog-char'), $('dialog-heading'), $('dialog-tone'), $('dialog-close'));
      dialog.prepend(header);
      let touchStart = null;
      handle.addEventListener('pointerdown', event => { touchStart = event.clientY; handle.setPointerCapture(event.pointerId); });
      handle.addEventListener('pointerup', event => {
        if (touchStart !== null && event.clientY - touchStart > 70) dialog.close();
        touchStart = null;
      });
      dialog.addEventListener('close', () => { document.body.style.overflow = dialog.dataset.previousOverflow || ''; });
    }
    if (dialog && !dialog.open) {
      dialog.dataset.previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    container.classList.add('word-card-body');
    const heading = $('dialog-heading');
    if (heading && syllablesIn(reading).length) heading.replaceChildren(readingButton(reading, term));
    const section = (title, content) => {
      const block = document.createElement('section');
      block.className = 'dict-detail';
      const heading = document.createElement('h3');
      heading.textContent = title;
      block.append(heading);
      const body = document.createElement('p');
      body.textContent = content;
      block.append(body);
      container.append(block);
    };
    const examplesSection = (title, examples) => {
      if (!examples.length) return;
      const block = document.createElement('section');
      block.className = 'dict-detail dict-examples';
      const heading = document.createElement('h3');
      heading.textContent = title;
      const list = document.createElement('ul');
      examples.forEach(example => {
        const item = document.createElement('li');
        const parts = example.yue.match(/^(.*)\s+\(([^()]*)\)$/);
        const exampleText = parts ? parts[1] : example.yue;
        const syllables = parts ? syllablesIn(parts[2]) : [];
        const hanCount = [...exampleText].filter(char => /\p{Script=Han}/u.test(char)).length;
        const targetStart = exampleText.indexOf(term);
        const yue = document.createElement('div');
        yue.className = 'dict-example-line';
        if (hanCount && hanCount === syllables.length) {
          let hanIndex = 0;
          [...exampleText].forEach((char, index) => {
            if (!/\p{Script=Han}/u.test(char)) { yue.append(document.createTextNode(char)); return; }
            const ruby = document.createElement('ruby');
            ruby.className = 'dict-example-unit';
            if (targetStart >= 0 && index >= targetStart && index < targetStart + term.length) ruby.classList.add('is-target');
            const base = document.createElement('span');
            base.textContent = char;
            const rt = document.createElement('rt');
            rt.append(readingButton(syllables[hanIndex++], char));
            ruby.append(base, rt);
            yue.append(ruby);
          });
        } else {
          const before = targetStart < 0 ? exampleText : exampleText.slice(0, targetStart);
          yue.append(document.createTextNode(before));
          if (targetStart >= 0) {
            const mark = document.createElement('mark');
            mark.textContent = term;
            yue.append(mark, document.createTextNode(exampleText.slice(targetStart + term.length)));
          }
          if (syllables.length) {
            const fullReading = document.createElement('div');
            fullReading.className = 'dict-example-full-reading';
            fullReading.append(readingButton(parts[2], exampleText));
            item.append(yue, fullReading);
          } else item.append(yue);
        }
        if (!yue.parentNode) item.append(yue);
        if (example.eng) {
          const eng = document.createElement('small');
          eng.textContent = example.eng;
          item.append(eng);
        }
        list.append(item);
      });
      block.append(heading, list);
      container.append(block);
    };
    const existing = [...container.children];
    container.replaceChildren();
    const primaryReading = reading.split(' / ')[0];
    const records = window.singcantonWordshkCards?.[term + '|' + primaryReading]?.slice(0, 2) || [];
    const glosses = window.singcantonMandarinGlosses;
    const mandarin = glosses?.[term + '|' + primaryReading]
      || (entry?.traditional && glosses?.[entry.traditional + '|' + primaryReading]);
    if (records.length) {
      const senses = records.flatMap(record => record.senses.slice(0, 2));
      const chinese = senses.filter(sense => sense.yue);
      const english = senses.map(sense => sense.eng).filter(Boolean);
      const usage = senses.flatMap(sense => sense.examples).filter(example => example.yue);
      const phrases = usage.filter(example => !/[。！？!?]/.test(example.yue) && example.yue.length <= 24).slice(0, 3);
      const sentences = usage.filter(example => !phrases.includes(example)).slice(0, 2);
      const tags = [...new Set(records.flatMap(record => [...record.pos, ...record.labels]))].map(tag => simplifiedTags.get(tag) || tag);
      const meta = document.createElement('div');
      meta.className = 'dict-card-meta';
      tags.forEach(tag => { const badge = document.createElement('span'); badge.textContent = tag; meta.append(badge); });
      container.append(meta);
      if (mandarin) section('普通话释义', mandarin);
      if (chinese.length) section('粤语解释', chinese.map(sense => sense.yue).join('；'));
      examplesSection('配词与用法', phrases);
      examplesSection('粤语例句', sentences);
      if (english.length) {
        const englishDetails = document.createElement('details');
        englishDetails.className = 'dict-english';
        const englishSummary = document.createElement('summary');
        englishSummary.textContent = '英文释义';
        const text = document.createElement('p');
        text.textContent = english.join('；');
        englishDetails.append(englishSummary, text);
        container.append(englishDetails);
      }
      const credit = document.createElement('details');
      credit.className = 'dict-license';
      const creditSummary = document.createElement('summary');
      creditSummary.textContent = '来源：粤典 words.hk · 授权说明';
      const creditText = document.createElement('p');
      creditText.textContent = '© 2026 香港辭書有限公司。按非商业开放资料授权协议 1.0 使用。';
      const link = document.createElement('a');
      link.href = records[0].url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '查看原词条与授权标记';
      credit.append(creditSummary, creditText, link);
      container.append(credit);
    } else {
      const english = entry?.definitions?.map(item => item.text).filter(Boolean) || [];
      if (mandarin) section('普通话释义', mandarin);
      if (line.meaning || line.spoken) section('中文说明 · 本句语境', line.meaning || `日常说法：${line.spoken}`);
      if (english.length) {
        const englishDetails = document.createElement('details');
        englishDetails.className = 'dict-english';
        const englishSummary = document.createElement('summary');
        englishSummary.textContent = '英文释义';
        const text = document.createElement('p');
        text.textContent = english.slice(0, 3).join('；');
        englishDetails.append(englishSummary, text);
        container.append(englishDetails);
      }
      if (!mandarin && !english.length && !line.meaning && !line.spoken) section('词义', '目前没有经过核实的词典释义。');
      const credit = document.createElement('details');
      credit.className = 'dict-license';
      const creditSummary = document.createElement('summary');
      creditSummary.textContent = '来源：Jyut Dictionary · 资料说明';
      const creditText = document.createElement('p');
      creditText.textContent = '此卡的英文词义来自项目内置的 Jyut Dictionary 资料；本句中文说明不是词典释义。';
      const link = document.createElement('a');
      link.href = 'https://github.com/aaronhktan/jyut-dict';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '查看项目资料';
      credit.append(creditSummary, creditText, link);
      container.append(credit);
    }
    existing.filter(node => node.classList.contains('reading-choices')).forEach(node => container.append(node));
    const context = $('dialog-context');
    if (context) context.hidden = true;
  };
  const credits = document.querySelector('.credits-footer .credits-inner');
  if (credits) {
    const attribution = document.createElement('p');
    attribution.className = 'wordshk-attribution';
    attribution.innerHTML = '<strong>粤语词典</strong> 已公开词条摘录自 <a href="https://words.hk/" target="_blank" rel="noopener noreferrer">粵典 words.hk</a>（© 2026 香港辭書有限公司），按<a href="https://words.hk/base/hoifong/" target="_blank" rel="noopener noreferrer">非商业开放资料授权协议 1.0</a>使用；具体词条的来源链接见词卡。本站与粤典没有官方合作。';
    credits.append(attribution);
  }
  const spokenReadings = window.singcantonSpokenJyutping?.[document.body.dataset.album] || [];
  lines.forEach((item, index) => {
    const panel = item.querySelector('.daily-panel');
    const sentence = panel?.querySelector('p');
    const jyutping = spokenReadings[index];
    if (!panel || !sentence || !jyutping) return;
    const pronunciation = document.createElement('p');
    pronunciation.className = 'daily-jyutping';
    pronunciation.textContent = jyutping;
    pronunciation.lang = 'yue-Latn';
    sentence.before(pronunciation);
  });
  const firstVisitKey = 'singcanton-reading-tip-v1';
  try {
    if (!localStorage.getItem(firstVisitKey)) {
      const tip = document.createElement('p');
      tip.className = 'reading-tip';
      tip.textContent = '点粤拼听发音 · 点汉字看词义 · 点行首播放整句';
      $('full-lines').before(tip);
      localStorage.setItem(firstVisitKey, '1');
    }
  } catch { /* Private browsing may disable storage. */ }
  let selected = 0;
  function select(index, scroll = true) {
    selected = Math.max(0, Math.min(index, lines.length - 1));
    lines.forEach((item, i) => { if (item.classList.contains('is-selected') !== (i === selected)) item.classList.toggle('is-selected', i === selected); });
    if (scroll) lines[selected].scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
  }
  lines.forEach((item, i) => item.addEventListener('click', () => { selected = i; }));
  const bar = document.createElement('nav');
  bar.className = 'reading-bar';
  bar.setAttribute('aria-label', '歌词播放控制');
  const make = (text, name, action) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = text; button.dataset.control = name; button.addEventListener('click', action); bar.append(button); return button; };
  let queue = null;
  const all = make('▶ 整首', 'all', () => {
    if (!queue) startQueue();
    else if (all.textContent === '▶ 继续') {
      if (window.songPlayer.togglePause()) all.textContent = '■ 停止';
    } else stopQueue();
  });
  const slowButton = make('慢速', 'slow', () => {
    window.songPlayer.setSpeed(window.songPlaybackSpeed < 1 ? 1 : .75);
  });
  document.body.append(bar);
  slowButton.setAttribute('aria-pressed', String(window.songSlowMode));
  function stopQueue(stopPlayback = true) {
    if (!queue) return;
    queue = null;
    all.textContent = '▶ 整首';
    if (stopPlayback) window.songPlayer.stop();
  }
  function startQueue() {
    if (!song.lines.length) return;
    queue = {index: 0};
    all.textContent = '■ 停止';
    playNext();
  }
  function playNext() {
    const active = queue;
    if (!active || active.index >= lines.length) { stopQueue(false); return; }
    playLine(active.index, lines[active.index].querySelector('.full-characters'), {
      onStart: () => select(active.index, false),
      onEnd: () => {
        if (queue !== active) return;
        active.index++;
        playNext();
      },
      onError: () => stopQueue(false),
      onCancel: () => stopQueue(false),
    });
  }
  all.setAttribute('aria-label', '连续播放整首歌词的学习发音');
  document.addEventListener('keydown', event => {
    const activeMode = document.querySelector('.learning-mode-tab[aria-selected="true"]');
    if (activeMode && activeMode.dataset.mode !== 'read') return;
    if (event.altKey || event.ctrlKey || event.metaKey || /INPUT|TEXTAREA|SELECT|BUTTON|A/.test(event.target.tagName) || event.target.isContentEditable || $('word-dialog')?.open) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); select(selected + 1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); select(selected - 1); }
    if (event.code === 'Space') {
      event.preventDefault();
      if (queue || lines.some(item => item.classList.contains('is-playing'))) {
        const playing = window.songPlayer.togglePause();
        if (queue) all.textContent = playing ? '■ 停止' : '▶ 继续';
      }
      else lines[selected]?.querySelector('.full-listen')?.click();
    }
  });
  $('full-lines').addEventListener('click', event => {
    if (event.target.closest('.han,.word-han')) stopQueue();
  }, true);
  const popTimers = new WeakMap();
  $('full-lines').addEventListener('click', event => {
    const jyutping = event.target.closest('button.jp');
    if (!jyutping) return;
    clearTimeout(popTimers.get(jyutping));
    jyutping.classList.remove('jp-pop');
    void jyutping.offsetWidth;
    jyutping.classList.add('jp-pop');
    popTimers.set(jyutping, setTimeout(() => jyutping.classList.remove('jp-pop'), 300));
  });
  window.addEventListener('pagehide', () => window.songPlayer.stop());
})();
if (!window.__singcantonProgressLoading) {
  window.__singcantonProgressLoading = true;
  const progressScript = document.createElement('script');
  progressScript.src = '../../progress.js';
  document.head.append(progressScript);
}
