import {applySeo, BRAND, escape as e, ORIGIN} from './seo-meta.mjs';
import {author, cleanId, describe, guideLinks, link, repo, songPath} from './seo-discovery.mjs';

const hub='/learn/conversations/';
const scene=id=>hub+cleanId(id)+'/';
const action=(href,text)=>`<a class="sc-action" href="${e(href)}">${e(text)} <span aria-hidden="true">→</span></a>`;
const practice=(lesson,id)=>`/learn/${id?'?line='+encodeURIComponent(id):''}#lesson/${cleanId(lesson)}`;
const sourceNote=`<p class="sc-note">对话选自 ${link(author,'Jeremy Lee 的粤语语料')}（© 2026 Jeremy Lee，${link('/learn/licenses/cantonese-learner-v2.txt','MIT 许可')}）。粤拼为自动标注，仍待人工校对。课堂使用设备的粤语语音，效果因设备而异。</p>`;
const imagePath=(id,width)=>`/learn/images/scenes/clear-blocks-v1/${width}/${cleanId(id)}.webp`;
const root=['/learn/','粤语课堂'];
function render({url,title,name,description,kind,content,parents=[root],image,alt,english=false,extra={}}) {
  const language=english?'en':'zh-Hans';
  const meta=describe({url:ORIGIN+url,title:title+' · '+BRAND,description,language},{
    name,parents,image,alt,languages:english?['en','yue']:['zh-Hans','zh-Hant','yue','en'],
    type:kind?['WebPage','LearningResource']:'CollectionPage',learningType:kind,extra
  });
  const crumbs=parents.map(([href,label])=>link(href,label)).join(' / ');
  const html=`<!doctype html>
<html lang="${language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="icon" href="/favicon.png">
  <link rel="stylesheet" href="/seo-guides.css">
</head>
<body class="sc-guide">
  <header><a class="sc-logo" href="/songs/"><img src="/favicon.png" alt="" width="34" height="34">${BRAND}</a>
    <a href="/learn/">${english?'Practice in the classroom':'进入互动课堂'} ↗</a></header>
  <main>
    <nav class="sc-breadcrumb" aria-label="${english?'Navigation':'当前位置'}">${crumbs} / <span aria-current="page">${e(name)}</span></nav>
    ${content}
  </main>
  <footer>
    <nav class="sc-paths" aria-label="${english?'Explore':'继续学习'}">${link('/songs/','粤语歌曲库')} ${guideLinks()}</nav>
    <p>${link('/about/#contact',english?'Corrections and contact':'勘误与联系')} · ${link('/credits/',english?'Credits':'来源与致谢')} · ${link(repo,'GitHub')}</p>
  </footer>
</body>
</html>
`;
  return applySeo(html,url.slice(1)+'index.html',meta);
}

function lessonPage(lesson,group,records,next,hasImage) {
  const {id,title}=lesson;
  const first=records[0];
  const description=`「${first.text}」在「${title}」场景里怎样接话？跟读这段 ${records.length} 句的香港粤语对话，对照粤拼、中文释义和英文翻译。`;
  const image=hasImage?imagePath(id,960):undefined;
  const art=image?`<img src="${image}" srcset="${imagePath(id,480)} 480w, ${image} 960w" sizes="(max-width:680px) 96vw, 360px" width="960" height="640" alt="${e(title)}场景插画">`:'';
  const lines=records.map((line,i)=>`<li id="${e(line.id)}">
    <div><span class="sc-speaker">${String(i+1).padStart(2,'0')} · ${e(line.speaker)}</span>
    <p class="sc-speech" lang="yue-Hant">${e(line.text)}</p>
    <p class="sc-reading" lang="yue-Latn">${e(line.jyutping)}</p>
    <details><summary>看释义与英文</summary><p lang="zh-Hant">${e(line.translation)}</p><p lang="en">${e(line.english)}</p></details></div>
    <a class="sc-listen" href="${e(practice(id,line.id))}" aria-label="进入课堂跟读第 ${i+1} 句">跟读 ↗</a></li>`).join('\n');
  return {
    url:scene(id),name:title,title:`${title}｜粤语日常对话、粤拼与听力跟读`,
    description,image,alt:title+'场景插画',kind:'粤语情景对话',
    parents:[root,[hub,'情景对话']],
    extra:{isBasedOn:author,creditText:'Dialogue © 2026 Jeremy Lee (MIT)'},
    content:`<section class="sc-hero"><div><p class="sc-label">${e(group.title)} · ${records.length} 句</p>
      <h1>${e(title)}</h1><p>先在课堂听一遍，再回来对照粤拼。试着接下一句，最后展开释义核对。</p>
      ${action(practice(id),'听对话，录音跟读')}</div>${art}</section>
      <h2>逐句读懂这段粤语</h2>
      <ol class="sc-lines">${lines}</ol>
      <p class="sc-next">${link(hub+'#'+group.id,'返回「'+group.title+'」') } ${next?link(scene(next.id),'下一课 · '+next.title+' →'):''}</p>
      ${sourceNote}`
  };
}

function directory(categories,lessons,lines) {
  const sections=categories.map(group=>{
    const rows=lessons.filter(lesson=>lesson.category_id===group.id);
    return `<section id="${cleanId(group.id)}"><h2>${e(group.title)}</h2><ul class="sc-index">${rows.map(lesson=>
      `<li><a href="${scene(lesson.id)}">${e(lesson.title)}<span>${lesson.line_ids.length} 句 ↗</span></a></li>`).join('')}</ul></section>`;
  }).join('\n');
  return {url:hub,name:'日常粤语情景对话',title:'香港粤语日常对话｜点餐、问路、购物与职场听力练习',
    description:`按场景练粤语听力和口语。${lessons.length} 段香港生活对话，包含粤拼、中文释义与英文翻译，可进入课堂逐句跟读。`,
    content:`<p class="sc-label">香港粤语 · 情景听力</p><h1>日常粤语情景对话</h1>
    <p>从点早餐、问路或约朋友开始。${lessons.length} 个场景共有 ${lines.length} 句对话。选一个场景看粤拼和翻译，点「跟读」就能进入对应的课堂。</p>
    <nav class="sc-paths" aria-label="选择话题">${categories.map(g=>link('#'+g.id,g.title)).join(' ')}</nav>
    ${sections}${sourceNote}`};
}

function vocabularyPage(data) {
  const groups=data.categories.filter(x=>x.kind==='vocabulary');
  return {url:'/learn/vocabulary/',name:'粤语常用词汇',kind:'词汇表',
    title:'粤语常用词汇与粤拼｜数字、时间、称呼与礼貌用语',
    description:'唔該和多謝有什么区别？按场合查香港常用粤语词汇、拼音与中文意思，再进入课堂听发音、练跟读。',
    content:`<h1>粤语常用词汇</h1><p>请人让路、帮忙，或感谢店员的服务，常说「唔該」（m4 goi1）。收到礼物或称赞时，常说「多謝」（do1 ze6）。</p>
    ${action('/learn/#vocabulary','进课堂听发音和收藏')}
    <nav class="sc-paths" aria-label="选择词类">${groups.map(g=>link('#'+g.id,g.title)).join(' ')}</nav>
    ${groups.map(g=>`<section id="${cleanId(g.id)}"><h2>${e(g.title)}</h2><dl class="sc-terms">${data.vocabulary.filter(v=>v.category_id===g.id).map(v=>
    `<div><dt lang="yue-Hant">${e(v.text)} <span class="sc-reading" lang="yue-Latn">${e(v.jyutping)}</span></dt><dd>${e(v.translation)}</dd></div>`).join('')}</dl></section>`).join('')}
    <p class="sc-note">词汇由粤唱粤识编排，读音和释义仍在校对中。数字或量词连用时，读法可能随语境改变。</p>`};
}

function tonesPage(data) {
  const tones=data.jyutping_syllables.filter(t=>t.kind==='tone').sort((a,b)=>a.tone-b.tone);
  const names=['高平','高升','中平','低降','低升','低平'];
  return {url:'/learn/jyutping/',name:'粤拼入门与六声',kind:'粤拼发音入门',
    title:'粤拼怎么读？Jyutping 声母、韵母和粤语六声例字',
    description:'用「詩、史、試、時、市、事」听懂粤语六声，学会拆读 nei5 hou2，认识粤拼数字、入声韵尾和常见的声调区别。',
    content:`<p class="sc-label">Jyutping · 发音入门</p><h1>粤拼里的数字怎么读？</h1>
    <p>粤拼（Jyutping）用音节末尾的数字表示声调。「你好」写作 <b>nei5 hou2</b>。先看 n 和 h 两个声母，再读 ei 和 ou 两个韵母，最后把两个音节分别读成第 5 声和第 2 声。</p>
    ${action('/learn/#jyutping','打开粤拼课堂听六声')}
    <h2>用同一个音节比较六个声调</h2>
    <dl class="sc-terms">${tones.map(t=>`<div><dt>${e(t.text)} <span class="sc-reading">${e(t.jyutping)}</span></dt><dd>第 ${t.tone} 声 · ${names[t.tone-1]}</dd></div>`).join('')}</dl>
    <h2>第 2 声和第 5 声有什么区别？</h2><p>两者都向上升。先听「史」和「市」，留意「史」的收尾通常比「市」高。录下来回听，比较自己两个字的收尾。</p>
    <h2>为什么有人说粤语有九声？</h2><p>传统的九声把以 -p、-t、-k 收尾的入声单独列出。粤拼按音高用 1、3、6 标注这些入声音节，例如「一」jat1、「八」baat3、「六」luk6。</p>
    <p>在 ${link('/learn/#jyutping','粤拼课堂')}查声母和韵母表，试着拼写带声调的音节，然后用 ${link('/learn/listening/','听力练习')}把单字连成一句。</p>`};
}

function listeningPage() {
  return {url:'/learn/listening/',name:'粤语听力练习',kind:'听力训练',
    title:'粤语听力怎么练？用粤语歌和香港生活对话练听力与跟读',
    description:'从粤语歌的一个字开始，练习不看字幕听一句、对照粤拼找出没听懂的地方，再用香港日常对话做听写和跟读。',
    content:`<p class="sc-label">听力 · 跟读 · 复述</p><h1>听得懂粤语歌，为什么还跟不上聊天？</h1>
    <p>旋律能帮你记住一句歌词，但聊天时同一个意思可能换了说法。把「喜欢」和「鍾意」放在一起听，试着抓住日常用的那个词。</p>
    <h2>第一遍，只听，不看字</h2><p>打开 ${link('/learn/#lesson/cha-chaan-teng','茶餐厅吃早餐')}，播放第一句时先移开视线。留意对方是在问人数，还是问你想吃什么？</p>
    <details><summary>听完再对答案</summary><p>「早晨，幾多位呀？」里「幾多位」问的是人数。一个人可以答「一個人，唔該。」</p></details>
    <h2>第二遍，找出没听出来的词</h2><p>打开 ${link(scene('cha-chaan-teng'),'逐句对照')}，找出「幾多位」对应的 gei2 do1 wai6，遮住中文释义再听一次。先把整句说顺，再录音比较。</p>
    <h2>第三遍，换一个场景</h2><p>在 ${link(songPath('hei-fun-nei'),'《喜欢你》')} 的「逐句学」里比较朗读和日常说法。再听 ${link(practice('birthday-dinner-plans','birthday-dinner-plans-5'),'朋友商量蛋糕口味')}，听出「鍾意」后面的味道了吗？</p>
    <p>想增加难度，可以听 ${link(scene('mtr'),'搭港铁问路')}，只记目的地和月台位置，再用自己的话复述。</p>
    ${action('/learn/#scenarios','选一段新的对话')}${sourceNote}`};
}

function englishPage() {
  return {url:'/learn/english/',name:'Learn Cantonese with songs',kind:'Cantonese listening practice',english:true,
    title:'Learn Cantonese with Cantopop lyrics, Jyutping and Hong Kong dialogues',
    description:'Tap a Jyutping syllable to hear a Cantonese word. Compare song lyrics with everyday speech, then practise Hong Kong conversations with English translations.',
    parents:[['/songs/','Song library']],
    content:`<p class="sc-label">Cantonese · 廣東話</p><h1>Learn Cantonese with songs and everyday conversations</h1>
    <p>SingCanton is a free way to practise Hong Kong Cantonese. The main controls are in Chinese. Use this short guide to get started on a phone or computer.</p>
    <h2>Hear one line of Cantopop</h2><p>Open ${link(songPath('hei-fun-nei'),'G.E.M.’s 喜欢你')}. Under 歌词 (lyrics), tap the letters above a character to hear its pronunciation. Tap the character for its meaning or ▶ for a spoken reading. These are pronunciation clips, not the original song recording.</p>
    <p>The numbers in ${link('/learn/jyutping/','Jyutping')} indicate tones. Try <b>nei5 hou2</b> (你好, hello). Under 逐句学 (line by line), compare a written phrase with how someone might say it in conversation.</p>
    <h2>Try ordering breakfast</h2><p>In ${link(scene('cha-chaan-teng'),'a Hong Kong café')}, listen for 幾多位呀？ (gei2 do1 wai6 aa3, “How many people?”). Expand 看释义与英文 for the English translation. Use 跟读 to jump to that line and practise it. The classroom uses your device’s Cantonese voice.</p>
    <p>${link(scene('mtr'),'Asking for directions on the MTR')} · ${link(scene('birthday-dinner-plans'),'Planning a birthday surprise')} · ${link(hub,'All conversations')}</p>
    <p>Bookmarks and progress stay in your current browser. Pronunciation notes are still being checked. ${link('/about/#contact','Send a correction')} with the page link and the word you heard.</p>
    ${action('/songs/','Explore the song library')}<p class="sc-note">Dialogue text © 2026 Jeremy Lee · ${link('/learn/licenses/cantonese-learner-v2.txt','MIT license')}</p>`};
}

export function publishGuides(data,exists,write) {
  const groups=data.categories.filter(c=>c.kind==='scenario');
  const rows=new Map(data.dialogue_lines.map(line=>[line.id,line]));
  const pages=[directory(groups,data.lessons,data.dialogue_lines),tonesPage(data),vocabularyPage(data)];
  const examples=['cha-chaan-teng','mtr','birthday-dinner-plans'];
  if (!examples.every(id=>data.lessons.some(l=>l.id===id)) || !exists('song/hei-fun-nei/index.html') ||
      !rows.has('birthday-dinner-plans-5') || !exists('learn/licenses/cantonese-learner-v2.txt')) {
    throw Error('A listening example or its license is missing. Update the guide before publishing.');
  }
  pages.push(listeningPage(),englishPage());
  for (const lesson of data.lessons) {
    const group=groups.find(g=>g.id===lesson.category_id);
    const siblings=data.lessons.filter(l=>l.category_id===lesson.category_id);
    const next=siblings.length>1?siblings[(siblings.indexOf(lesson)+1)%siblings.length]:null;
    const records=lesson.line_ids.map(id=>rows.get(id));
    if (!group || !records.length || records.some(line=>!line || line.lesson_id!==lesson.id)) throw Error('Invalid lesson: '+lesson.id);
    const image=[480,960].every(w=>exists(imagePath(lesson.id,w).slice(1)));
    pages.push(lessonPage(lesson,group,records,next,image));
  }
  const paths=new Set();
  for (const page of pages) {
    const file=page.url.slice(1)+'index.html';
    if (paths.has(file)) throw Error('Duplicate guide: '+file);
    paths.add(file);
    write(file,render(page));
  }
  return [...paths];
}
