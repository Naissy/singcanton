(() => {
  'use strict';
  if (window.SingCantonTypography) return;
  const key = 'singcanton-lyric-font';
  const normalize = value => value === 'song' ? 'song' : 'sans';
  function select(value, persist = true) {
    const font = normalize(value);
    document.documentElement.dataset.siteFont = font;
    if (document.body) document.body.dataset.lyricFont = font;
    document.querySelectorAll('[data-site-font-select]').forEach(control => { control.value = font; });
    document.querySelectorAll('[data-course-font-option], [data-lyric-font-option]').forEach(control => {
      control.setAttribute('aria-pressed', String((control.dataset.courseFontOption || control.dataset.lyricFontOption) === font));
    });
    if (persist) { try { localStorage.setItem(key, font); } catch (_) {} }
    return font;
  }
  window.SingCantonTypography = { select, normalize };
  let saved;
  try { saved = localStorage.getItem(key); } catch (_) {}
  select(saved, saved === 'kai');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => select(document.documentElement.dataset.siteFont, false), { once: true });
  document.addEventListener('change', event => {
    if (event.target.matches('[data-site-font-select]')) select(event.target.value);
  });
  window.addEventListener('storage', event => { if (event.key === key) select(event.newValue, false); });
})();
