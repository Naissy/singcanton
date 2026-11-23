(function () {
  'use strict';
  const base = new URL('.', document.currentScript.src);
  if (!document.querySelector('[data-support-script]')) {
    const support = document.createElement('script');
    support.src = new URL('support.js', base).href;
    support.dataset.supportScript = '';
    document.head.append(support);
  }
  if (!document.querySelector('[data-site-typography-style]')) {
    const style = document.createElement('link'); style.rel = 'stylesheet';
    style.href = new URL('site-typography.css', base).href; style.dataset.siteTypographyStyle = '';
    document.head.append(style);
  }
  if (!window.SingCantonTypography && !document.querySelector('[data-site-typography-script]')) {
    const script = document.createElement('script'); script.src = new URL('site-typography.js', base).href;
    script.dataset.siteTypographyScript = ''; document.head.append(script);
  }

  const musicPage = ['songs/', 'song/', 'learn/'].some(path => location.pathname.startsWith(new URL(path, base).pathname));
  function setMusicTheme(theme, persist = true) {
    const selected = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.siteTheme = selected;
    if (persist) try { localStorage.setItem('singcanton:music-theme', selected); } catch (_) {}
    const button = document.querySelector('[data-music-theme]');
    if (button) {
      button.textContent = selected === 'dark' ? '☀' : '☾';
      button.setAttribute('aria-label', selected === 'dark' ? '切换到浅色模式' : '切换到深色模式');
      button.setAttribute('title', button.getAttribute('aria-label'));
      button.setAttribute('aria-pressed', String(selected === 'dark'));
    }
  }
  if (musicPage) {
    let saved = 'dark';
    try { saved = localStorage.getItem('singcanton:music-theme') || saved; } catch (_) {}
    setMusicTheme(saved, false);
    const sheet = document.createElement('link'); sheet.rel = 'stylesheet';
    sheet.href = new URL('music-theme.css', base).href; document.head.append(sheet);
    window.addEventListener('storage', event => { if (event.key === 'singcanton:music-theme') setMusicTheme(event.newValue, false); });
  }

  function mount() {
    if (document.querySelector('[data-site-header]')) return;
    const previous = document.querySelector('header.library-top, header.top');
    if (!previous) return;
    const librarySearch = previous.querySelector('#library-search');
    const songPage = location.pathname.startsWith(new URL('song/', base).pathname);
    const back = songPage ? previous.querySelector('a.back') || document.createElement('a') : null;
    const header = document.createElement('header');
    header.className = 'site-header';
    header.dataset.siteHeader = '';
    header.innerHTML = `<div class="site-header-inner">
      <a class="site-header-brand" aria-label="粤唱粤识，返回首页"><img width="165" height="49" alt="粤唱粤识 SingCanton"></a>
      <nav class="site-header-links" aria-label="网站导航"><a data-header-artists>歌手档案</a><a data-header-learn>粤语课堂</a></nav>
      <form class="site-header-search-form" role="search" method="get"><input class="site-header-search" type="search" name="q" placeholder="搜索歌名、歌手…" aria-label="搜索歌名、歌手"></form>
      <select class="site-font-select" data-site-font-select aria-label="全站字体"><option value="sans">正常字体</option><option value="song">宋体</option></select>
    </div>`;
    header.querySelector('.site-header-brand').href = base.href;
    header.querySelector('img').src = new URL('logo.png', base).href;
    const artists = header.querySelector('[data-header-artists]');
    artists.href = new URL('artists/', base).href;
    if (location.pathname.startsWith(new URL('artists/', base).pathname)) artists.setAttribute('aria-current', 'page');
    const learn = header.querySelector('[data-header-learn]');
    learn.href = new URL('learn/', base).href;
    if (location.pathname.startsWith(new URL('learn/', base).pathname)) learn.setAttribute('aria-current', 'page');
    const form = header.querySelector('form');
    form.action = new URL('songs/', base).href;
    if (librarySearch) {
      librarySearch.classList.add('site-header-search');
      librarySearch.name = 'q';
      form.replaceChildren(librarySearch);
      // Keep the library's existing input node and live-filter listeners.
      form.addEventListener('submit', event => event.preventDefault());
    }
    if (back) {
      back.classList.add('back');
      back.href = new URL('songs/', base).href;
      back.textContent = '← 返回歌曲库';
      const breadcrumb = document.createElement('div');
      breadcrumb.className = 'site-song-breadcrumb';
      breadcrumb.append(back);
      previous.after(breadcrumb);
    }
    previous.replaceWith(header);
    if (musicPage) {
      const theme = document.createElement('button'); theme.type = 'button';
      theme.className = 'music-theme-toggle'; theme.dataset.musicTheme = '';
      theme.addEventListener('click', () => setMusicTheme(document.documentElement.dataset.siteTheme === 'dark' ? 'light' : 'dark'));
      header.querySelector('.site-header-inner').append(theme);
      setMusicTheme(document.documentElement.dataset.siteTheme, false);
    }
    window.SingCantonTypography?.select(document.documentElement.dataset.siteFont, false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
