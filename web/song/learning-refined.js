(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const hero = document.querySelector('.learning-page .hero');
  const toolbar = $('learning-settings');
  const lines = [...document.querySelectorAll('#full-lines .full-item')];
  if (!hero || !toolbar || !lines.length) return;
  document.documentElement.lang = 'zh-HK';
  const eyebrow = hero.querySelector('.eyebrow');
  if (eyebrow) eyebrow.textContent = '唱的 · 读的 · 日常说的';
  const settings = document.createElement('details');
  settings.className = 'settings-panel';
  const summary = document.createElement('summary');
  summary.textContent = '⚙ 设置';
  summary.setAttribute('aria-label', '打开发音与显示设置');
  settings.append(summary);
  toolbar.before(settings);
  settings.append(toolbar);
  const unavailable = $('source-microsoft');
  if (unavailable?.disabled) unavailable.hidden = true;
  const tabs = toolbar.querySelector('.source-tabs');
  if (tabs) {
    const label = tabs.previousElementSibling;
    if (label?.tagName === 'STRONG') label.remove();
    if (unavailable && !unavailable.hidden && !unavailable.disabled) {
      const voiceSwitch = document.createElement('div');
      voiceSwitch.className = 'voice-switch';
      voiceSwitch.setAttribute('aria-label', '选择发音版本');
      voiceSwitch.append(tabs);
      hero.insertBefore(voiceSwitch, settings);
    } else tabs.hidden = true;
  }
  const toggle = $('toggle-jp');
  const raw = $('song-data')?.textContent;
  let song = null;
  try { song = JSON.parse(raw); } catch { /* The ordinary sentence buttons remain available. */ }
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
  const observer = new MutationObserver(() => {
    const current = lines.findIndex(item => item.querySelector('.is-reading'));
    if (current < 0) {
      if (!queue) lines.forEach(item => { if (item.classList.contains('is-playing')) item.classList.remove('is-playing'); });
      return;
    }
    lines.forEach((item, i) => { if (item.classList.contains('is-playing') !== (i === current)) item.classList.toggle('is-playing', i === current); });
    if (current !== selected) select(current);
  });
  observer.observe($('full-lines'), {subtree:true, attributes:true, attributeFilter:['class']});
  const bar = document.createElement('nav');
  bar.className = 'reading-bar';
  bar.setAttribute('aria-label', '歌词播放控制');
  const make = (text, name, action) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = text; button.dataset.control = name; button.addEventListener('click', action); bar.append(button); return button; };
  let queue = null;
  let slow = false;
  const all = make('▶ 整首', 'all', () => queue ? stopQueue() : startQueue());
  const slowButton = make('慢速', 'slow', () => {
    slow = !slow;
    window.songSlowMode = slow;
    slowButton.setAttribute('aria-pressed', String(slow));
    if (queue?.audio) queue.audio.playbackRate = rate();
  });
  const jpButton = make('粤拼 开', 'jyutping', () => toggle?.click());
  const settingsButton = make('⚙ 设置', 'settings', () => {
    settings.open = !settings.open;
    settingsButton.setAttribute('aria-expanded', String(settings.open));
  });
  document.body.append(bar);
  slowButton.setAttribute('aria-pressed', 'false');
  settingsButton.setAttribute('aria-expanded', 'false');
  jpButton.setAttribute('aria-pressed', 'true');
  toggle?.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-pressed') === 'true';
    jpButton.textContent = on ? '粤拼 开' : '粤拼 关';
    jpButton.setAttribute('aria-pressed', String(on));
  });
  function rate() {
    const microsoft = $('source-microsoft')?.getAttribute('aria-selected') === 'true';
    return microsoft ? (slow ? .4 : .55) : (slow ? .75 : 1.08);
  }
  function stopQueue() {
    if (!queue) return;
    queue.audio?.pause();
    clearInterval(queue.highlightTimer);
    queue.audio = null;
    queue = null;
    all.textContent = '▶ 整首';
    lines.forEach(item => {
      item.classList.remove('is-playing');
      item.querySelectorAll('.is-reading').forEach(node => node.classList.remove('is-reading'));
    });
  }
  function startQueue() {
    if (!song?.lines?.length) return;
    window.songPlayer?.stop?.();
    stopQueue();
    queue = {line:0, unit:0, audio:null};
    all.textContent = 'Ⅱ 暂停';
    playNext();
  }
  function playNext() {
    if (!queue) return;
    if (queue.line >= song.lines.length) { stopQueue(); return; }
    const item = lines[queue.line];
    const line = song.lines[queue.line];
    if (!item || !line) { stopQueue(); return; }
    const microsoft = $('source-microsoft')?.getAttribute('aria-selected') === 'true';
    let url;
    let unitIndex = queue.unit;
    if (microsoft || !line.units?.some(unit => unit.jyutping)) {
      const voiceRoot = song.ttsVoice === 'WanLung' ? '../../tts-samples/edge/wan-lung/' : '../../tts-samples/edge/';
      url = voiceRoot + (song.id || document.body.dataset.album) + '/lines/' + String(queue.line + 1).padStart(2, '0') + '.mp3';
    } else {
      while (queue.unit < line.units.length && !line.units[queue.unit].jyutping) queue.unit++;
      if (queue.unit >= line.units.length) { queue.line++; queue.unit = 0; playNext(); return; }
      unitIndex = queue.unit;
      url = '../../jyutping-audio/public/audio/' + line.units[queue.unit].jyutping + '.mp3';
    }
    lines.forEach(other => { if (other.classList.contains('is-playing') !== (other === item)) other.classList.toggle('is-playing', other === item); });
    item.querySelectorAll('.is-reading').forEach(node => node.classList.remove('is-reading'));
    item.querySelectorAll('[data-reading-index="' + unitIndex + '"]').forEach(node => node.classList.add('is-reading'));
    select(queue.line);
    clearInterval(queue.highlightTimer);
    const audio = new Audio(url);
    queue.audio = audio;
    audio.playbackRate = rate();
    if (microsoft && line.units?.length) {
      queue.highlightTimer = setInterval(() => {
        if (!queue || queue.audio !== audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const index = Math.min(line.units.length - 1, Math.floor(audio.currentTime / audio.duration * line.units.length));
        item.querySelectorAll('.is-reading').forEach(node => node.classList.remove('is-reading'));
        item.querySelectorAll('[data-reading-index="' + index + '"]').forEach(node => node.classList.add('is-reading'));
      }, 120);
    }
    audio.onended = () => {
      if (!queue || queue.audio !== audio) return;
      if (microsoft || !line.units?.some(unit => unit.jyutping)) { queue.line++; queue.unit = 0; }
      else queue.unit++;
      playNext();
    };
    audio.onerror = () => { if (queue?.audio === audio) stopQueue(); };
    audio.play().catch(stopQueue);
  }
  all.setAttribute('aria-label', '连续播放整首歌词的学习发音');
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.target.isContentEditable || $('word-dialog')?.open) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); select(selected + 1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); select(selected - 1); }
    if (event.code === 'Space') {
      event.preventDefault();
      if (queue) {
        if (queue.audio?.paused) { queue.audio.play(); all.textContent = 'Ⅱ 暂停'; }
        else { queue.audio?.pause(); all.textContent = '▶ 继续'; }
      } else if (lines.some(item => item.classList.contains('is-playing'))) window.songPlayer?.togglePause?.();
      else lines[selected]?.querySelector('.full-listen')?.click();
    }
  });
  $('full-lines').addEventListener('click', event => {
    if (event.target.closest('.full-listen,.jp,.han,.word-han')) stopQueue();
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
  $('source-local')?.addEventListener('click', stopQueue);
  $('source-microsoft')?.addEventListener('click', stopQueue);
  window.addEventListener('pagehide', stopQueue);
})();
