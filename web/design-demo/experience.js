(() => {
  'use strict';
  let frame = 0;
  const track = document.getElementById('hero-progress');
  const dot = document.getElementById('pitch-dot');
  const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]];
  function stop() { cancelAnimationFrame(frame); frame = 0; if (track) track.style.width = '0%'; }
  document.addEventListener('demo:playback', event => {
    stop();
    const { playing, clip, group } = event.detail;
    if (!playing || group !== 'hero' || !clip) return;
    const active = document.querySelector('#hero-units .is-playing');
    const index = Number(active?.dataset.unit || 0);
    const total = document.querySelectorAll('#hero-units .unit').length;
    const [from, to] = pitches[Number(active?.dataset.tone || 1) - 1];
    function tick() {
      if (clip.paused || document.hidden) return;
      const fraction = Number.isFinite(clip.duration) && clip.duration > 0 ? Math.min(1,clip.currentTime/clip.duration) : 0;
      if (track) track.style.width = `${(index+fraction)/total*100}%`;
      if (dot) { dot.setAttribute('cx',String(25+190*fraction));dot.setAttribute('cy',String(145-(from+(to-from)*fraction)*25)); }
      frame = requestAnimationFrame(tick);
    }
    tick();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
})();
