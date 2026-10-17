(() => {
  'use strict';
  const MOODS = {breakup:'失恋离别',romance:'浪漫情歌',inspire:'励志自信',nostalgia:'怀旧经典',life:'人生亲友'};
  const ERAS = {pre90:'80年代及以前','90s':'90年代','00s':'2000年代','10s':'2010年至今'};
  const DIFFICULTIES = {easy:'入门',medium:'进阶',hard:'挑战'};
  const SORTS = ['default','year_desc','year_asc','diff_asc'];
  const VIEWS = ['grid','list'];
  const eraForYear = year => year <= 1989 ? 'pre90' : year <= 1999 ? '90s' : year <= 2009 ? '00s' : '10s';
  function readParams(search) {
    const q = new URLSearchParams(search);
    return {
      mood: MOODS[q.get('mood')] ? q.get('mood') : '',
      era: ERAS[q.get('era')] ? q.get('era') : '',
      diff: DIFFICULTIES[q.get('diff')] ? q.get('diff') : '',
      artist: q.get('artist') || '',
      q: q.get('q') || '',
      sort: SORTS.includes(q.get('sort')) ? q.get('sort') : 'default',
      view: VIEWS.includes(q.get('view')) ? q.get('view') : 'grid',
      results: ['mood','era','diff','artist','q','sort','view'].some(key => q.has(key))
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
      (!query || (song.search_key || `${song.title} ${song.artist}`).toLocaleLowerCase().includes(query))
    );
    if (state.sort === 'year_desc') result.sort((a,b) => b.year - a.year);
    if (state.sort === 'year_asc') result.sort((a,b) => a.year - b.year);
    if (state.sort === 'diff_asc') result.sort((a,b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]);
    return result;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {readParams,filterSongs,eraForYear};
  if (typeof document === 'undefined') return;

  const songs = JSON.parse(document.getElementById('library-data').textContent);
  const collections = JSON.parse(document.getElementById('collections-data').textContent);
  const bySlug = new Map(songs.map(song => [song.slug,song]));
  const app = document.getElementById('library-app');
  const search = document.getElementById('library-search');
  const staticLinks = document.getElementById('static-song-links');
  let state = readParams(location.search);
  let searchTimer;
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
    state = {...state,...patch,results:true};
    const query = new URLSearchParams();
    for (const key of ['mood','era','diff','artist','q']) if (state[key]) query.set(key,state[key]);
    if (state.sort !== 'default') query.set('sort',state.sort);
    if (state.view !== 'grid') query.set('view',state.view);
    if (state.results && !query.size) query.set('view','grid');
    history[replace ? 'replaceState' : 'pushState']({},'',location.pathname + '?' + query);
    render();
    if (!replace) window.scrollTo(0,0);
  };
  const clearAll = () => {
    state = readParams('');
    history.pushState({},'',location.pathname);
    search.value = '';
    drawerOpen = false;
    render();
    window.scrollTo(0,0);
  };
  window.addEventListener('popstate',() => { state = readParams(location.search); search.value = state.q; render(); });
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

  function cover(song,eager = false) {
    const wrap = el('span','library-cover');
    const image = document.createElement('img');
    image.src = song.cover;
    image.alt = '';
    image.width = 240;
    image.height = 240;
    image.loading = eager ? 'eager' : 'lazy';
    const hue = [...song.artist].reduce((sum,char) => (sum * 31 + char.codePointAt(0)) % 360,7);
    wrap.style.setProperty('--cover-hue',hue);
    wrap.append(el('span','cover-initial',song.title[0]),image);
    image.addEventListener('error',() => image.remove());
    return wrap;
  }
  function card(song,index = null,eager = false) {
    const box = el('div','library-card');
    const link = el('a','library-card-link');
    link.href = `../song/${song.slug}/index.html`;
    link.append(cover(song,eager));
    if (index != null) link.append(el('span','order-badge',String(index + 1)));
    const title = el('strong','card-title',song.title); title.lang = 'zh-HK';
    const meta = el('span','card-meta',`${song.artist} · ${song.year}`); meta.lang = 'zh-HK';
    link.append(title,meta);
    const labels = el('span','card-labels');
    labels.append(el('span','card-label',DIFFICULTIES[song.difficulty]),el('span','card-label',MOODS[song.mood]));
    link.append(labels);
    box.append(link);
    const favorite = button('♡','favorite-button',() => { progress?.toggleFavorite(song.slug); render(); });
    favorite.setAttribute('aria-label',`收藏《${song.title}》`);
    favorite.setAttribute('aria-pressed',String(getProgress().favorites.some(item => item.slug === song.slug)));
    if (favorite.getAttribute('aria-pressed') === 'true') favorite.textContent = '♥';
    box.append(favorite);
    if (getProgress().learned.includes(song.slug)) box.append(el('span','learned-badge','✓ 已学会'));
    return box;
  }
  function section(title,items,kind = 'shelf',extra = '') {
    const region = el('section','library-section');
    region.setAttribute('role','region'); region.setAttribute('aria-label',title);
    const heading = el('div','section-heading');
    heading.append(el('h2','',title));
    if (extra) heading.append(el('span','section-extra',extra));
    const track = el('div',kind === 'shelf' ? 'shelf-track' : kind === 'grid' ? 'home-grid' : 'tile-track');
    track.tabIndex = 0;
    items.forEach(item => track.append(item));
    if (kind === 'shelf') {
      const controls = el('span','shelf-controls');
      controls.append(button('‹','shelf-arrow',() => track.scrollBy({left:-360,behavior:'smooth'})),button('›','shelf-arrow',() => track.scrollBy({left:360,behavior:'smooth'})));
      heading.append(controls);
    }
    region.append(heading,track);
    return region;
  }
  function tile(label,count,hue,click) {
    const node = button('', 'category-tile',click);
    node.style.setProperty('--tile-hue',hue);
    node.append(el('strong','',label),el('span','',`${count} 首`));
    return node;
  }
  function home() {
    const frame = document.createDocumentFragment();
    const current = getProgress();
    const recent = current.history.map(item => bySlug.get(item.slug)).filter(Boolean).slice(0,10);
    if (recent.length) frame.append(section('继续学习',recent.map((song,i) => card(song,null,i < 4))));
    const favorites = current.favorites.map(item => bySlug.get(item.slug)).filter(Boolean);
    if (favorites.length) frame.append(section('我的收藏',favorites.map((song,i) => card(song,null,!recent.length && i < 4))));
    const starter = collections.find(item => item.id === 'starter');
    const starterSongs = starter.slugs.map(slug => bySlug.get(slug)).filter(Boolean);
    const learnedCount = starterSongs.filter(song => current.learned.includes(song.slug)).length;
    frame.append(section('新手从这里开始',starterSongs.map((song,i) => card(song,i,!recent.length && !favorites.length && i < 4)),'已学会 ' + learnedCount + ' / ' + starterSongs.length));
    const artists = new Map();
    songs.forEach(song => { const row = artists.get(song.artist) || {count:0,latest:song}; row.count++; if (song.year > row.latest.year) row.latest = song; artists.set(song.artist,row); });
    const topArtists = [...artists].sort((a,b) => b[1].count - a[1].count || b[1].latest.year - a[1].latest.year).slice(0,10);
    frame.append(section('热门歌手',topArtists.map(([artist,info]) => {
      const node = button('','artist-tile',() => setState({artist}));
      node.append(cover(info.latest),el('strong','',artist),el('span','',`${info.count} 首`));
      return node;
    })));
    frame.append(section('按年代',Object.entries(ERAS).map(([key,label],i) => tile(label,songs.filter(song => eraForYear(song.year) === key).length,[200,260,150,20][i],() => setState({era:key}))),'tiles'));
    frame.append(section('按情绪',Object.entries(MOODS).map(([key,label],i) => tile(label,songs.filter(song => song.mood === key).length,[340,300,30,60,170][i],() => setState({mood:key}))),'tiles'));
    const all = section('全部歌曲',songs.slice(0,12).map(song => card(song)), 'grid', `${songs.length} 首`);
    all.append(button(`查看全部 ${songs.length} 首 →`,'view-all',() => setState({results:true})));
    frame.append(all);
    return frame;
  }
  function chip(label,pressed,click) {
    const node = button(label,'filter-chip' + (pressed ? ' selected' : ''),click);
    node.setAttribute('aria-pressed',String(pressed));
    return node;
  }
  function filterGroup(label,key,values) {
    const row = el('div','filter-group');
    row.append(el('strong','',label));
    Object.entries(values).forEach(([value,name]) => row.append(chip(name,state[key] === value,() => setState({[key]:state[key] === value ? '' : value}))));
    return row;
  }
  function results() {
    const frame = document.createDocumentFragment();
    const chosen = el('div','selected-filters');
    for (const [key,labels] of [['mood',MOODS],['era',ERAS],['diff',DIFFICULTIES]]) if (state[key]) chosen.append(chip(`${labels[state[key]]} ×`,true,() => setState({[key]:''})));
    if (state.artist) chosen.append(chip(`${state.artist} ×`,true,() => setState({artist:''})));
    if (state.q) chosen.append(chip(`“${state.q}” ×`,true,() => {search.value='';setState({q:''});}));
    chosen.append(button('清除全部','clear-all',clearAll));
    frame.append(chosen);
    const filters = el('div','filters-wrap' + (drawerOpen ? ' open' : ''));
    filters.id = 'library-filters';
    filters.append(filterGroup('难度','diff',DIFFICULTIES),filterGroup('年代','era',ERAS),filterGroup('情绪','mood',MOODS));
    const artistCounts = new Map();
    songs.forEach(song => artistCounts.set(song.artist,(artistCounts.get(song.artist) || 0) + 1));
    const top = [...artistCounts].sort((a,b) => b[1]-a[1]).slice(0,8);
    filters.append(filterGroup('歌手','artist',Object.fromEntries(top.map(([artist]) => [artist,artist]))));
    filters.append(button('完成','drawer-close',() => { drawerOpen=false; render(); }));
    const mobileToggle = button('筛选 (' + ['mood','era','diff','artist'].filter(key => state[key]).length + ')','mobile-filter-button',() => {
      drawerOpen = !drawerOpen;
      render();
      app.querySelector(drawerOpen ? '.drawer-close' : '.mobile-filter-button')?.focus();
    });
    mobileToggle.setAttribute('aria-expanded',String(drawerOpen));
    mobileToggle.setAttribute('aria-controls','library-filters');
    frame.append(mobileToggle,filters);
    const filtered = filterSongs(songs,state);
    const toolbar = el('div','results-toolbar');
    toolbar.append(el('span','',`${filtered.length} 首歌曲`));
    const sort = document.createElement('select'); sort.setAttribute('aria-label','排序');
    [['default','默认排序'],['year_desc','年份：新到旧'],['year_asc','年份：旧到新'],['diff_asc','难度：易到难']].forEach(([value,label]) => { const option = new Option(label,value); sort.append(option); });
    sort.value = state.sort; sort.addEventListener('change',() => setState({sort:sort.value}));
    toolbar.append(sort);
    toolbar.append(chip('网格',state.view === 'grid',() => setState({view:'grid'})),chip('列表',state.view === 'list',() => setState({view:'list'})));
    frame.append(toolbar);
    if (!filtered.length) {
      const empty = el('div','empty-results');
      empty.append(el('p','', '没有符合的歌曲'),button('清除筛选','clear-all',clearAll));
      frame.append(empty);
    } else if (state.view === 'grid') {
      const grid = el('div','results-grid'); filtered.forEach(song => grid.append(card(song))); frame.append(grid);
    } else {
      const list = el('div','results-list');
      filtered.forEach((song,i) => {
        const row = el('div','result-row');
        const link = el('a','result-link'); link.href = `../song/${song.slug}/index.html`;
        link.append(el('span','row-number',String(i+1)),cover(song));
        const names = el('span','row-names');
        const title = el('strong','',song.title); title.lang = 'zh-HK';
        const artist = el('small','',song.artist); artist.lang = 'zh-HK';
        names.append(title,artist); link.append(names,el('span','row-year',String(song.year)),el('span','row-mood',MOODS[song.mood]),el('span','row-diff',['easy','medium','hard'].map((d,n) => n <= ['easy','medium','hard'].indexOf(song.difficulty) ? '●' : '○').join('')));
        row.append(link); list.append(row);
      });
      frame.append(list);
    }
    return frame;
  }
  function render() {
    app.replaceChildren(state.results ? results() : home());
    window.applySongCardColors?.(app);
    staticLinks.hidden = true;
  }
  render();
})();
