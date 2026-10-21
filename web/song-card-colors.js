(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  if (!context) return;

  function colorFromCover(image) {
    context.clearRect(0, 0, 24, 24);
    context.drawImage(image, 0, 0, 24, 24);
    const pixels = context.getImageData(0, 0, 24, 24).data;
    const hues = Array.from({length: 24}, () => ({score: 0, x: 0, y: 0, saturation: 0}));
    let red = 0, green = 0, blue = 0, count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 200) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max > 245 && min > 230) continue;
      red += r; green += g; blue += b; count++;
      const saturation = max ? (max - min) / max : 0;
      if (saturation < 0.16 || max < 35) continue;
      let hue;
      if (max === r) hue = (g - b) / (max - min);
      else if (max === g) hue = 2 + (b - r) / (max - min);
      else hue = 4 + (r - g) / (max - min);
      hue = (hue * 60 + 360) % 360;
      const weight = 0.5 + saturation;
      const bucket = hues[Math.floor(hue / 15)];
      bucket.score += weight;
      bucket.x += Math.cos(hue * Math.PI / 180) * weight;
      bucket.y += Math.sin(hue * Math.PI / 180) * weight;
      bucket.saturation += saturation * weight;
    }
    if (!count) return null;
    const dominant = hues.reduce((best, bucket) => bucket.score > best.score ? bucket : best);
    if (dominant.score) {
      const hue = (Math.atan2(dominant.y, dominant.x) * 180 / Math.PI + 360) % 360;
      return {hue: Math.round(hue), saturation: Math.round(dominant.saturation / dominant.score * 100)};
    }
    return {neutral: [red / count, green / count, blue / count]};
  }

  function applyColor(image) {
    const card = image.closest('.song-card, .library-card') || image.closest('.library-cover');
    if (!card || !image.naturalWidth) return;
    try {
      const color = colorFromCover(image);
      if (!color) return;
      if (color.neutral) {
        const shade = factor => `rgb(${color.neutral.map(channel => Math.min(Math.round(channel * factor), 100)).join(' ')})`;
        card.style.setProperty('--card-start', shade(0.38));
        card.style.setProperty('--card-end', shade(0.62));
      } else {
        const saturation = Math.min(68, Math.max(38, color.saturation));
        card.style.setProperty('--card-start', `hsl(${color.hue} ${saturation}% 18%)`);
        card.style.setProperty('--card-end', `hsl(${(color.hue + 20) % 360} ${Math.max(32, saturation - 8)}% 30%)`);
      }
    } catch (_) {
      // Keep the CSS fallback when an image cannot be read by canvas.
    }
  }

  function applySongCardColors(root = document) {
    root.querySelectorAll('.song-card .cover img, .library-cover img').forEach(image => {
      if (image.complete) applyColor(image);
      else image.addEventListener('load', () => applyColor(image), {once: true});
    });
  }
  window.applySongCardColors = applySongCardColors;
  applySongCardColors();
})();
