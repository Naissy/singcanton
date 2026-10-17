(() => {
  'use strict';
  const form = document.getElementById('jyutping-form');
  if (!form) return;
  const input = document.getElementById('jyutping-input');
  const result = document.getElementById('jyutping-result');
  const characters = document.getElementById('jyutping-characters');
  const text = document.getElementById('jyutping-text');
  const status = document.getElementById('jyutping-status');
  let loading;

  function loadConverter() {
    if (window.ToJyutping) return Promise.resolve();
    if (!loading) loading = new Promise((resolve, reject) => {
      // The CDN entry is CommonJS and writes its API to `exports`.
      const converter = {};
      window.exports = converter;
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/to-jyutping@3.1.1';
      script.async = true;
      script.onload = () => {
        if (typeof converter.getJyutpingList !== 'function') return reject(new Error('Converter unavailable'));
        window.ToJyutping = converter;
        resolve();
      };
      script.onerror = () => reject(new Error('Converter download failed'));
      document.head.append(script);
    }).catch(error => { loading = null; throw error; });
    return loading;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    status.textContent = '正在准备粤拼…';
    try {
      await loadConverter();
      const pairs = window.ToJyutping.getJyutpingList(value);
      const fragment = document.createDocumentFragment();
      for (const [character, reading] of pairs) {
        if (!reading) { fragment.append(character); continue; }
        const ruby = document.createElement('ruby');
        const rt = document.createElement('rt');
        rt.textContent = reading;
        ruby.append(character, rt);
        fragment.append(ruby);
      }
      characters.replaceChildren(fragment);
      text.textContent = window.ToJyutping.getJyutping(value);
      result.hidden = false;
      status.textContent = '粤拼已生成；多音字请人工核对。';
    } catch {
      status.textContent = '粤拼资料暂时无法加载，请稍后重试。';
    }
  });
})();
