import {createToneAnnotation} from '../learn/tone-annotation.mjs';

import {samples, renderHomePreview} from './home-preview.mjs';
const host = document.getElementById('home-pronunciation');
if (host) {
  if (!host.hasChildNodes()) host.innerHTML = renderHomePreview();
  const row = host.querySelector('.home-lyric'), control = host.querySelector('.home-sample-play');
  const status = host.querySelector('.home-sample-status'), progress = host.querySelector('.session-progress span');
  const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]], names = ['高平','中升','中平','低降','低升','低平'];
  let selected = 0, audio = null, cancel = null, session = 0, frame = 0;
  const switches = samples.map((song, index) => {
    const button = host.querySelector('.record-switcher').children[index] || document.createElement('button'); button.type = 'button';
    button.setAttribute('aria-label', `试听《${song.title}》`); button.setAttribute('title', song.title);
    const img = document.createElement('img'); img.src = song.cover; img.alt = ''; img.width = 40; img.height = 40;
    if (!button.firstElementChild) button.append(img); button.addEventListener('click', () => select(index)); if (button.parentNode !== host.querySelector('.record-switcher')) host.querySelector('.record-switcher').append(button); return button;
  });
  function focus(unit) {
    const digit = Number(unit.jyutping.slice(-1)), [from, to] = pitches[digit - 1];
    host.querySelector('.focus-han').textContent = unit.character;
    host.querySelector('.focus-reading').textContent = unit.jyutping;
    host.querySelector('.focus-tone').textContent = `第 ${digit} 声 · ${names[digit - 1]}`;
    host.querySelector('.pitch-trace').setAttribute('d', `M25 ${145-from*25}L215 ${145-to*25}`);
    host.querySelector('.pitch-dot').setAttribute('cx','25'); host.querySelector('.pitch-dot').setAttribute('cy',String(145-from*25));
  }
  function stop() {
    session++; cancelAnimationFrame(frame); progress.style.width = '0%';
    if (audio) { audio.pause(); audio.currentTime = 0; audio = null; }
    if (cancel) { cancel(); cancel = null; }
    row.querySelectorAll('.is-playing').forEach(unit => unit.classList.remove('is-playing'));
    control.setAttribute('aria-pressed','false'); control.textContent = '▶'; control.setAttribute('aria-label','逐字播放这一句');
  }
  function select(index) {
    stop(); selected = index; const song = samples[index];
    host.querySelector('.session-description h2').textContent = song.title;
    host.querySelector('.session-meta').textContent = `${song.artist} · ${song.year}`;
    host.querySelector('.session-cover').src = song.cover; host.querySelector('.session-cover').alt = `${song.artist}《${song.title}》专辑封面`;
    host.querySelector('.session-ambient').src = song.cover; host.querySelector('.session-enter').href = `../song/${song.id}/index.html`;
    switches.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
    row.replaceChildren(); row.style.setProperty('--unit-count',song.units.length);
    song.units.forEach((unit,i) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'home-syllable'; button.dataset.unit = i;
      button.setAttribute('aria-label',`${unit.character}，${unit.jyutping}，听发音`);
      const ruby = document.createElement('ruby'), han = document.createElement('span'); han.className = 'home-han'; han.textContent = unit.character;
      ruby.append(han,createToneAnnotation(document,unit.jyutping)); button.append(ruby); row.append(button);
    });
    status.textContent = ''; focus(song.units[0]);
  }
  async function play(index = null) {
    if (index === null && control.getAttribute('aria-pressed') === 'true') { stop(); return; }
    stop(); const token = session, units = samples[selected].units; status.textContent = '';
    if (index === null) { control.setAttribute('aria-pressed','true'); control.textContent = '■'; control.setAttribute('aria-label','停止播放这一句'); }
    try {
      for (const [i,unit] of units.entries()) {
        if (index !== null && i !== index) continue;
        if (token !== session) return;
        focus(unit);
        const cell = row.children[i], clip = new Audio(new URL(`../tts-samples/edge/${unit.audio}`,import.meta.url).href); audio = clip;
        await new Promise((resolve,reject) => {
          cancel = resolve;
          clip.addEventListener('playing', () => {
            if (token !== session) return; cell.classList.add('is-playing');
            const [from,to] = pitches[Number(unit.jyutping.slice(-1))-1];
            function tick() {
              if (token !== session || clip.paused) return;
              const fraction = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.currentTime / clip.duration : 0;
              progress.style.width = `${(i+fraction)/units.length*100}%`;
              host.querySelector('.pitch-dot').setAttribute('cx',String(25+190*fraction));
              host.querySelector('.pitch-dot').setAttribute('cy',String(145-(from+(to-from)*fraction)*25));
              frame = requestAnimationFrame(tick);
            }
            tick();
          },{once:true});
          clip.addEventListener('ended',resolve,{once:true}); clip.addEventListener('error',reject,{once:true}); clip.play().catch(reject);
        });
        cell.classList.remove('is-playing'); cancelAnimationFrame(frame);
        if (token === session) { audio = null; cancel = null; }
      }
    } catch (_) { if (token === session) status.textContent = '发音暂时无法播放，请重试或进入完整歌词。'; }
    finally { if (token === session) stop(); }
  }
  control.addEventListener('click',() => play());
  row.addEventListener('click',event => { const button = event.target.closest('[data-unit]'); if(button) play(Number(button.dataset.unit)); });
  document.addEventListener('visibilitychange',() => { if(document.hidden) stop(); }); window.addEventListener('pagehide',stop);
  const intro = host.closest('.library-intro'); new MutationObserver(() => { if(intro.hidden) stop(); }).observe(intro,{attributes:true,attributeFilter:['hidden']});
  select(0); host.hidden = false;
}
