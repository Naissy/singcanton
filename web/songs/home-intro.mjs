import {createToneAnnotation} from '../learn/tone-annotation.mjs';

const samples = [{"id":"hei-fun-nei","title":"喜欢你","artist":"邓紫棋","year":2014,"cover":"covers/hei-fun-nei-gem.webp","units":[{"character":"喜","jyutping":"hei2","audio":"wan-lung/chars/8d77-hei2.mp3"},{"character":"欢","jyutping":"fun1","audio":"wan-lung/chars/6b61-fun1.mp3"},{"character":"你","jyutping":"nei5","audio":"wan-lung/chars/4f60-nei5.mp3"},{"character":"那","jyutping":"naa5","audio":"wan-lung/chars/90a3-naa5.mp3"},{"character":"双","jyutping":"soeng1","audio":"wan-lung/chars/76f8-soeng1.mp3"},{"character":"眼","jyutping":"ngaan5","audio":"wan-lung/chars/773c-ngaan5.mp3"},{"character":"动","jyutping":"dung6","audio":"wan-lung/chars/52d5-dung6.mp3"},{"character":"人","jyutping":"jan4","audio":"wan-lung/chars/4eba-jan4.mp3"}]},{"id":"hoi-fut-tin-hung","title":"海闊天空","artist":"Beyond","year":1993,"cover":"covers/hoi-fut-tin-hung.webp","units":[{"character":"今","jyutping":"gam1","audio":"wan-lung/chars/4eca-gam1.mp3"},{"character":"天","jyutping":"tin1","audio":"wan-lung/chars/5929-tin1.mp3"},{"character":"我","jyutping":"ngo5","audio":"wan-lung/chars/6211-ngo5.mp3"},{"character":"寒","jyutping":"hon4","audio":"wan-lung/chars/5bd2-hon4.mp3"},{"character":"夜","jyutping":"je6","audio":"wan-lung/chars/591c-je6.mp3"},{"character":"里","jyutping":"lei5","audio":"wan-lung/chars/7406-lei5.mp3"},{"character":"看","jyutping":"hon3","audio":"wan-lung/chars/770b-hon3.mp3"},{"character":"雪","jyutping":"syut3","audio":"wan-lung/chars/96ea-syut3.mp3"},{"character":"飘","jyutping":"piu1","audio":"wan-lung/chars/98c4-piu1.mp3"},{"character":"过","jyutping":"gwo3","audio":"wan-lung/chars/904e-gwo3.mp3"}]},{"id":"fu-si-saan-haa","title":"富士山下","artist":"陈奕迅","year":2006,"cover":"covers/fu-si-saan-haa.webp","units":[{"character":"拦","jyutping":"laan4","audio":"wan-lung/chars/95cc-laan4.mp3"},{"character":"路","jyutping":"lou6","audio":"wan-lung/chars/8def-lou6.mp3"},{"character":"雨","jyutping":"jyu5","audio":"wan-lung/chars/96e8-jyu5.mp3"},{"character":"偏","jyutping":"pin1","audio":"wan-lung/chars/504f-pin1.mp3"},{"character":"似","jyutping":"ci5","audio":"wan-lung/chars/4f3c-ci5.mp3"},{"character":"雪","jyutping":"syut3","audio":"wan-lung/chars/96ea-syut3.mp3"},{"character":"花","jyutping":"faa1","audio":"wan-lung/chars/82b1-faa1.mp3"}]},{"id":"ngo-ho-nang-si-wui-bei-jing","title":"我可能是迴避型","artist":"Kiri T","year":2025,"cover":"covers/ngo-ho-nang-si-wui-bei-jing.webp","units":[{"character":"搞","jyutping":"gaau2","audio":"wan-lung/chars/641e-gaau2.mp3"},{"character":"錯","jyutping":"co3","audio":"wan-lung/chars/932f-co3.mp3"}]}];
const host = document.getElementById('home-pronunciation');
if (host) {
  host.innerHTML = `<img class="session-ambient" alt="" aria-hidden="true"><div class="session-topline"><span>从这一句开始</span><span>逐字发音</span></div>
    <div class="session-song"><div class="record-art"><img class="session-cover" width="480" height="480" fetchpriority="high"></div><div class="session-description"><h2></h2><p class="session-meta"></p><div class="tone-preview"><span class="focus-han"></span><div><span class="focus-reading" lang="yue-Latn"></span><small class="focus-tone"></small></div><svg viewBox="0 0 240 150" aria-hidden="true"><g class="pitch-guides"><path d="M20 20H220M20 45H220M20 70H220M20 95H220M20 120H220"/></g><path class="pitch-trace"/><circle class="pitch-dot" cx="25" cy="70" r="5"/></svg></div></div></div>
    <div class="home-lyric" aria-label="点击歌词听发音"></div><div class="session-controls"><div class="session-play"><button type="button" class="home-sample-play" aria-label="逐字播放这一句" aria-pressed="false">▶</button><span>听这一句<small>点字也可以听</small></span></div><div class="record-switcher" role="group" aria-label="选择试听歌曲"></div><a class="session-enter" aria-label="进入完整歌词">↗</a></div><div class="session-progress" aria-hidden="true"><span></span></div><p class="home-sample-status" role="status" aria-live="polite"></p>`;
  const row = host.querySelector('.home-lyric'), control = host.querySelector('.home-sample-play');
  const status = host.querySelector('.home-sample-status'), progress = host.querySelector('.session-progress span');
  const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]], names = ['高平','中升','中平','低降','低升','低平'];
  let selected = 0, audio = null, cancel = null, session = 0, frame = 0;
  const switches = samples.map((song, index) => {
    const button = document.createElement('button'); button.type = 'button';
    button.setAttribute('aria-label', `试听《${song.title}》`); button.setAttribute('title', song.title);
    const img = document.createElement('img'); img.src = song.cover; img.alt = ''; img.width = 40; img.height = 40;
    button.append(img); button.addEventListener('click', () => select(index)); host.querySelector('.record-switcher').append(button); return button;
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
