(() => {
  'use strict';
  if (typeof document !== 'undefined' && document.currentScript) {
    const observability = document.createElement('script');
    observability.src = new URL('../vercel-observability.js', document.currentScript.src);
    document.head.appendChild(observability);
  }
  const MOODS = {breakup:'失恋离别',romance:'浪漫情歌',inspire:'励志自信',nostalgia:'怀旧经典',life:'人生亲友'};
  const ERAS = {pre90:'80年代及以前','90s':'90年代','00s':'2000年代','10s':'2010年至今'};
  const DIFFICULTIES = {easy:'入门',medium:'进阶',hard:'挑战'};
  const SHOW_DIFFICULTY = false;
  const ARTIST_NAMES = {'陈奕迅':'陳奕迅','陈慧娴':'陳慧嫻','邓紫棋':'鄧紫棋'};
  const ARTIST_TILE_COVERS = {
    'covers/zuk-zaap.webp':'artist-covers/zuk-zaap.webp',
    'covers/to-fei-leon.webp':'artist-covers/to-fei-leon.webp',
    'covers/lit-neoi.webp':'artist-covers/lit-neoi.webp',
    'covers/din-dang-daam.webp':'artist-covers/din-dang-daam.webp',
    'covers/saan-lam-dou.webp':'artist-covers/saan-lam-dou.webp',
    'covers/fan-sau-jiu-han.webp':'artist-covers/fan-sau-jiu-han.webp',
    'covers/gaai-dang-maan-caan.webp':'artist-covers/gaai-dang-maan-caan.webp',
    'covers/sai-jat.webp':'artist-covers/sai-jat.webp',
    'covers/zung-san-mei-lai.webp':'artist-covers/zung-san-mei-lai.webp',
    'covers/ngo-mun-dou-si-ze-joeng-zoeng-daai-dik.webp':'artist-covers/ngo-mun-dou-si-ze-joeng-zoeng-daai-dik.webp',
    'covers/haa-jat-zaam-tin-hau.webp':'artist-covers/haa-jat-zaam-tin-hau.webp'
  };
  const SORTS = ['default','year_desc','year_asc','diff_asc'];
  const VIEWS = ['grid','list'];
  const eraForYear = year => year <= 1989 ? 'pre90' : year <= 1999 ? '90s' : year <= 2009 ? '00s' : '10s';
  function readParams(search) {
    const q = new URLSearchParams(search);
    return {
      mood: MOODS[q.get('mood')] ? q.get('mood') : '',
      era: ERAS[q.get('era')] ? q.get('era') : '',
      diff: SHOW_DIFFICULTY && DIFFICULTIES[q.get('diff')] ? q.get('diff') : '',
      artist: ARTIST_NAMES[q.get('artist')] || q.get('artist') || '',
      collection: q.get('collection') === 'starter' ? 'starter' : '',
      q: q.get('q') || '',
      sort: SORTS.includes(q.get('sort')) && (SHOW_DIFFICULTY || q.get('sort') !== 'diff_asc') ? q.get('sort') : 'default',
      view: VIEWS.includes(q.get('view')) ? q.get('view') : 'grid',
      results: ['mood','era','artist','q','collection','sort','view'].some(key => q.has(key)) || (SHOW_DIFFICULTY && q.has('diff'))
    };
  }
  function filterSongs(songs, state) {
    const query = (state.q || '').trim().toLocaleLowerCase();
    const difficultyOrder = {easy:0,medium:1,hard:2};
    const result = songs.filter(song =>
      (!state.mood || song.mood === state.mood) &&
      (!state.era || eraForYear(song.year) === state.era) &&
      (!state.diff || song.difficulty === state.diff) &&
      (!state.artist || song.artist === state.artist) &&
      (!state.collection || (state.collection === 'starter' && (state.starterSlugs || []).includes(song.slug))) &&
      (!query || (song.search_key || `${song.title} ${song.artist}`).toLocaleLowerCase().includes(query))
    );
    if (state.sort === 'year_desc') result.sort((a,b) => b.year - a.year);
    if (state.sort === 'year_asc') result.sort((a,b) => a.year - b.year);
    if (state.sort === 'diff_asc') result.sort((a,b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]);
    return result;
  }
  const PAGE_SIZE = 60;
  function resultPage(items, page = 0) {
    const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const index = Math.max(0, Math.min(page, pages - 1));
    return {items:items.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE), index, pages, start:index * PAGE_SIZE};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {readParams,filterSongs,eraForYear,resultPage};
  if (typeof document === 'undefined') return;

  const summaryNode = document.getElementById('library-summary');
  const summary = summaryNode ? JSON.parse(summaryNode.textContent) : null;
  let songs = JSON.parse(document.getElementById('library-data').textContent).map(song => ({...song,artist:ARTIST_NAMES[song.artist] || song.artist}));
  songs.filter(song => !MOODS[song.mood]).forEach(song => console.warn('Missing song mood:',song.slug));
  const collections = JSON.parse(document.getElementById('collections-data').textContent);
  const starterSlugs = collections.find(item => item.id === 'starter')?.slugs || [];
  let bySlug = new Map(songs.map(song => [song.slug,song]));
  const app = document.getElementById('library-app');
  const search = document.getElementById('library-search');
  const staticLinks = document.getElementById('static-song-links');
  const intro = document.querySelector('.library-intro');
  const moodBar = document.getElementById('library-moods');
  let state = readParams(location.search);
  try {
    if (!new URLSearchParams(location.search).has('view') && localStorage.getItem('singcanton:v1:view') === 'list') state.view = 'list';
  } catch (_) {}
  state.starterSlugs = starterSlugs;
  let searchTimer;
  let pageIndex = 0;
  let catalogReady = !summary || songs.length === summary.count;
  let catalogPending, catalogError;
  function ensureCatalog() {
    if (catalogReady || catalogPending) return;
    catalogPending = fetch('songs.json').then(response => {
      if (!response.ok) throw new Error('歌曲库暂时无法加载');
      return response.json();
    }).then(data => {
      if (!Array.isArray(data) || !data.length || data.some(song => !song.slug || !song.title || !song.artist)) throw new Error('歌曲库数据无效');
      songs = data.map(song => ({...song,artist:ARTIST_NAMES[song.artist] || song.artist}));
      bySlug = new Map(songs.map(song => [song.slug,song]));
      catalogReady = true;
    }).catch(error => { catalogError = error; }).finally(() => { catalogPending = null; render(); });
  }
  let drawerOpen = false;
  const progress = window.SingCantonProgress;
  const getProgress = () => progress?.getState() || {history:[],favorites:[],learned:[]};
  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = content;
    return node;
  };
  const button = (label, className, click) => {
    const node = el('button',className,label);
    node.type = 'button';
    node.addEventListener('click',click);
    return node;
  };
  const setState = (patch, replace = false) => {
    pageIndex = 0;
    state = {...state,...patch};
    state.results = patch.results ?? (Object.hasOwn(patch,'sort') || Object.hasOwn(patch,'view') || Boolean(state.mood || state.era || state.artist || state.q || state.collection || (SHOW_DIFFICULTY && state.diff)));
    try { localStorage.setItem('singcanton:v1:view',state.view); } catch (_) {}
    const query = new URLSearchParams();
    for (const key of ['mood','era','artist','q','collection']) if (state[key]) query.set(key,state[key]);
    if (SHOW_DIFFICULTY && state.diff) query.set('diff',state.diff);
    if (state.results && state.sort !== 'default') query.set('sort',state.sort);
    if (state.results && state.view !== 'grid') query.set('view',state.view);
    if (state.results && !query.size) query.set('view','grid');
    history[replace ? 'replaceState' : 'pushState']({},'',location.pathname + (query.size ? '?' + query : ''));
    render();
    if (!replace) window.scrollTo(0,0);
  };
  const clearAll = () => {
    pageIndex = 0;
    const savedView = state.view;
    state = {...readParams(''),view:savedView};
    state.starterSlugs = starterSlugs;
    history.pushState({},'',location.pathname);
    search.value = '';
    drawerOpen = false;
    render();
    window.scrollTo(0,0);
  };
  window.addEventListener('popstate',() => { pageIndex = 0; state = {...readParams(location.search),starterSlugs}; search.value = state.q; render(); });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && drawerOpen) {
      drawerOpen = false;
      render();
      app.querySelector('.mobile-filter-button')?.focus();
    }
  });
  search.value = state.q;
  search.addEventListener('input',() => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => setState({q:search.value.trim()},true),200);
  });

  function cover(song,eager = false,fallback = song.title) {
    const wrap = el('span','library-cover');
    const image = document.createElement('img');
    const source = song.cover;
    image.alt = '';
    image.width = 240;
    image.height = 240;
    image.loading = eager ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.fetchPriority = eager ? 'high' : 'auto';
    image.src = source.startsWith('covers/') ? source.replace(/^covers\//,'card-covers/') : source;
    const hue = [...song.artist].reduce((sum,char) => (sum * 31 + char.codePointAt(0)) % 360,7);
    wrap.style.setProperty('--cover-hue',hue);
    wrap.append(el('span','cover-initial',fallback[0]),image);
    image.addEventListener('error',() => {
      if (image.getAttribute('src') !== source) image.src = source;
      else image.remove();
    });
    return wrap;
  }
  function favoriteButton(song,extraClass = '') {
    const favorite = button('','favorite-button' + (extraClass ? ' ' + extraClass : ''),() => {
      const regionName = favorite.closest('.library-section')?.getAttribute('aria-label');
      progress?.toggleFavorite(song.slug);
      render();
      const region = [...app.querySelectorAll('.library-section')].find(item => item.getAttribute('aria-label') === regionName) || app;
      const updated = [...region.querySelectorAll('.favorite-button')].find(item => item.dataset.songSlug === song.slug);
      if (updated) {
        updated.focus({preventScroll:true});
        if (updated.getAttribute('aria-pressed') === 'true') updated.classList.add('favorite-pop');
      }
    });
    favorite.dataset.songSlug = song.slug;
    const saved = getProgress().favorites.some(item => item.slug === song.slug);
    favorite.setAttribute('aria-label',`${saved ? '取消收藏' : '收藏'}《${song.title}》`);
    favorite.setAttribute('aria-pressed',String(saved));
    const heart = document.createElementNS('http://www.w3.org/2000/svg','svg');
    heart.setAttribute('viewBox','0 0 24 24');
    heart.setAttribute('aria-hidden','true');
    const shape = document.createElementNS('http://www.w3.org/2000/svg','path');
    shape.setAttribute('d','M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z');
    heart.append(shape);
    favorite.append(heart);
    return favorite;
  }
  function card(song,index = null,eager = false) {
    const box = el('article','library-card');
    const artwork = el('div','artwork');
    artwork.append(cover(song,eager));
    const play = button('▶','play-button',() => { location.href = `../song/${song.slug}/index.html`; });
    play.setAttribute('aria-label',`打开《${song.title}》歌曲页`);
    artwork.append(play,favoriteButton(song));
    const title = el('a','card-title',song.title);
    title.href = `../song/${song.slug}/index.html`;
    title.lang = 'zh-HK';
    const meta = el('div','card-meta');
    const artistLink = el('a','',song.artist);
    artistLink.href = window.SingCantonDiscovery.artistURL(song.artist);
    meta.append(artistLink,` · ${song.year}`);
    meta.lang = 'zh-HK';
    box.append(artwork,title,meta);
    return box;
  }
  function section(title,items,kind = 'shelf',extra = '') {
    const region = el('section','library-section');
    region.setAttribute('role','region'); region.setAttribute('aria-label',title);
    const heading = el('div','section-heading');
    heading.append(el('h2','',title));
    if (extra) heading.append(el('span','section-extra',extra));
    const track = el('div',kind === 'shelf' ? 'shelf-track' : kind === 'grid' ? 'home-grid' : kind === 'recent' ? 'recent-grid' : 'tile-track');
    track.tabIndex = 0;
    items.forEach(item => track.append(item));
    if (kind === 'shelf') {
      const controls = el('span','shelf-controls');
      const previous = button('‹','shelf-arrow',() => track.scrollBy({left:-360,behavior:'smooth'}));
      const next = button('›','shelf-arrow',() => track.scrollBy({left:360,behavior:'smooth'}));
      previous.setAttribute('aria-label',`${title}：向左移动`);
      next.setAttribute('aria-label',`${title}：向右移动`);
      controls.append(previous,next);
      heading.append(controls);
    }
    region.append(heading,track);
    return region;
  }
  function tile(label,count,category,click) {
    const node = button('', 'category-tile',click);
    node.dataset.category = category;
    node.append(el('strong','',label),el('span','',`${count} 首`),el('em','',String(count)));
    return node;
  }
  function recentItem(song) {
    const link = el('a','recent-item');
    link.href = `../song/${song.slug}/index.html`;
    const copy = el('span','recent-copy');
    const title = el('strong','',song.title); title.lang = 'zh-HK';
    const detail = el('small','',`继续学习 · ${song.artist}`); detail.lang = 'zh-HK';
    copy.append(title,detail);
    link.append(cover(song,true),copy);
    return link;
  }
  function home() {
    const frame = document.createDocumentFragment();
    const current = getProgress();
    const recent = current.history.map(item => bySlug.get(item.slug)).filter(Boolean).slice(0,6);
    if (recent.length) frame.append(section('继续学习',recent.map(recentItem),'recent'));
    const picks = ['hei-fun-nei','fu-si-saan-haa','ngo-ho-nang-si-wui-bei-jing','lou-paai-joek-wui-zi-bit-jiu'].map(slug => bySlug.get(slug)).filter(Boolean);
    const featured = section('找到想反复听的那一首。', picks.map(song => card(song)), 'grid');
    featured.classList.add('home-featured');
    const catalogLink = el('a','text-link','查看歌曲库 ↗'); catalogLink.href = '?view=grid';
    featured.querySelector('.section-heading').append(catalogLink); frame.append(featured);
    let savedWords = [];
    try {
      const value = JSON.parse(localStorage.getItem('singcanton:v1:vocabulary-book') || '[]');
      if (Array.isArray(value)) savedWords = value.filter(key => typeof key === 'string' && key.includes('|'));
    } catch (_) {}
    const wordSection = el('section','library-section word-book-section');
    wordSection.setAttribute('aria-label','我的单词卡');
    const wordHeading = el('div','section-heading');
    wordHeading.append(el('h2','', '我的单词卡'));
    const wordLink = el('a','word-book-link');
    wordLink.href = '../words/';
    wordLink.append(el('span','word-book-symbol','☆'),el('span','',savedWords.length ? `已收藏 ${savedWords.length} 个词汇` : '收藏歌词里的词汇，从这里开始'),el('strong','', '查看单词卡 →'));
    wordSection.append(wordHeading,wordLink);

    const favorites = current.favorites.map(item => bySlug.get(item.slug)).filter(Boolean);
    if (favorites.length) frame.append(section('我的收藏',favorites.map((song,i) => card(song,null,!recent.length && i < 4))));
    const artists = new Map();
    songs.forEach(song => { const row = artists.get(song.artist) || {count:0,latest:song}; row.count++; if (song.year > row.latest.year) row.latest = song; artists.set(song.artist,row); });
    const topArtists = summary ? summary.popular.map(artist => [artist.name,artist]) : [...artists].sort((a,b) => b[1].count - a[1].count || b[1].latest.year - a[1].latest.year).slice(0,10);
    const popularArtists = section('热门歌手',topArtists.map(([artist,info],index) => {
      const node = el('a','artist-tile');
      node.href = window.SingCantonDiscovery.artistURL(artist);
      node.dataset.artistName = artist;
      const sourceCover = artist === '吳雨霏' ? 'covers/fan-sau-jiu-han.webp' : info.latest.cover;
      const tileCover = {...info.latest,cover:ARTIST_TILE_COVERS[sourceCover] || sourceCover};
      const artwork = summary ? window.SingCantonDiscovery.artistPortrait(summary.discovery.find(profile => profile.name === artist),index < 2) : cover(tileCover,index < 4,artist);
      node.append(artwork,el('strong','',artist),el('span','',`${info.count} 首`));
      return node;
    }));
    const discovery = el('div','discovery-home');
    window.SingCantonDiscovery.home(discovery);
    const voices = el('section','library-section familiar-voices');
    voices.setAttribute('aria-label','从熟悉的声音找起');
    voices.append(el('h2','home-discovery-title','从熟悉的声音找起'),discovery);
    frame.append(voices);
    const scene = el('section','home-scene');
    scene.setAttribute('aria-label','粤语生活场景');
    const sceneImage = el('img');
    sceneImage.src = '../learn/images/scenes/clear-blocks-v1/480/cha-chaan-teng.webp';
    sceneImage.srcset = '../learn/images/scenes/clear-blocks-v1/480/cha-chaan-teng.webp 480w, ../learn/images/scenes/clear-blocks-v1/960/cha-chaan-teng.webp 960w';
    sceneImage.sizes = '(max-width:360px) calc(100vw - 32px), (max-width:760px) 120px, 220px';
    sceneImage.alt = '香港茶餐厅点餐场景';
    sceneImage.width = 960; sceneImage.height = 640; sceneImage.loading = 'lazy';
    const sceneCopy = el('div','home-scene-copy');
    sceneCopy.append(el('h2','','把歌里的粤语，用进日常。'),el('p','','从一句「唔该，一杯冻奶茶」开始。'));
    const sceneLink = el('a','text-link','去茶餐厅练一句 →');
    sceneLink.href = '../learn/#lesson/cha-chaan-teng';
    sceneCopy.append(sceneLink); scene.append(sceneImage,sceneCopy); frame.append(scene,wordSection,popularArtists);
    const all = section('全部歌曲',songs.slice(0,12).map(song => card(song)), 'grid');
    const allLink = el('a','all-songs-link','全部歌曲');
    allLink.href = '?view=grid';
    all.querySelector('h2').replaceChildren(allLink);
    frame.append(all);
    return frame;
  }
  function chip(label,pressed,click,category = '') {
    const node = button(label,'filter-chip' + (pressed ? ' selected' : ''),click);
    node.setAttribute('aria-pressed',String(pressed));
    if (category) node.dataset.category = category;
    return node;
  }
  function filterGroup(label,key,values) {
    const row = el('div','filter-group');
    row.append(el('strong','',label));
    Object.entries(values).forEach(([value,name]) => row.append(chip(name,state[key] === value,() => setState({[key]:state[key] === value ? '' : value}),key === 'mood' || key === 'era' ? value : '')));
    return row;
  }
  function results() {
    const frame = document.createDocumentFragment();
    const chosen = el('div','selected-filters');
    for (const [key,labels] of [['mood',MOODS],['era',ERAS]]) if (state[key]) chosen.append(chip(`${labels[state[key]]} ×`,true,() => setState({[key]:''}),state[key]));
    if (SHOW_DIFFICULTY && state.diff) chosen.append(chip(`${DIFFICULTIES[state.diff]} ×`,true,() => setState({diff:''})));
    if (state.artist) chosen.append(chip(`${state.artist} ×`,true,() => setState({artist:''})));
    if (state.q) chosen.append(chip(`“${state.q}” ×`,true,() => {search.value='';setState({q:''});}));
    if (state.collection) chosen.append(chip('新手合集 ×',true,() => setState({collection:''})));
    chosen.append(button('清除全部','clear-all',clearAll));
    const filters = el('div','filters-wrap' + (drawerOpen ? ' open' : ''));
    filters.id = 'library-filters';
    if (SHOW_DIFFICULTY) filters.append(filterGroup('难度','diff',DIFFICULTIES));
    filters.append(filterGroup('年代','era',ERAS),filterGroup('情绪','mood',MOODS));
    const artistCounts = new Map();
    songs.forEach(song => artistCounts.set(song.artist,(artistCounts.get(song.artist) || 0) + 1));
    const top = [...artistCounts].sort((a,b) => b[1]-a[1]).slice(0,8);
    filters.append(filterGroup('歌手','artist',Object.fromEntries(top.map(([artist]) => [artist,artist]))));
    filters.append(button('完成','drawer-close',() => { drawerOpen=false; render(); }));
    const mobileToggle = button('筛选 (' + ['mood','era','artist'].filter(key => state[key]).length + ')','mobile-filter-button',() => {
      drawerOpen = !drawerOpen;
      render();
      app.querySelector(drawerOpen ? '.drawer-close' : '.mobile-filter-button')?.focus();
    });
    mobileToggle.setAttribute('aria-expanded',String(drawerOpen));
    mobileToggle.setAttribute('aria-controls','library-filters');
    const filtered = filterSongs(songs,state);
    const page = resultPage(filtered,pageIndex);
    pageIndex = page.index;
    const hasFilters = Boolean(state.mood || state.era || state.artist || state.q || state.collection || (SHOW_DIFFICULTY && state.diff));
    frame.append(el('h2','results-title',hasFilters ? '筛选结果' : '全部歌曲'),chosen,mobileToggle,filters);
    const toolbar = el('div','results-toolbar');
    const sort = document.createElement('select'); sort.setAttribute('aria-label','排序');
    const sorts = [['default','默认排序'],['year_desc','年份：新到旧'],['year_asc','年份：旧到新']];
    if (SHOW_DIFFICULTY) sorts.push(['diff_asc','难度：易到难']);
    sorts.forEach(([value,label]) => { const option = new Option(label,value); sort.append(option); });
    sort.value = state.sort; sort.addEventListener('change',() => setState({sort:sort.value}));
    toolbar.append(sort);
    for (const [view,icon,label] of [['grid','▦','网格'],['list','☰','列表']]) {
      const toggle = button(icon,'view-button' + (state.view === view ? ' selected' : ''),() => setState({view,results:true}));
      toggle.setAttribute('aria-label',label);
      toggle.setAttribute('aria-pressed',String(state.view === view));
      toolbar.append(toggle);
    }
    frame.append(toolbar);
    if (!filtered.length) {
      const empty = el('div','empty-results');
      empty.append(el('p','', '没有符合的歌曲，试试清除筛选。'),button('清除筛选','clear-all',clearAll));
      frame.append(empty);
    } else if (state.view === 'grid') {
      const grid = el('div','results-grid'); page.items.forEach(song => grid.append(card(song))); frame.append(grid);
    } else {
      const list = el('div','results-list');
      page.items.forEach((song,i) => {
        const row = el('article','result-row');
        const link = el('a','result-link'); link.href = `../song/${song.slug}/index.html`;
        link.append(el('span','row-number',String(page.start+i+1)),cover(song));
        const names = el('span','row-names');
        const title = el('strong','',song.title); title.lang = 'zh-HK';
        const artist = el('small','',song.artist); artist.lang = 'zh-HK';
        names.append(title,artist); link.append(names,el('span','row-mood',MOODS[song.mood] || ''),el('span','row-year',String(song.year)));
        row.append(link,favoriteButton(song,'row-favorite')); list.append(row);
      });
      frame.append(list);
    }
    if (page.pages > 1) {
      const pagination = el('nav','results-pagination');
      pagination.setAttribute('aria-label','歌曲结果翻页');
      const changePage = delta => { pageIndex += delta; render(); app.scrollIntoView({block:'start'}); };
      const previous = button('上一页','filter-chip',() => changePage(-1));
      const next = button('下一页','filter-chip',() => changePage(1));
      previous.disabled = page.index === 0; next.disabled = page.index === page.pages - 1;
      const status = el('span','',`第 ${page.index+1} / ${page.pages} 页 · 共 ${filtered.length} 首`);
      status.setAttribute('role','status');
      pagination.append(previous,status,next); frame.append(pagination);
    }
    return frame;
  }
  function render() {
    moodBar.replaceChildren(chip('全部',!state.mood,() => setState({mood:''})));
    for (const [value,label] of Object.entries(MOODS)) moodBar.append(chip(label,state.mood === value,() => setState({mood:state.mood === value ? '' : value}),value));
    document.documentElement.dataset.libraryView = state.results ? 'results' : 'home';
    intro.hidden = state.results;
    document.body.classList.toggle('music-home-view', !state.results);
    moodBar.hidden = !state.results;
    const current = getProgress();
    const needsCatalog = state.results || [...current.history,...current.favorites].some(item => !bySlug.has(item.slug));
    if (needsCatalog && !catalogReady) {
      const notice = el('p','catalog-status',catalogError ? '完整歌曲库暂时无法加载，请重试。' : '正在读取完整歌曲库…');
      notice.setAttribute('role','status');
      app.replaceChildren(...(state.results ? [] : [home()]),notice);
      app.setAttribute('aria-busy',String(!catalogError));
      if (catalogError) app.append(button('重新加载','filter-chip',() => { catalogError = null; render(); }));
      else ensureCatalog();
    } else {
      app.setAttribute('aria-busy','false');
      app.replaceChildren(state.results ? results() : home());
    }
    staticLinks.hidden = true;
    if (!state.results && !summary) window.SingCantonDiscovery.fillArtistPortraits(app);
    window.applySongCardColors?.(app);
  }
  render();
})();
