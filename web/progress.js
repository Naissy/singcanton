(() => {
  'use strict';
  const prefix = 'singcanton:v1:';
  const slugFromPath = path => path.match(/\/song\/([^/]+)\/(?:index\.html)?$/)?.[1] || null;
  function createProgress(storage) {
    function read(key) {
      try {
        const value = JSON.parse(storage.getItem(prefix + key) || '[]');
        return Array.isArray(value) ? value : [];
      } catch { return []; }
    }
    function write(key,value) {
      try { storage.setItem(prefix + key,JSON.stringify(value)); return true; } catch { /* Browsing still works without storage. */ }
    }
    function getState() {
      return {history:read('history'),favorites:read('favorites'),learned:read('learned')};
    }
    function addHistory(slug) {
      if (!slug) return;
      const current = read('history').filter(item => item && item.slug !== slug && typeof item.slug === 'string');
      write('history',[{slug,ts:Date.now()},...current].slice(0,30));
    }
    function toggleFavorite(slug) {
      const current = read('favorites').filter(item => item && typeof item.slug === 'string');
      const adding = !current.some(item => item.slug === slug);
      const ok = write('favorites',!adding ? current.filter(item => item.slug !== slug) : [{slug,ts:Date.now()},...current]);
      if (ok && adding && typeof window !== 'undefined') window.scMetric?.('favorite');
    }
    function toggleLearned(slug) {
      const current = read('learned').filter(item => typeof item === 'string');
      write('learned',current.includes(slug) ? current.filter(item => item !== slug) : [...current,slug]);
    }
    return {addHistory,toggleFavorite,toggleLearned,getState};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {createProgress,slugFromPath};
  if (typeof window !== 'undefined') {
    let storage;
    try { storage = window.localStorage; } catch { storage = null; }
    window.SingCantonProgress = createProgress(storage);
    const slug = slugFromPath(window.location.pathname);
    const title = document.querySelector('.learning-page .hero h1');
    if (slug && title && !document.getElementById('song-progress-controls')) {
      const api = window.SingCantonProgress;
      api.addHistory(slug);
      const heading = document.createElement('div');
      heading.className = 'song-title-row';
      title.before(heading);
      heading.append(title);
      const action = document.createElement('button');
      action.id = 'song-progress-controls';
      action.className = 'song-favorite';
      action.type = 'button';
      action.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
      const update = () => {
        const active = api.getState().favorites.some(item => item.slug === slug);
        action.setAttribute('aria-pressed',String(active));
        action.setAttribute('aria-label',`${active ? '取消收藏' : '收藏'}《${title.textContent}》`);
        action.title = active ? '取消收藏' : '收藏';
      };
      action.addEventListener('click',() => { api.toggleFavorite(slug); update(); });
      update();
      heading.append(action);
    }
  }
})();
