(() => {
  'use strict';
  const aliases = {'陈奕迅':'陳奕迅','陈慧娴':'陳慧嫻','邓紫棋':'鄧紫棋'};
  const normalize = name => aliases[name] || name;
  function model(catalog, profiles, learning) {
    const songs = catalog.map(s => ({...s, artist:normalize(s.artist)}));
    const bySlug = new Map(songs.map(s => [s.slug,s]));
    const names = [...new Set([...songs.map(s => s.artist),...Object.keys(profiles)])];
    const artists = names.map(name => {
      const profile = profiles[name] || {};
      const own = songs.filter(s => s.artist === name);
      const preferred = (profile.picks || []).map(slug => bySlug.get(slug)).filter(Boolean);
      const choices = [...new Map([...preferred,...own,...['hoi-fut-tin-hung','sai-soeng-zi-jau','ming-nin-gam-jat'].map(slug => bySlug.get(slug)).filter(Boolean)].map(s => [s.slug,s])).values()].slice(0,3);
      return {name,...profile,own,picks:choices,styles:profile.styles || ['粵語流行'],bio:profile.bio || `從${name}的收錄作品出發，探索歌詞中的情緒與表達。`};
    });
    return {songs,bySlug,artists,learning};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {model,normalize};
  if (typeof document === 'undefined') return;
  const base = new URL('../',document.currentScript.src);
  const url = path => new URL(path,base).href;
  const artistURL = name => url(`artists/?artist=${encodeURIComponent(name)}`);
  const node = (tag,cls,text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text)n.textContent=text; return n; };
  const link = (text,href,cls='') => { const n=node('a',cls,text); n.href=href; return n; };
  const button = (text,fn) => { const n=node('button','filter-chip',text); n.type='button'; n.onclick=fn; return n; };
  let pending;
  function load() {
    if (!pending) pending=Promise.all(['songs/songs.json','discover/artists.json','discover/learning.json'].map(async path => {const r=await fetch(url(path)); if(!r.ok)throw new Error('資料載入失敗');return r.json();})).then(args=>model(...args)).catch(e=>{pending=null;throw e;});
    return pending;
  }
  function failure(host,retry) { host.replaceChildren(node('p','','暫時無法載入內容，請重試。'),button('重新載入',retry)); }
  function picture(src,alt,cls,eager = false) {
    const wrap=node('span',cls); const fallback=node('span','portrait-fallback',alt.slice(0,2));fallback.setAttribute('aria-hidden','true');wrap.append(fallback);
    if(src){const img=node('img');img.alt=alt;img.loading=eager?'eager':'lazy';img.decoding='async';img.fetchPriority=eager?'high':'auto';img.src=url(src);img.onload=()=>{fallback.hidden=true;};img.onerror=()=>{fallback.hidden=false;img.remove();};wrap.append(img);}
    return wrap;
  }
  function portrait(a,eager = false) {
    const wrap=picture(a.image?`songs/artists/${a.image}.${a.imageExtension || 'webp'}`:a.own[0]?`songs/${a.own[0].cover}`:null,a.name,'discovery-portrait',eager);
    const img=wrap.querySelector('img');
    if(img){img.style.objectPosition=a.imagePosition || '50% 25%';img.style.objectFit=a.imageFit || 'cover';}
    return wrap;
  }
  function homeData() {
    const summary = document.getElementById('library-summary');
    return summary ? Promise.resolve({artists:JSON.parse(summary.textContent).discovery}) : load();
  }
  function fillArtistPortraits(host) {
    homeData().then(data=>{
      host.querySelectorAll('.artist-tile[data-artist-name]').forEach(tile=>{
        const artist=data.artists.find(a=>a.name===tile.dataset.artistName);
        if(artist && tile.firstElementChild)tile.firstElementChild.replaceWith(portrait(artist));
      });
    }).catch(()=>{});
  }
  function artistCard(a) {
    const card=link('',artistURL(a.name),'discovery-artist');card.append(portrait(a),node('h3','',a.name),node('p','',a.tagline || (a.own.length ? `${a.songCount ?? a.own.length} 首可學作品` : '認識歌手與代表作品')));return card;
  }
  function heading(title,note) { const s=node('section','discovery-section'); s.append(node('h2','',title));if(note)s.append(node('p','discovery-note',note));return s; }
  function cards(items,render) { const grid=node('div','discovery-grid');items.forEach(x=>grid.append(render(x)));return grid; }
  function songCard(s,data,label) {
    const card=link('',url(`song/${s.slug}/index.html`),'library-card discovery-song');
    card.append(picture(`songs/${s.cover}`,s.title,'library-cover'),node('span','discovery-kicker',label||'逐字點讀'),node('h3','',s.title),node('p','',s.artist));
    const guide=data.learning[s.slug];
    card.append(node('p','learning-tags',`${{easy:'入門',medium:'進階',hard:'挑戰'}[s.difficulty] || '進階'} · ${guide?.pace || '中速（試學估計）'}`),node('p','learning-focus',guide?.focus || '先逐字讀準，再按意思斷句；練習把歌詞改成日常說法。'));
    return card;
  }
  function home(host) {
    host.setAttribute('aria-label','探索歌手');host.append(node('p','discovery-note','正在載入歌手…'));
    homeData().then(data=>{
      host.replaceChildren(); const section=heading('新生代粵語歌手','從你喜歡的聲音開始，認識新一代港樂，學會真正的粵語發音。');
      section.prepend(node('p','discovery-kicker','SINGCANTON · DISCOVER'));
      section.append(cards(['MC 張天賦','Gareth.T','李昊'].map(n=>data.artists.find(a=>a.name===n)),artistCard));
      section.append(link('探索全部歌手 →',url('artists/'),'text-link'));
      const classics=heading('經典粵語歌手','重遇熟悉的聲音，從經典旋律裡聽懂粵語的韻味。');
      classics.prepend(node('p','discovery-kicker','SINGCANTON · CLASSICS'));
      classics.append(cards(['張學友','張國榮','梅艷芳'].map(name=>data.artists.find(artist=>artist.name===name)),artistCard));
      classics.append(link('探索全部歌手 →',url('artists/'),'text-link'));
      host.append(section,classics);
    }).catch(()=>failure(host,()=>{host.replaceChildren();home(host);}));
  }
  function artistPage(host,data,name) {
    const a=data.artists.find(a=>a.name===normalize(name));
    if(!a){host.append(node('h1','','找不到這位歌手'),link('查看全部歌手',url('artists/'),'text-link'));return;}
    document.title=`粤唱粤识 SingCanton · ${a.name} · 歌手档案`;
    const hero=node('section','profile-hero');hero.append(portrait(a));const intro=node('div');intro.append(node('p','discovery-kicker','ARTIST PROFILE'),node('h1','',a.name),node('p','',a.bio),node('p','style-tags',a.styles.join(' / ')),node('p','discovery-note',`${a.own.length} 首本站收錄`));hero.append(intro);host.append(hero);
    const reps=heading('代表作品');
    const titles=a.representatives || a.own.slice(0,3).map(song=>({title:song.title,slug:song.slug}));
    titles.forEach(work=>{
      const available=work.slug && data.bySlug.get(work.slug);
      reps.append(available ? link(`《${work.title}》`,url(`song/${work.slug}/index.html`),'representative-link') : node('span','representative-link representative-unavailable',`《${work.title}》 · 尚未收錄`));
    });
    if(!titles.length)reps.append(node('p','discovery-note','代表作品整理中。'));
    host.append(reps);
    const library=heading('本站收錄作品','「原唱／原創」不代表歌手本人作詞作曲；未核實的版本保留於「收錄作品」。');
    const filters=node('div','discovery-filters'), results=node('div');
    const tabs=[['all','全部'],['catalog','收錄作品'],['original','原唱／原創'],['cover','翻唱作品']];
    // Only classify explicitly verified originals; do not infer authorship from the catalog artist.
    const recordingKind = song => data.learning[song.slug]?.recordingKind;
    function select(kind){
      [...filters.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(tabs[i][0]===kind)));
      results.replaceChildren();const songs=kind==='cover'?a.own.filter(s=>recordingKind(s)==='cover'):kind==='original'?a.own.filter(s=>recordingKind(s)==='original'):a.own;
      if(songs.length)results.append(cards(songs,s=>songCard(s,data,recordingKind(s)==='cover'?`翻唱 · 原唱 ${data.learning[s.slug].originalArtist}`:recordingKind(s)==='original'?'原唱作品':'收錄作品')));
      if(!songs.length)results.append(node('p','discovery-empty','此分類暫無已核實的收錄內容，試試其他分類。'));
      window.applySongCardColors?.(results);
    }
    tabs.forEach(([id,label])=>filters.append(button(label,()=>select(id))));select('all');library.append(filters,results);host.append(library);
  }
  async function page() {
    const host=document.getElementById('discovery-page');if(!host)return;
    host.setAttribute('aria-busy','true');
    try {const data=await load();host.replaceChildren();const params=new URLSearchParams(location.search);
      if(host.dataset.page==='artists') {
        if(params.has('artist'))artistPage(host,data,params.get('artist'));
        else {host.append(node('p','discovery-kicker','SINGCANTON · DISCOVER'),node('h1','','從喜歡的歌手開始'),node('p','discovery-note','發現聲音、認識作品，再開始你的粵語學習。'));const search=node('input','library-search');search.type='search';search.placeholder='搜尋歌手…';search.setAttribute('aria-label','搜尋歌手');const result=node('div');const render=()=>{const toTraditional=typeof OpenCC!=='undefined'?OpenCC.Converter({from:'cn',to:'hk'}):value=>value;const q=normalize(toTraditional(search.value.trim())).toLowerCase();const list=data.artists.filter(a=>a.name.toLowerCase().includes(q));result.replaceChildren(list.length?cards(list,artistCard):node('p','discovery-empty','沒有符合的歌手。'));};search.oninput=render;host.append(search,result);render();}
      }
      window.applySongCardColors?.(host);
    } catch(e){failure(host,page);} finally{host.setAttribute('aria-busy','false');}
  }
  window.SingCantonDiscovery={home,artistURL,fillArtistPortraits,artistPortrait:portrait};
  page();
})();
