(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  if (!context) return;

  function colorFromCover(image) {
    context.clearRect(0, 0, 24, 24);
    context.drawImage(image, 0, 0, 24, 24);
    const pixels = context.getImageData(0, 0, 24, 24).data;
    let red = 0, green = 0, blue = 0, weight = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 200) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const brightness = (r + g + b) / 3;
      if (brightness > 235) continue;
      const emphasis = 1 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      red += r * emphasis; green += g * emphasis; blue += b * emphasis; weight += emphasis;
    }
    if (!weight) return null;
    return [red / weight, green / weight, blue / weight];
  }

  function applyColor(image) {
    const card = image.closest('.song-card');
    if (!card || !image.naturalWidth) return;
    try {
      const color = colorFromCover(image);
      if (!color) return;
      const shade = (factor, limit) => `rgb(${color.map(channel => Math.min(Math.round(channel * factor), limit)).join(' ')})`;
      card.style.setProperty('--card-start', shade(0.38, 76));
      card.style.setProperty('--card-end', shade(0.62, 105));
    } catch (_) {
      // Keep the CSS fallback when an image cannot be read by canvas.
    }
  }

  document.querySelectorAll('.song-card .cover img').forEach(image => {
    if (image.complete) applyColor(image);
    else image.addEventListener('load', () => applyColor(image), {once: true});
  });
})();
