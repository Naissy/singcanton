import {BRAND, ORIGIN, escape} from './seo-meta.mjs';

export const repo = 'https://github.com/Naissy/singcanton';
export const author = 'https://github.com/lyhjeremy/cantonese-learner-v2';
const site = {
  '@type':'WebSite', '@id':ORIGIN + '/#website', url:ORIGIN + '/', name:BRAND,
  alternateName:['粤唱粤识','粵唱粵識','SingCanton'], inLanguage:['zh-Hans','zh-Hant','yue','en']
};
const byId = id => ({'@id':id});
const topic = {'@type':'Language',name:'Cantonese',alternateName:['粤语','廣東話','粵語']};
export const link = (href,label) => `<a href="${escape(href)}">${escape(label)}</a>`;
export const cleanId = value => {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(value)) throw Error('Invalid public path segment: '+value);
  return value;
};
export const songPath = slug => '/song/'+cleanId(slug)+'/index.html';

export function describe(meta, {name, parents=[], type='WebPage', image, alt, languages, learningType, extra={}}={}) {
  if (meta.redirect || meta.privatePage) return meta;
  const page = {
    '@type':type, '@id':meta.url+'#page', url:meta.url, name:name || meta.title,
    description:meta.description, inLanguage:languages || ['zh-Hans','zh-Hant','yue'],
    isPartOf:byId(site['@id']), isAccessibleForFree:true, ...extra
  };
  if (learningType) Object.assign(page, {learningResourceType:learningType,about:topic});
  const graph=[site,page];
  if (parents.length) {
    const id=meta.url+'#breadcrumbs';
    page.breadcrumb=byId(id);
    graph.push({'@type':'BreadcrumbList','@id':id,
      itemListElement:[...parents,[meta.url,page.name]].map(([url,label],i)=>({
        '@type':'ListItem',position:i+1,name:label,item:new URL(url,ORIGIN).href
      }))});
  }
  if (image) page.image=ORIGIN+image;
  return {...meta,graph,image:ORIGIN+(image || '/favicon.png'),imageAlt:alt || '粤唱粤识 SingCanton',wideImage:Boolean(image)};
}

export function songIndex(catalog, available) {
  const artists = new Map(), songs=new Map();
  for (const {slug,title,artist} of catalog) {
    if (!available.has('song/'+slug+'/index.html') || !artist || !title) continue;
    const entry={href:songPath(slug),title,slug,artist};
    songs.set(slug,entry);
    if (!artists.has(artist)) artists.set(artist,[]);
    artists.get(artist).push(entry);
  }
  function related(slug) {
    const song=songs.get(slug);
    if (!song) return [];
    const peers=artists.get(song.artist), start=peers.indexOf(song);
    return [1,2].filter(n=>n<peers.length).map(n=>peers[(start+n)%peers.length]);
  }
  return {artists,songs,related};
}

const guidePaths = [
  ['/learn/listening/','粤语听力练习'],['/learn/jyutping/','粤拼与六声'],
  ['/learn/conversations/','日常粤语对话'],['/learn/vocabulary/','常用词汇'],
  ['/learn/english/','Learn Cantonese']
];
export function guideLinks() { return guidePaths.map(([path,label])=>link(path,label)).join(' '); }

const block=/<!-- discover:start -->[\s\S]*?<!-- discover:end -->/g;
const mark=html=>'<!-- discover:start -->'+html+'<!-- discover:end -->';
export function removeExtras(html) { return html.replace(block,''); }
export function connect(html,relative,meta,index,hasGuides) {
  if (meta.privatePage || meta.redirect || relative==='index.html') return html;
  const song=/^song\/([a-z0-9-]+)\/index.html$/.exec(relative);
  const links=[];
  if (song) {
    for (const peer of index.related(song[1])) links.push(link(peer.href,'《'+peer.title+'》'));
    links.push(link('/songs/','返回曲库'));
    if (hasGuides) links.push(link('/learn/listening/','怎样练听力'),link('/learn/conversations/','日常对话'));
  } else {
    if (relative!=='songs/index.html') links.push(link('/songs/','粤语歌曲库'));
    if (relative!=='songs/catalog.html') links.push(link('/songs/catalog.html','完整歌曲目录'));
    if (hasGuides) links.push(guideLinks());
    if (relative==='songs/index.html' || relative==='about/index.html') links.push(link(repo,'GitHub'));
  }
  const nav=`<nav class="sc-paths" aria-label="更多粤语学习内容">${links.join(' ')}</nav>`;
  let lead='';
  if (relative==='songs/index.html') lead='<p>想听懂歌词，也想开口讲广东话？选一首歌，点粤拼听发音，点汉字查词义。再试着用日常说法讲一遍。</p>';
  if (relative==='learn/index.html') lead='<p>粤语课堂提供情景听力、粤拼和词汇练习。想先读对话？从下方目录选一个场景，再进入课堂逐句跟读。</p>';
  if (relative==='artists/index.html') {
    const examples=[...index.artists].sort((a,b)=>b[1].length-a[1].length).slice(0,8);
    if (examples.length) lead='<h2>從歌手選一首粵語歌</h2><p>'+examples.map(([artist,[s]])=>link(s.href,artist+'《'+s.title+'》')).join(' · ')+'</p>';
  }
  const panel=mark(`<div class="sc-more">${lead}${nav}</div>`);
  if (!/<\/main>/i.test(html)) return html;
  return html.replace(/<\/head>/i,()=>mark('<link rel="stylesheet" href="/seo-guides.css">')+'</head>')
    .replace(/<\/main>/i,()=>'</main>'+panel);
}

export function forSearch(meta,relative,html) {
  const root=['/songs/','粤语歌曲库'];
  const song=/^song\/([a-z0-9-]+)\/index\.html$/.exec(relative);
  if (song) {
    const match=/<script\b(?=[^>]*\bid=["']song-data["'])[^>]*>([\s\S]*?)<\/script>/i.exec(html);
    const {title,artist,lines=[],audioReady}=JSON.parse(match[1]);
    const name=`${artist}《${title}》`;
    const spoken=lines.some(line=>line.spoken && line.spoken.trim());
    const guide=audioReady ? '点粤拼听单字发音，点汉字查词义，逐句听朗读并跟读。' : '对照逐字粤拼和词义，练习粤语发音。';
    const daily=spoken ? '对比歌词与香港日常口语。' : '';
    return describe({...meta,title:`《${title}》${artist}｜粤语歌词粤拼${audioReady?'与点读':''} · ${BRAND}`,
      description:`${name}的粤语歌词学习页。${guide}${daily}`},
      {name,parents:[root],type:['WebPage','LearningResource'],learningType:'粤语歌曲发音练习'});
  }
  if (meta.home) return describe({...meta,
    title:'粤语歌学粤语｜歌词粤拼、发音点读与听力练习 · '+BRAND,
    description:'用粤语歌学广东话。按歌名或歌手找歌，对照粤拼查词义、听单字和整句朗读，再跟着香港日常对话练听力和口语。手机和电脑都可免费使用。'},
    {type:'CollectionPage',name:'粤语歌曲库',extra:{about:topic}});
  if (relative==='learn/index.html') return describe({...meta,
    title:'粤语听力与口语练习｜香港日常对话、常用词汇和粤拼六声 · '+BRAND,
    description:'从香港茶餐厅点餐、港铁问路到办公室聊天，听粤语对话，逐句对照粤拼和中文释义，录下自己的跟读再回听。'},
    {type:'CollectionPage',parents:[root],name:'粤语课堂',extra:{about:topic}});
  return describe(meta,{parents:[root],type:['artists/index.html','songs/catalog.html'].includes(relative)?'CollectionPage':'WebPage'});
}
