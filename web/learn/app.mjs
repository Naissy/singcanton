import {compareText,createFavorites,validateContent} from './core.mjs';
import {createRecorder} from './recorder.mjs';
import {createSpeaker} from './audio.mjs';
import {createSequence} from './sequence.mjs';
import {createSceneProgress} from './scene-progress.mjs';
import {createToneAnnotation} from './tone-annotation.mjs';
import {initCourseFontControls} from './font-control.mjs';
import {SCENE_IMAGES} from './scene-images.mjs';
import {INITIAL_GROUPS,filterScenes,reviewSummary,matchesVocabulary,vocabularyGloss,previewLine,readVocabularyQuery,vocabularyURL} from './presentation.mjs';
const $=id=>document.getElementById(id),host=$('content');
let data,sources,progress,cleanupPractice=()=>{},pausePractice=()=>{},stopSequence=()=>{},cleanupView=()=>{};
const status=message=>{$('global-status').textContent=message;};
const speaker=createSpeaker(window,status);
const stopSound=()=>{stopSequence();speaker.stop();};
const playReference=text=>{stopSequence();pausePractice();return speaker.speak(text);};
let favorites,sceneFavorites,storage;
try{storage=localStorage;favorites=createFavorites(storage);favorites.read();}catch{status('本机收藏暂不可用；课程与跟读仍可使用。');}
try{sceneFavorites=createFavorites(storage,'singcanton:learning:v1:scene-favorites');sceneFavorites.read();}catch{sceneFavorites=null;}
initCourseFontControls(document,storage);
let converter;
const simplify=text=>{if(!converter&&window.OpenCC)converter=window.OpenCC.Converter({from:'hk',to:'cn'});return converter?converter(text):text;};
function el(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;}
function button(text,action,className){const b=el('button',text,className);b.type='button';b.addEventListener('click',action);return b;}
function link(text,href,className){const a=el('a',text,className);a.href=href;return a;}
function title(text,note){host.append(el('h1',text));if(note)host.append(el('p',note,'view-description'));}
function reviewNotice(records){
  const summary=reviewSummary(records),wrap=el('div',undefined,'review-note');
  if(!summary.pending)return wrap;
  wrap.append(el('span','内容待人工校对 · 参考音为设备粤语语音'));
  const details=el('details'),toggle=el('summary','了解详情');
  details.append(toggle,el('p',`${summary.total} 条内容中，${summary.total-summary.pending} 条已校对，${summary.pending} 条待校对。对话选自 Jeremy Lee 的 MIT 开源语料，词汇与课程由 SingCanton 编排。设备语音可能读错多音字，参考音不代表人工示范。`));wrap.append(details);return wrap;
}
function reviewDot(record,summary){const dot=el('span');if(summary.mixed&&record.review.status!=='reviewed'){dot.className='review-dot';dot.title='校对中';dot.append(el('span','校对中','sr-only'));}return dot;}
function units(record,{interactive=true,compact=false}={}){
  const row=el('span',undefined,`units${compact?' compact-units':''}`);row.lang='yue';
  for(const [index,unit] of record.units.entries()){
    if(!unit.jyutping){row.append(el('span',unit.character,'punctuation'));continue;}
    const cell=interactive?button('',()=>{if(record.lesson_id)progress.visit(record.lesson_id,record.id);playReference(unit.character);},'unit'):el('span',undefined,'unit');
    if(interactive)cell.setAttribute('aria-label',`${unit.character}，${unit.jyutping}，播放设备粤语`);
    const flagged=record.review.issues?.some(issue=>issue.index===index);if(flagged){cell.classList.add('reading-review');cell.title='上游入声标注，待人工确认';}const ruby=el('ruby');ruby.append(el('span',unit.character,'course-han'),createToneAnnotation(document,unit.jyutping,{flagged}));cell.append(ruby);row.append(cell);
  }
  return row;
}
function saveButton(record){
  let saved=false;try{saved=favorites?.read().has(record.id)||false;}catch{}
  const b=button('',()=>{
    try{if(!favorites)throw Error();saved=favorites.toggle(record.id);update();status(saved?'已加入我的收藏，仅保存在本机。':'已取消收藏。');}
    catch{status('收藏保存失败，原有数据未被覆盖。请检查浏览器存储设置。');}
  },'favorite-button');
  function update(){b.textContent=saved?'♥':'♡';b.setAttribute('aria-pressed',String(saved));b.setAttribute('aria-label',`${saved?'取消收藏':'收藏'}${record.text}`);}
  update();return b;
}
function sceneSaveButton(lesson,{compact=false,onChange=()=>{}}={}){
  const saved=()=>{try{return sceneFavorites?.read().has(lesson.id)||false;}catch{return false;}};
  const b=button('',()=>{
    try{if(!sceneFavorites)throw Error();const selected=sceneFavorites.toggle(lesson.id);
      for(const other of document.querySelectorAll('[data-scene-save]'))if(other.dataset.sceneSave===lesson.id)update(other,selected);
      status(selected?'已收藏整个场景，仅保存在本机。':'已取消场景收藏。');onChange();
    }catch{status('场景收藏保存失败，原有数据未覆盖。请检查浏览器存储设置。');}
  },`scene-save-button${compact?' compact':''}`);b.dataset.sceneSave=lesson.id;b.dataset.compact=String(compact);
  function update(target,selected){target.textContent=target.dataset.compact==='true'?(selected?'♥':'♡'):(selected?'♥ 已收藏场景':'♡ 收藏场景');target.setAttribute('aria-pressed',String(selected));target.setAttribute('aria-label',`${selected?'取消收藏场景':'收藏场景'}${lesson.title}`);}
  update(b,saved());return b;
}
function characterAvatar(lessonId,name){
  const wrap=el('span',Array.from(name)[0]||'人','character-avatar avatar-placeholder');wrap.setAttribute('aria-hidden','true');wrap.dataset.character=name;return wrap;
}
function scenePortraits(lesson){
  const stack=el('span',undefined,'scene-portraits');stack.setAttribute('aria-hidden','true');
  const names=[...new Set(data.dialogue_lines.filter(line=>line.lesson_id===lesson.id).map(line=>line.speaker))];
  for(const name of names)stack.append(characterAvatar(lesson.id,name));return stack;
}
function chatMessage(record,summary,{role,onVisit,onPractice,eager=false}){
  const card=el('article',undefined,'dialogue-card chat-message');card.id=`line-${record.id}`;card.dataset.speaker=record.speaker;
  const avatar=characterAvatar(record.lesson_id,record.speaker,{eager});avatar.classList.add('chat-avatar');
  const bubble=el('div',undefined,'chat-bubble'),name=el('p',undefined,'chat-speaker'),text=units(record);text.classList.add('chat-text');
  const translation=el('p',undefined,'translation');translation.lang='zh-CN';translation.append(el('span','意思','translation-label'),el('span',simplify(record.translation)));
  const controls=el('div',undefined,'chat-actions');
  let playRun=0;
  const listen=button('▶ 听发音',async()=>{
    const run=++playRun;
    if(card.classList.contains('is-playing')){stopSound();setPlaying(false);return;}
    onVisit(record);setPlaying(true);await playReference(record.text);if(run===playRun)setPlaying(false);
  },'chat-listen');
  function setPlaying(value){card.classList.toggle('is-playing',value);listen.textContent=value?'■ 停止播放':'▶ 听发音';listen.setAttribute('aria-pressed',String(value));}
  setPlaying(false);controls.append(listen);
  if(onPractice)controls.append(button('跟读',()=>onPractice(record),'text-button'));
  controls.append(saveButton(record));
  function setRole(value){const outgoing=record.speaker===value;card.classList.toggle('chat-outgoing',outgoing);name.textContent=`${outgoing?'你 · ':''}${record.speaker}`;name.append(reviewDot(record,summary));}
  setRole(role);bubble.append(name,text,translation,controls);if(record.review.issues?.length)bubble.append(el('p','* 入声标注待人工确认，暂保留上游读音。','annotation-notice'));card.append(avatar,bubble);
  // A word tap also updates the practice position without marking it learned.
  text.addEventListener('click',event=>{if(event.target.closest('button.unit'))onVisit(record);});
  return {element:card,setRole};
}
function mountPractice(record,{parent=host,compact=false,onBusy=()=>{}}={}){
  cleanupPractice();stopSound();$('practice')?.remove();
  const panel=el('section',undefined,'practice');panel.id='practice';panel.setAttribute('aria-label','录音跟读');panel.tabIndex=-1;
  panel.append(el('h2',compact?'跟读这句':'跟读练习'));
  if(!compact)panel.append(units(record));
  panel.append(el('p',`参考音为系统粤语合成。${compact?'切换句子会清除当前录音和转写。':'录音仅留在当前页面。'}转写文字用于内容比较，不是发音或声调评分。`,'muted'));
  const controls=el('div',undefined,'actions'),reference=button('听参考音',()=>{stopSequence();playback.pause();void speaker.speak(record.text);});
  const start=button('开始录音',()=>{
    stopSound();playback.pause();playback.hidden=true;playback.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;
    transcript.value='';transcriptLabel.textContent='转写／手动输入';asrStatus.textContent='';diff.replaceChildren();void controller.start({asr:consent.checked});
  },'primary');
  const stop=button('结束录音',()=>controller.stop());stop.disabled=true;
  controls.append(reference,start,stop);panel.append(controls);
  const consentLabel=el('label',undefined,'consent'),consent=el('input');consent.type='checkbox';
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  consent.disabled=!Recognition;
  consentLabel.append(consent,el('span',Recognition?'同时开启语音转写：语音可能发送给浏览器厂商处理。仅此轮使用，不保存授权选择。':'此浏览器不支持语音转写；可录音重播并手动输入文字。'));
  panel.append(consentLabel);
  const recordingStatus=el('p','准备好后开始录音，最长 30 秒。','practice-status');recordingStatus.setAttribute('role','status');
  const playback=el('audio');playback.controls=true;playback.hidden=true;playback.setAttribute('aria-label','重播我的录音');playback.addEventListener('play',()=>stopSound());
  const transcriptLabel=el('label','转写／手动输入');transcriptLabel.htmlFor='transcript';
  const transcript=el('textarea');transcript.id='transcript';transcript.maxLength=500;transcript.placeholder='识别结果会显示在这里，也可手动输入听到的内容。';
  const asrStatus=el('p','','muted');asrStatus.setAttribute('role','status');
  const diff=el('div',undefined,'diff');diff.setAttribute('aria-live','polite');
  const compare=()=>{
    const result=compareText(record.text,transcript.value,simplify);diff.replaceChildren();
    if(result.empty){diff.append(el('p','尚无文字，请先转写或手动输入。'));return;}
    for(const part of result.diff){const text=part.kind==='equal'?part.actual:part.kind==='missing'?`漏：${part.expected}`:part.kind==='extra'?`多：${part.actual}`:`${part.expected} → ${part.actual}`;diff.append(el('span',text,part.kind));}
  };
  transcript.addEventListener('input',()=>{transcriptLabel.textContent='手动输入／已编辑的转写';diff.replaceChildren();});
  panel.append(recordingStatus,playback,transcriptLabel,transcript,asrStatus,button('比较文字',compare),el('p','比较时忽略标点、空格及简繁差异；同音字、口语异体字和识别错误仍可能产生差异。','muted'),diff);
  let url=null;
  const controller=createRecorder({mediaDevices:navigator.mediaDevices,MediaRecorder:window.MediaRecorder,Recognition,
    onState:({phase,message})=>{const busy=['requesting','recording','stopping'].includes(phase);start.disabled=busy;stop.disabled=!['requesting','recording'].includes(phase);reference.disabled=busy;consent.disabled=busy||!Recognition;recordingStatus.textContent=message||(phase==='idle'?'已取消录音。':'正在结束录音…');onBusy(busy);},
    onAudio:blob=>{if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);playback.src=url;playback.hidden=false;},
    onTranscript:(text,error)=>{if(error){asrStatus.textContent=error;return;}transcript.value=text.slice(0,500);transcriptLabel.textContent='浏览器识别文字（可编辑）';asrStatus.textContent='仅识别内容，不判断发音。';diff.replaceChildren();}
  });
  pausePractice=()=>{controller.stop();playback.pause();};
  cleanupPractice=()=>{controller.dispose();playback.pause();playback.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;pausePractice=()=>{};};
  parent.append(panel);if(!compact){panel.focus({preventScroll:true});panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});}
}
function lessonHref(lesson,line){return `${line?`?line=${encodeURIComponent(line)}`:''}#lesson/${lesson.id}`;}
function sceneArtwork(lesson,kind){
  const wrap=el('span',undefined,`scene-art scene-art--${kind}`);wrap.dataset.scene=lesson.id;
  const fallback=()=>{wrap.classList.add('scene-placeholder');wrap.replaceChildren(el('span',lesson.title,'placeholder-title'));};
  const artwork=SCENE_IMAGES[lesson.id];
  if(artwork){
    const image=el('img');image.alt=kind==='lesson'?artwork.alt:'';image.width=artwork.width;image.height=artwork.height;
    image.decoding='async';image.loading=kind==='lesson'?'eager':'lazy';
    if(kind==='lesson')image.fetchPriority='high';
    image.sizes=kind==='lesson'?'(max-width: 639px) calc(100vw - 24px), 560px':kind==='thumbnail'?'(max-width: 639px) 52px, 66px':'56px';
    image.srcset=`${artwork.small} 480w, ${artwork.large} 960w`;image.src=artwork.small;
    image.addEventListener('error',fallback,{once:true});wrap.append(image);
  }else fallback();
  if(['thumbnail','header','sidebar'].includes(kind))wrap.setAttribute('aria-hidden','true');
  return wrap;
}
function sceneFilters(onChange,{sidebar=false}={}){
  const wrap=el('div',undefined,'scene-filters'),search=el('input'),category=el('select');search.type='search';search.placeholder='搜索场景';search.setAttribute('aria-label',sidebar?'搜索其他场景':'搜索场景');category.setAttribute('aria-label',sidebar?'其他场景分类':'场景分类');
  const all=el('option',`全部分类 · ${data.lessons.length}`);all.value='';category.append(all);
  for(const c of data.categories.filter(x=>x.kind==='scenario')){const option=el('option',`${c.title} · ${data.lessons.filter(x=>x.category_id===c.id).length}`);option.value=c.id;category.append(option);}
  const change=()=>onChange({query:search.value,category:category.value});search.addEventListener('input',change);category.addEventListener('change',change);wrap.append(search,category);return wrap;
}
function scenesMeta(lesson){const p=progress.getSceneProgress(lesson.id);return {p,text:`${lesson.line_ids.length} 句${p.last?` · 上次：第 ${lesson.line_ids.indexOf(p.last)+1} 句`:''}`};}
function sceneCategoryOverview(onSelect){
  const themes={
    'scene-dining':['点餐 · 饮茶 · 地道小食','#fbf1e6','#915526','M4 3v6m3-6v6m3-6v6M4 6h6M7 9v12M19 3c-3 3-3 8 0 9V3Zm0 9v9'],
    'scene-transport':['问路 · 搭车 · 城市出行','#edf3fa','#45648b','M7 3h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM4 11h16M12 3v8M8 15h.01M16 15h.01M7 19l-2 3m12-3 2 3'],
    'scene-shopping':['买嘢 · 讲价 · 日常消费','#fbecf0','#9a546d','M5 8h14l2 13H3L5 8Zm3 0V6a4 4 0 0 1 8 0v2'],
    'scene-social':['识朋友 · 约聚会 · 倾日常','#f3eef9','#796091','M21 11a9 8 0 0 1-9 8H7l-4 3 1-6a8 8 0 0 1-1-5 9 8 0 0 1 18 0ZM8 9h8M8 13h5'],
    'scene-office':['见同事 · 开会 · 工作沟通','#edf3ee','#526f59','M3 7h18v14H3V7Zm5 0V3h8v4M3 12l9 3 9-3M10 13v4h4v-4'],
    'scene-finance':['银行 · 理财 · 投资交流','#f8f3e3','#8b712d','M3 21h18M6 17v-4m6 4V9m6 8V5M4 9l6-4 5 1 5-4'],
    'scene-home':['租屋 · 家务 · 邻里生活','#edf5f4','#427d76','m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7'],
    'scene-health':['睇医生 · 运动 · 讲天气','#f9eeea','#a1604b','M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z']
  };
  const section=el('section',undefined,'scene-category-overview'),heading=el('div',undefined,'category-overview-heading'),copy=el('div'),title=el('h2','按分类探索');title.id='scene-category-heading';section.setAttribute('aria-labelledby',title.id);
  const categories=data.categories.filter(c=>c.kind==='scenario');copy.append(title,el('p',`${categories.length} 个分类 · 点击查看对应场景`));
  const all=button('全部场景',()=>onSelect(''),'category-overview-all');all.setAttribute('aria-controls','scene-results');heading.append(copy,all);
  const grid=el('div',undefined,'scene-category-grid'),cards=[];
  for(const [index,category] of categories.entries()){
    const lessons=data.lessons.filter(l=>l.category_id===category.id),lines=lessons.reduce((n,l)=>n+l.line_ids.length,0);
    const [description,background,accent,path]=themes[category.id]||['探索更多生活对话','#edf3ee','#526f59','M4 4h16v16H4V4Zm0 8h16M12 4v16'];
    const card=button('',()=>onSelect(category.id),'scene-category-card');card.dataset.category=category.id;card.setAttribute('aria-controls','scene-results');card.style.setProperty('--category-bg',background);card.style.setProperty('--category-accent',accent);
    const top=el('span',undefined,'category-card-top'),icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),drawing=document.createElementNS('http://www.w3.org/2000/svg','path');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');drawing.setAttribute('d',path);icon.append(drawing);
    const number=el('span',String(index+1).padStart(2,'0'),'category-card-number');number.setAttribute('aria-hidden','true');top.append(icon,number);
    const footer=el('span',undefined,'category-card-footer'),arrow=el('span','↗','category-card-arrow');arrow.setAttribute('aria-hidden','true');footer.append(el('span',`${lessons.length} 个场景 · ${lines} 句`,'category-card-count'),arrow);
    card.append(top,el('strong',category.title),el('span',description,'category-card-description'),footer);grid.append(card);cards.push(card);
  }
  section.append(heading,grid);
  return {element:section,setSelected(id){all.setAttribute('aria-pressed',String(!id));for(const card of cards){const selected=card.dataset.category===id;card.setAttribute('aria-pressed',String(selected));card.querySelector('.category-card-arrow').textContent=selected?'✓':'↗';}}};
}
function scenarios(){
  const lessons=[...data.lessons].sort((a,b)=>(a.order??0)-(b.order??0)),counts=lessons.map(x=>x.line_ids.length);
  const intro=el('header',undefined,'catalog-intro'),introCopy=el('div',undefined,'catalog-intro-copy');
  introCopy.append(el('p','粤语课堂','catalog-kicker'),el('h1','情景对话'),el('p',`每个场景 ${Math.min(...counts)}–${Math.max(...counts)} 句，点字听音，也可录音跟读。`,'view-description'));intro.append(introCopy);host.append(intro);
  const overview=sceneCategoryOverview(id=>render({category:id}));host.append(overview.element);
  const recent=progress.latest(),featured=recent?.lesson||lessons.find(x=>x.featured)||lessons[0],meta=scenesMeta(featured),preview=previewLine(featured,data.dialogue_lines);
  const start=el('section',undefined,'featured-scene'),featuredCopy=el('div',undefined,'featured-copy');featuredCopy.append(el('p',recent?'继续学习':'从这里开始','eyebrow'),el('h2',featured.title),el('p',`级别 ${featured.level} · ${meta.text}`,'scene-meta'));
  const featuredPreview=el('div',undefined,'featured-preview');if(preview)featuredPreview.append(units(preview,{interactive:false,compact:true}),el('p',preview.translation,'featured-translation'));
  const actions=el('div',undefined,'actions');actions.append(link(recent?'继续':'开始学习',lessonHref(featured,meta.p.last),'primary action-link'));
  if(preview)actions.append(button('▶ 听这一句',()=>playReference(preview.text)));
  actions.append(sceneSaveButton(featured));
  featuredCopy.append(actions);start.append(featuredCopy,featuredPreview);host.append(start);
  const results=el('div',undefined,'scene-results'),count=el('p','','sr-only');results.id='scene-results';count.setAttribute('role','status');
  const directory=el('section',undefined,'catalog-directory');directory.setAttribute('aria-label','场景列表');
  function render(filters={}){
    overview.setSelected(filters.category||'');start.hidden=Boolean(filters.category||filters.query?.trim());
    const matched=filterScenes(lessons,data.categories,filters,simplify);results.replaceChildren();count.textContent=`${matched.length} 个场景 · ${matched.reduce((n,l)=>n+l.line_ids.length,0)} 句对话`;
    for(const category of data.categories.filter(x=>x.kind==='scenario')){
      const group=matched.filter(x=>x.category_id===category.id);if(!group.length)continue;
      const heading=el('div',undefined,'group-heading');heading.append(el('h2',category.title),el('span',`${group.length} 个场景`));results.append(heading);
      for(const lesson of group){
        const row=el('article',undefined,'scene-row'),copy=el('div',undefined,'scene-copy'),meta=scenesMeta(lesson),a=link(lesson.title,lessonHref(lesson,meta.p.last),'scene-link');
        const line=el('div',undefined,'scene-heading'),name=el('h3');name.append(a);line.append(name,el('span',`级别 ${lesson.level} · ${meta.text}`,'scene-meta'));copy.append(line);
        const preview=previewLine(lesson,data.dialogue_lines);if(preview)copy.append(units(preview,{interactive:false,compact:true}));
        const actions=el('div',undefined,'scene-row-actions');if(preview){const play=button('▶',()=>playReference(preview.text),'play-button');play.setAttribute('aria-label',`听${lesson.title}预览句`);actions.append(play);}
        actions.append(sceneSaveButton(lesson,{compact:true}));row.append(sceneArtwork(lesson,'thumbnail'),copy,actions);results.append(row);
      }
    }
    if(!matched.length)results.append(el('p','没有找到符合的场景。','empty-state'));
  }
  directory.append(count,results);host.append(directory);render();
}

function sceneSidebar(currentId){
  const aside=el('aside',undefined,'chat-sidebar'),heading=el('div',undefined,'sidebar-heading'),nav=el('nav',undefined,'scene-navigation');nav.id='scene-navigation';nav.setAttribute('aria-label','其他场景');
  const toggle=button('切换场景 ⌄',()=>{const open=aside.classList.toggle('is-open');toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'收起场景 ⌃':'切换场景 ⌄';},'scene-nav-toggle');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',nav.id);
  heading.append(el('h2','情景对话'),toggle);
  const list=el('div',undefined,'scene-nav-list');
  function render(filters={}){
    list.replaceChildren();const matched=filterScenes(data.lessons,data.categories,filters,simplify);
    for(const lesson of matched){
      const a=link('',lessonHref(lesson),'scene-nav-link'),copy=el('span',undefined,'scene-nav-copy'),preview=previewLine(lesson,data.dialogue_lines);
      copy.append(el('strong',lesson.title),el('small',preview?`${preview.speaker}：${preview.text}`:`${lesson.line_ids.length} 句`));a.append(sceneArtwork(lesson,'sidebar'),copy);
      if(lesson.id===currentId)a.setAttribute('aria-current','page');list.append(a);
    }
    if(!matched.length)list.append(el('p','没有找到符合的场景。','empty-state'));
  }
  nav.append(sceneFilters(render,{sidebar:true}),list);aside.append(heading,nav);render();
  aside.addEventListener('keydown',event=>{if(event.key==='Escape'&&aside.classList.contains('is-open')){toggle.click();toggle.focus();}});
  return aside;
}
function lesson(id){
  const lesson=data.lessons.find(x=>x.id===id);if(!lesson){title('课程不存在');host.append(link('返回情景对话','#scenarios'));return;}
  const records=lesson.line_ids.map(id=>data.dialogue_lines.find(x=>x.id===id)),speakers=[...new Set(records.map(x=>x.speaker))];
  host.append(link('← 情景对话','#scenarios','back-link'));
  const layout=el('div',undefined,'chat-layout');layout.append(sceneSidebar(id));
  const shell=el('section',undefined,'chat-shell'),header=el('header',undefined,'chat-header'),heading=el('div',undefined,'chat-heading');
  heading.append(el('h1',lesson.title),el('p',`${speakers.join(' · ')} · ${records.length} 句`,'chat-subtitle'));
  const art=el('div',undefined,'chat-cover');art.id='chat-cover';art.append(sceneArtwork(lesson,'lesson'));
  header.append(scenePortraits(lesson),heading,sceneSaveButton(lesson));
  const settings=el('div',undefined,'chat-settings'),label=el('label','扮演角色'),select=el('select');select.id='chat-role';label.htmlFor=select.id;
  for(const name of speakers){const option=el('option',name);option.value=name;select.append(option);}select.value=speakers[1]||speakers[0];
  settings.append(label,select,el('span','点字听音 · 随时跟读','chat-help'));
  const transcript=el('section',undefined,'chat-transcript');transcript.setAttribute('aria-label',`${lesson.title}对话`);
  const divider=el('div',undefined,'chat-date');divider.append(el('span','情景对话'));transcript.append(divider);
  const practiceHost=el('div',undefined,'chat-practice'),summary=reviewSummary(records),messages=[];
  const onVisit=record=>progress.visit(id,record.id);
  for(const [index,record] of records.entries()){
    const message=chatMessage(record,summary,{role:select.value,onVisit,eager:index<2,onPractice:record=>{
      onVisit(record);mountPractice(record,{parent:practiceHost});
      const close=button('关闭跟读',()=>{cleanupPractice();cleanupPractice=()=>{};stopSound();$('practice')?.remove();message.element.querySelector('.text-button')?.focus();},'text-button practice-close');
      $('practice').prepend(close);
    }});messages.push(message);transcript.append(message.element);
  }
  select.addEventListener('change',()=>{stopSound();pausePractice();for(const message of messages)message.setRole(select.value);});
  const note=el('div',undefined,'chat-review');note.append(reviewNotice(records));
  shell.append(header,settings,art,transcript,practiceHost,note);layout.append(shell);host.append(layout);
  const requested=new URL(location.href).searchParams.get('line'),last=lesson.line_ids.includes(requested)?requested:null;
  if(last)requestAnimationFrame(()=>{if(!shell.isConnected)return;const target=$(`line-${last}`);target?.scrollIntoView({block:'start'});target?.classList.add('resumed-line');});
}
function savedScenes(){
  const section=el('section',undefined,'saved-scenes');section.setAttribute('aria-label','收藏的场景');
  function render(){
    section.replaceChildren(el('h2','收藏的场景'));
    let ids;try{ids=sceneFavorites?.read()||new Set();}catch{section.append(el('p','场景收藏暂时无法读取。'));return;}
    const lessons=data.lessons.filter(x=>ids.has(x.id));
    if(!lessons.length){section.append(el('p','还没有收藏场景。可在场景页点“收藏场景”。','muted'));return;}
    for(const lesson of lessons){const row=el('div',undefined,'saved-scene-row'),a=link('',lessonHref(lesson,progress.getSceneProgress(lesson.id).last),'saved-scene-link');a.append(sceneArtwork(lesson,'sidebar'),el('strong',lesson.title));row.append(a,sceneSaveButton(lesson,{onChange:render}));section.append(row);}
  }
  render();return section;
}
function vocabulary(savedOnly=false){
  title(savedOnly?'我的收藏':'分类词汇',savedOnly?'收藏保存在当前浏览器；歌曲生词本保持独立。':'按主题整理的常用词，点 ▶ 听发音。');
  if(savedOnly){host.append(savedScenes(),el('h2','收藏的词句','saved-reading-heading'));}
  const notice=el('div');host.append(notice);
  const search=el('input');search.type='search';search.className='vocabulary-search';search.placeholder='查找词语、粤拼或含义';search.setAttribute('aria-label','搜索词汇');host.append(search);
  const query=readVocabularyQuery(location.href),queryTab=new URL(location.href).searchParams.get('tab');
  let category=(!queryTab||queryTab===(savedOnly?'saved':'vocab'))?query.category:'',openId=null,timer;
  search.value=(!queryTab||queryTab===(savedOnly?'saved':'vocab'))?query.query:'';
  const categories=data.categories.filter(x=>x.kind==='vocabulary');if(!categories.some(x=>x.id===category))category='';
  const chips=el('div',undefined,'category-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label','词汇分类');
  const count=el('p','','result-count');count.setAttribute('role','status');const list=el('div',undefined,'vocabulary-list');
  host.append(chips,count,list);
  let expanded=null;
  function pool(){let saved=new Set();try{saved=favorites?.read()||saved;}catch{status('收藏读取失败，原数据未覆盖。');}return savedOnly?[...data.vocabulary,...data.dialogue_lines,...data.jyutping_syllables].filter(x=>saved.has(x.id)):data.vocabulary;}
  function update(){
    const records=pool(),items=records.filter(x=>(!category||x.category_id===category)&&matchesVocabulary(x,search.value,simplify)),summary=reviewSummary(items);
    history.replaceState(null,'',vocabularyURL(location.href,category,search.value,savedOnly));
    notice.replaceChildren(reviewNotice(items));count.textContent=savedOnly?`共 ${items.length} 项收藏`:`共 ${items.length} 个词`;
    chips.replaceChildren();for(const c of [{id:'',title:'全部'},...categories]){
      const n=records.filter(x=>!c.id||x.category_id===c.id).length;if(savedOnly&&c.id&&!n)continue;
      const b=button('',()=>{category=c.id;openId=null;update();},'category-chip');b.append(el('span',c.title),el('small',String(n)));b.setAttribute('aria-pressed',String(category===c.id));b.dataset.category=c.id;chips.append(b);
    }
    list.replaceChildren();expanded=null;
    if(!items.length){list.append(el('p','没有符合的词。','empty-state'));return;}
    // Group by category, with at most 50 rows per render section; avoid one giant card grid.
    const groups=new Map();for(const item of items){const key=item.category_id||'saved-expressions';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    for(const [key,group] of groups)for(let offset=0;offset<group.length;offset+=50){
      const section=el('section',undefined,'vocabulary-segment');section.setAttribute('aria-label',categories.find(x=>x.id===key)?.title||'收藏表达');
      for(const record of group.slice(offset,offset+50)){
        const row=el('article',undefined,'vocabulary-row'),main=el('div',undefined,'vocabulary-main'),panel=el('div',undefined,'vocabulary-expanded');panel.id=`expanded-${record.id}`;panel.hidden=true;
        const toggle=button('',()=>{
          const opening=toggle.getAttribute('aria-expanded')!=='true';
          if(expanded){expanded.panel.hidden=true;expanded.button.setAttribute('aria-expanded','false');}
          panel.hidden=!opening;toggle.setAttribute('aria-expanded',String(opening));expanded=opening?{panel,button:toggle}:null;openId=opening?record.id:null;
        },'vocabulary-toggle');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-label',`展开${record.text}，${record.jyutping}`);
        if(record.color){const dot=el('span',undefined,'swatch');dot.style.background=record.color;dot.setAttribute('aria-hidden','true');toggle.append(dot);}
        toggle.append(units(record,{interactive:false}),el('span',vocabularyGloss(record,simplify),'vocabulary-gloss'),reviewDot(record,summary));
        const play=button('▶',()=>playReference(record.text),'play-button');play.setAttribute('aria-label',`听${record.text}`);
        main.append(toggle,play,saveButton(record));panel.append(button('跟读 · 比较文字',()=>mountPractice(record)));
        row.append(main,panel);section.append(row);
        if(openId===record.id){panel.hidden=false;toggle.setAttribute('aria-expanded','true');expanded={panel,button:toggle};}
      }
      list.append(section);
    }
  }
  search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{openId=null;update();},150);});cleanupView=()=>clearTimeout(timer);update();
}
function svgElement(name,attrs={},text){const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
function miniContour(tone){const y=n=>22-(n-1)*5;const svg=svgElement('svg',{viewBox:'0 0 40 24',width:40,height:24,'aria-hidden':'true'});svg.append(svgElement('path',{d:`M5 ${y(tone.contour[0])} L35 ${y(tone.contour[1])}`,class:'mini-curve'}));return svg;}
function jyutping(){
  title('粤拼与六声','粤拼 = 声母 + 韵母 + 声调数字。例如 si1 = s + i + 第 1 声。');
  host.append(el('p','音高图为教学近似示意，非录音测量结果。','view-note'),reviewNotice(data.jyutping_syllables));
  const tones=data.jyutping_syllables.filter(x=>x.kind==='tone');let selected=tones[0];
  const selector=el('div',undefined,'tone-buttons'),panel=el('section',undefined,'tone-panel'),heading=el('h2'),caption=el('p','','muted'),chart=el('div'),actions=el('div',undefined,'actions'),examples=el('div',undefined,'tone-examples');
  const sequence=createSequence({play:tone=>speaker.speak(tone.text),stopAudio:()=>speaker.stop(),onSelect:show,onState:running=>{six.textContent=running?'■ 停止':'▶ 六声连听';six.setAttribute('aria-pressed',String(running));}});
  const six=button('▶ 六声连听',()=>{if(sequence.running)sequence.stop();else{pausePractice();void sequence.start(tones);}},'primary');six.setAttribute('aria-pressed','false');stopSequence=()=>sequence.stop();
  actions.append(six,button('练习这一声',()=>mountPractice(selected)));panel.append(heading,caption,chart,actions,examples);
  function show(tone){
    selected=tone;panel.style.setProperty('--tone-color',`var(--tone-${tone.tone})`);
    for(const b of selector.children)b.setAttribute('aria-pressed',String(b.dataset.tone===tone.id));
    heading.textContent=`${tone.text} ${tone.jyutping} · ${tone.tone_name}（第 ${tone.tone} 声）`;caption.textContent=`${tone.contour.join(' → ')} · 其余五声以浅色叠在后面，方便对比`;
    const svg=svgElement('svg',{viewBox:'0 0 600 220',class:'tone-graph',role:'img','aria-label':`第${tone.tone}声音高走势`}),y=n=>190-(n-1)*38;
    for(let n=1;n<=5;n++){svg.append(svgElement('text',{x:40,y:y(n)+5,'text-anchor':'middle',class:'axis-label'},String(n)));if(n%2)svg.append(svgElement('path',{d:`M70 ${y(n)} H570`,class:'grid-line'}));}
    for(const other of tones.filter(x=>x!==tone)){const path=svgElement('path',{d:`M110 ${y(other.contour[0])} L530 ${y(other.contour[1])}`,class:'tone-background'});path.style.stroke=`var(--tone-${other.tone})`;svg.append(path);}
    svg.append(svgElement('path',{d:`M110 ${y(tone.contour[0])} L530 ${y(tone.contour[1])}`,class:'tone-selected',pathLength:1}),svgElement('circle',{cx:110,cy:y(tone.contour[0]),r:7,class:'tone-start'}),svgElement('circle',{cx:530,cy:y(tone.contour[1]),r:9,class:'tone-end'}));chart.replaceChildren(svg);
    const available=[tone,...data.jyutping_syllables,...data.vocabulary.filter(x=>x.units.length===1)];const seen=new Set(),samples=available.filter(x=>Number(x.jyutping.at(-1))===tone.tone&&!seen.has(x.jyutping)&&seen.add(x.jyutping)).slice(0,3);
    examples.replaceChildren();for(const sample of samples){const b=button('',()=>playReference(sample.text),'example-button');b.append(el('span','▶','play-glyph'),el('span',sample.text),el('small',sample.jyutping));b.setAttribute('aria-label',`听${sample.text} ${sample.jyutping}`);examples.append(b);}
  }
  for(const tone of tones){const b=button('',()=>{sequence.stop();show(tone);playReference(tone.text);});b.dataset.tone=tone.id;b.style.setProperty('--tone-color',`var(--tone-${tone.tone})`);b.append(miniContour(tone),el('strong',tone.text),el('span',`${tone.jyutping} · ${tone.tone_name}`));selector.append(b);}
  host.append(selector,panel);show(selected);
  host.append(el('p','入声以 -p、-t、-k 收尾，声调仍记为 1、3、6，不另外使用 7、8、9。实际说话的音高会因语境变化。','view-note'));
  const initials=data.jyutping_syllables.filter(x=>x.kind==='initial');host.append(el('h2',`${initials.length} 个声母`,'section-title'));
  for(const [name,letters] of INITIAL_GROUPS){const group=el('section',undefined,'initial-group');group.append(el('h3',name));const buttons=el('div',undefined,'syllable-grid');for(const letter of letters){const record=initials.find(x=>x.initial===letter);if(!record)continue;const b=button('',()=>playReference(record.text));b.append(el('strong',letter),el('span',record.text),el('small',record.jyutping));b.setAttribute('aria-label',`听声母 ${letter} 的示例字 ${record.text}`);buttons.append(b);}group.append(buttons);host.append(group);}
  const finals=data.jyutping_syllables.filter(x=>x.kind==='final'),details=el('details',undefined,'finals-section');details.append(el('summary',`${finals.length} 个常用韵母与鼻音示例`));const grid=el('div',undefined,'syllable-grid');for(const item of finals){const b=button('',()=>mountPractice(item));b.append(el('strong',item.final),el('span',item.text),el('small',item.jyutping));grid.append(b);}details.append(grid);host.append(details,el('p','声母、韵母使用完整示例字，不将孤立字母的合成音作为标准发音。零声母不另写字母。','view-note'));
}
function sourcePage(){
  title('来源与许可','内容来源、版本与授权记录。第三方音频未复制或重新托管。');
  const list=el('div',undefined,'source-list');for(const s of sources){const card=el('article');card.append(el('h2',s.id),el('p',s.license),el('code',s.revision||'版本未核实，不导入'),el('p',s.conditions));if(s.url.startsWith('https://'))card.append(link('查看原始来源',s.url));if(s.licensePath)card.append(document.createTextNode(' · '),link('完整许可证',s.licensePath));list.append(card);}host.append(list);
}
function route(){
  cleanupView();cleanupView=()=>{};cleanupPractice();cleanupPractice=()=>{};stopSound();stopSequence=()=>{};host.replaceChildren();
  const params=new URL(location.href).searchParams,view=location.hash.slice(1)||({vocab:'vocabulary',saved:'saved'}[params.get('tab')]||'scenarios');
  document.body.classList.toggle('is-chat-view',view.startsWith('lesson/'));
  document.body.classList.toggle('is-scenarios-view',view==='scenarios');
  const active=view.startsWith('lesson/')?'scenarios':view;
  for(const a of document.querySelectorAll('.learning-tabs a')){const selected=a.hash.slice(1)===active;a.setAttribute('aria-selected',String(selected));a.tabIndex=selected?0:-1;}
  const selectedTab=document.querySelector('.learning-tabs [aria-selected=true]');
  if(selectedTab){const tabs=selectedTab.parentElement,tabRect=selectedTab.getBoundingClientRect(),tabsRect=tabs.getBoundingClientRect();if(tabRect.left<tabsRect.left)tabs.scrollLeft+=tabRect.left-tabsRect.left;else if(tabRect.right>tabsRect.right)tabs.scrollLeft+=tabRect.right-tabsRect.right;}
  if(['scenarios','vocabulary','jyutping'].includes(active)){host.setAttribute('role','tabpanel');host.setAttribute('aria-labelledby',`tab-${active}`);}else{host.setAttribute('role','region');host.removeAttribute('aria-labelledby');host.setAttribute('aria-label',view==='saved'?'我的收藏':'来源与许可');document.querySelector('.learning-tabs a').tabIndex=0;}
  const url=new URL(location.href);if(!['vocabulary','saved'].includes(view)){for(const key of ['tab','cat','q'])url.searchParams.delete(key);}url.searchParams.delete('practice');if(!view.startsWith('lesson/'))url.searchParams.delete('line');history.replaceState(null,'',url);
  if(view.startsWith('lesson/'))lesson(view.slice(7));else if(view==='vocabulary')vocabulary();else if(view==='saved')vocabulary(true);else if(view==='jyutping')jyutping();else if(view==='sources')sourcePage();else scenarios();
  if(!view.startsWith('lesson/')||!params.get('line'))window.scrollTo({top:0,behavior:'instant'});
}
document.querySelector('.learning-tabs').addEventListener('keydown',event=>{
  const tabs=[...document.querySelectorAll('.learning-tabs a')],index=tabs.indexOf(document.activeElement);if(index<0)return;
  let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;
  event.preventDefault();tabs[next].focus();tabs[next].click();
});
window.addEventListener('hashchange',()=>{if(data)route();});
window.addEventListener('popstate',()=>{if(data)route();});
window.addEventListener('pagehide',()=>{cleanupView();cleanupPractice();stopSound();});
window.addEventListener('pageshow',event=>{if(event.persisted&&data)route();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pausePractice();stopSound();}});
async function load(){
  const get=async path=>{const response=await fetch(path);if(!response.ok)throw Error('课程文件读取失败');return response.json();};
  try{
    [data,sources]=await Promise.all([get('./data/content.json'),get('./data/sources.json')]);if(validateContent(data,sources).length)throw Error('课程数据校验失败');
    progress=createSceneProgress(storage,data.lessons,message=>status(message));route();
  }catch(error){data=null;host.replaceChildren(el('h1','暂时无法读取课程'),el('p',error.message),button('重新加载',()=>void load()));}
}
void load();
