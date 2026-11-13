const fontKey = 'singcanton-lyric-font';

export function initCourseFontControls(document, storage) {
  const buttons = [...document.querySelectorAll('[data-course-font-option]')];
  function select(font) {
    const selected = font === 'kai' ? 'kai' : 'song';
    document.body.dataset.lyricFont = selected;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.courseFontOption === selected));
    }
  }
  let saved;
  try { saved = storage?.getItem(fontKey); } catch { /* The control also works without storage. */ }
  select(saved);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      select(button.dataset.courseFontOption);
      try { storage?.setItem(fontKey, document.body.dataset.lyricFont); } catch { /* Keep the current page selection. */ }
    });
  }
  document.defaultView?.addEventListener('storage', event => {
    if (event.key === fontKey) select(event.newValue);
  });
}
