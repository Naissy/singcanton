(() => {
  'use strict';
  if (window.__singcantonNavigationProgress) return;
  window.__singcantonNavigationProgress = true;

  const style = document.createElement('style');
  style.textContent = '#navigation-progress{position:fixed;z-index:9999;inset:0 0 auto;background:#193d42;color:#fff;padding:8px 16px 12px;font:600 13px system-ui,sans-serif;box-shadow:0 3px 12px #0003}#navigation-progress[hidden]{display:none}#navigation-progress::after{content:"";position:absolute;bottom:0;left:0;width:35%;height:4px;background:#eacb79;animation:nav-progress 1.1s ease-in-out infinite alternate}@keyframes nav-progress{from{transform:translateX(0)}to{transform:translateX(185%)}}@media(prefers-reduced-motion:reduce){#navigation-progress::after{animation:none;width:100%}}';
  document.head.append(style);
  const bar = document.createElement('div');
  bar.id = 'navigation-progress';
  bar.hidden = true;
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', '页面加载中');
  bar.setAttribute('aria-valuetext', '正在加载');
  bar.textContent = '正在加载页面…';
  document.body.append(bar);

  let pending = false;
  const hide = () => { pending = false; bar.hidden = true; };
  window.addEventListener('pageshow', hide);
  window.addEventListener('load', hide, {once: true});
  if (document.readyState !== 'complete') {
    const timer = setTimeout(() => { if (!pending && document.readyState !== 'complete') bar.hidden = false; }, 150);
    window.addEventListener('load', () => clearTimeout(timer), {once: true});
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.target && link.target !== '_self' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    event.preventDefault();
    pending = true;
    bar.textContent = '正在打开页面…';
    bar.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => location.assign(url.href)));
  });
})();
