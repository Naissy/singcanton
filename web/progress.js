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
      try { storage.setItem(prefix + key,JSON.stringify(value)); } catch { /* Browsing still works without storage. */ }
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
      write('favorites',current.some(item => item.slug === slug) ? current.filter(item => item.slug !== slug) : [{slug,ts:Date.now()},...current]);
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
      const controls = document.createElement('div');
      controls.id = 'song-progress-controls';
      controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:12px 0';
      for (const [label,key,toggle] of [['收藏','favorites','toggleFavorite'],['已学会','learned','toggleLearned']]) {
        const action = document.createElement('button');
        action.type = 'button';
        action.style.cssText = 'min-height:44px;padding:8px 14px;border:1px solid currentColor;border-radius:22px;background:transparent;color:inherit;cursor:pointer';
        const update = () => {
          const active = api.getState()[key].some(item => (typeof item === 'string' ? item : item.slug) === slug);
          action.textContent = `${active ? '✓ ' : key === 'favorites' ? '♡ ' : ''}${label}`;
          action.setAttribute('aria-pressed',String(active));
        };
        action.setAttribute('aria-label',`${label}《${title.textContent}》`);
        action.addEventListener('click',() => { api[toggle](slug); update(); });
        update();
        controls.append(action);
      }
      title.after(controls);
    }
  }
})();
