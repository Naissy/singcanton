(() => {
  'use strict';
  const stage = document.getElementById('sound-stage');
  const canvas = document.getElementById('sound-field');
  const context = canvas?.getContext('2d');
  if (!stage || !context) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 1, height = 1, visible = false, frame = 0, last = 0, draws = 0;
  let pointer = { x: 0, y: 0 }, eased = { x: 0, y: 0 };
  let tone = 2, clip = null, playing = false, isLight = false;
  let ink = '177,225,203';
  const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]];
  function palette() {
    isLight = document.documentElement.dataset.theme === 'light';
    ink = isLight ? '23,103,78' : '177,225,203';
  }
  function resize() {
    const box = stage.getBoundingClientRect();
    width = box.width || 1; height = box.height || 1;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint(performance.now());
  }
  function point(u, v, time) {
    const bend = Math.sin(u * 2 + time) * .055;
    const r = 1 + .24 * v * Math.cos(u / 2);
    const x = r * Math.cos(u), y = r * Math.sin(u), z = .38 * v * Math.sin(u / 2) + bend;
    const yaw = -.24 + eased.x * .16;
    const tilt = 1.0 + eased.y * .12 + Math.sin(time * .22) * .045;
    const xx = x * Math.cos(yaw) + z * Math.sin(yaw);
    const zz = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const yy = y * Math.cos(tilt) - zz * Math.sin(tilt);
    const depth = y * Math.sin(tilt) + zz * Math.cos(tilt);
    const perspective = 3 / (3 + depth * .5);
    return { x: width * .5 + xx * width * .405 * perspective, y: height * .55 + yy * height * .48 * perspective, depth };
  }
  function paint(now) {
    context.clearRect(0, 0, width, height);
    const time = reduced.matches ? .4 : now * .00018;
    eased.x += (pointer.x - eased.x) * .045; eased.y += (pointer.y - eased.y) * .045;
    const rings = width < 450 ? 28 : 44, steps = 100;
    for (let line = 0; line < rings; line++) {
      const v = line / (rings - 1) * 2 - 1;
      context.beginPath();
      for (let step = 0; step <= steps; step++) {
        const p = point(step / steps * Math.PI * 2, v, time);
        if (!step) context.moveTo(p.x, p.y); else context.lineTo(p.x, p.y);
      }
      const edge = line === 0 || line === rings - 1;
      const alpha = (edge ? .67 : .1 + (line % 7 === 0 ? .16 : .035)) * (isLight ? .75 : 1);
      context.strokeStyle = `rgba(${ink},${alpha})`;
      context.lineWidth = edge ? 1.05 : .65;
      context.stroke();
    }
    // Small highlights follow the surface; they are decorative, not a measured waveform.
    const count = width < 450 ? 24 : 48;
    for (let i = 0; i < count; i++) {
      const u = (i * 2.39996 + time * .08) % (Math.PI * 2);
      const p = point(u, Math.sin(i * 7.13) * .98, time);
      const alpha = .3 + (Math.sin(i + time) + 1) * .18;
      context.fillStyle = `rgba(${ink},${alpha})`;
      context.beginPath(); context.arc(p.x, p.y, i % 9 === 0 ? 1.7 : .8, 0, Math.PI * 2); context.fill();
    }
    if (playing && clip && Number.isFinite(clip.duration) && clip.duration > 0) {
      const progress = Math.min(1, clip.currentTime / clip.duration);
      const [from, to] = pitches[tone - 1];
      const dot = document.getElementById('pitch-dot');
      dot.setAttribute('cx', String(25 + 190 * progress));
      dot.setAttribute('cy', String(145 - (from + (to - from) * progress) * 25));
      const p = point(-Math.PI / 2 + progress * Math.PI * 2, .9, time);
      if (!reduced.matches) {
        const light = context.createRadialGradient(p.x,p.y,0,p.x,p.y,16);
        light.addColorStop(0,`rgba(${ink},.8)`); light.addColorStop(1,`rgba(${ink},0)`);
        context.fillStyle=light;context.beginPath();context.arc(p.x,p.y,16,0,Math.PI*2);context.fill();
      }
    }
    canvas.dataset.frames = String(++draws);
  }
  function loop(now) {
    frame = 0;
    if (!visible || document.hidden || (reduced.matches && !playing)) return;
    if (now - last >= 33) { last = now; paint(now); }
    frame = requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(frame); frame = 0;
    canvas.dataset.state = !visible || document.hidden ? 'paused' : reduced.matches && !playing ? 'static' : 'running';
    if (visible && !document.hidden) {
      paint(performance.now());
      if (!reduced.matches || playing) frame = requestAnimationFrame(loop);
    }
  }
  stage.addEventListener('pointermove', event => {
    if (reduced.matches) return;
    const box = stage.getBoundingClientRect();
    pointer = { x: (event.clientX - box.left) / box.width * 2 - 1, y: (event.clientY - box.top) / box.height * 2 - 1 };
  });
  stage.addEventListener('pointerleave', () => { pointer = { x:0, y:0 }; });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }, { threshold: .08 }).observe(stage);
  document.addEventListener('demo:tone', event => { tone = event.detail.tone; if (reduced.matches) paint(performance.now()); });
  document.addEventListener('demo:playback', event => { playing = event.detail.playing && event.detail.group === 'hero'; clip = playing ? event.detail.clip : null; sync(); });
  document.addEventListener('demo:theme', () => { palette(); paint(performance.now()); });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  palette(); resize();
})();
