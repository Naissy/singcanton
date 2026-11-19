import {INITIAL_GROUPS} from './presentation.mjs';

// The LSHK inventory, including a and oet (added in 2018).
export const FINAL_ROWS = [
  ['aa', ['aa','aai','aau','aam','aan','aang','aap','aat','aak']],
  ['a', ['a','ai','au','am','an','ang','ap','at','ak']],
  ['i', ['i','','iu','im','in','ing','ip','it','ik']],
  ['u', ['u','ui','','um','un','ung','up','ut','uk']],
  ['e', ['e','ei','eu','em','en','eng','ep','et','ek']],
  ['o', ['o','oi','ou','','on','ong','','ot','ok']],
  ['yu', ['yu','','','','yun','','','yut','']],
  ['oe', ['oe','','','','','oeng','','oet','oek']],
  ['eo', ['', 'eoi', '', '', 'eon', '', '', 'eot', '']],
];
export const ENDINGS = ['无韵尾','-i','-u','-m','-n','-ng','-p','-t','-k'];
export function matchesJyutpingAnswer(answer, expected) {
  return answer.trim().toLowerCase().replace(/\s+/g,'') === expected;
}

export function createJyutpingGuide({document, syllables, renderUnits, onPlay, onPractice}) {
  const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
  const button=(text,action,className)=>{const node=el('button',text,className);node.type='button';node.addEventListener('click',action);return node;};
  const root=el('div',undefined,'jp-guide'),nav=el('nav',undefined,'jp-index'),article=el('div',undefined,'jp-article');
  nav.setAttribute('aria-label','粤拼课堂目录');nav.append(el('p','在这一页','jp-index-label'));root.append(nav,article);
  let chapter=0;
  function section(id,title,note){
    const section=el('section',undefined,'jp-section');section.id='jp-'+id;
    const heading=el('h2');heading.tabIndex=-1;heading.append(el('span',String(++chapter).padStart(2,'0'),'jp-section-number'),document.createTextNode(title));
    section.append(heading);if(note)section.append(el('p',note,'jp-section-note'));
    nav.append(button(title,()=>{section.scrollIntoView({block:'start',behavior:'instant'});heading.focus({preventScroll:true});}));article.append(section);return section;
  }
  function sample(record,label){
    const node=button('',()=>onPlay(record.text),'jp-sample');
    if(label)node.append(el('strong',label,'jp-symbol'));
    node.append(renderUnits(record,{interactive:false,compact:true}));node.setAttribute('aria-label',`听${record.text} ${record.jyutping}的设备粤语参考音`);return node;
  }
  const finals=new Map(syllables.filter(x=>x.kind==='final').map(x=>[x.final,x]));
  const intro=section('start','先读懂一个音节','把拼写拆开看，再把声音连起来。');
  const formula=el('div',undefined,'jp-formula');
  for(const [part,label] of [['h','声母'],['oeng','韵母'],['1','声调']]){const item=el('div');item.append(el('strong',part),el('span',label));formula.append(item);}
  formula.append(sample(finals.get('oeng')));intro.append(formula,el('p','声调数字写在音节末尾。没有声母时，直接从韵母开始拼。','jp-section-note'));

  const initials=section('initials','声母表','按发音部位分组，点例字听完整音节。');
  const initialTable=el('table',undefined,'jp-initial-table');initialTable.append(el('caption','19 个声母 · 分组与例字'));
  const initialBody=el('tbody');initialTable.append(initialBody);
  for(const [name,letters] of INITIAL_GROUPS){
    const tr=el('tr'),th=el('th',name),td=el('td'),items=el('div',undefined,'jp-initial-items');th.scope='row';
    for(const letter of letters){const record=syllables.find(x=>x.kind==='initial'&&x.initial===letter);if(record)items.append(sample(record,letter));}
    td.append(items);tr.append(th,td);initialBody.append(tr);
  }
  initials.append(initialTable);

  const vowels=section('finals','韵母拼合表','纵向找韵腹，横向找韵尾。点带例字的格子听音，其余格展示拼写；空格表示不组合。');
  const table=el('table',undefined,'jp-final-table');table.append(el('caption','韵腹 × 韵尾'));
  const head=el('thead'),header=el('tr');for(const text of ['韵腹',...ENDINGS]){const th=el('th',text);th.scope='col';header.append(th);}head.append(header);table.append(head);
  const body=el('tbody');table.append(body);
  for(const [nucleus,spellings] of FINAL_ROWS){
    const tr=el('tr'),th=el('th',nucleus);th.scope='row';tr.append(th);
    spellings.forEach((spelling,index)=>{
      const td=el('td');td.dataset.ending=ENDINGS[index];
      if(spelling){td.dataset.final=spelling;const record=finals.get(spelling);td.append(record?sample(record,spelling):el('span',spelling,'jp-symbol jp-no-example'));}
      else{td.className='jp-empty';td.append(el('span','—'));td.setAttribute('aria-label','不组合');}
      tr.append(td);
    });body.append(tr);
  }
  const nasals=el('div',undefined,'jp-nasals');nasals.append(el('span','鼻音也可以独立成节'));for(const final of ['m','ng'])nasals.append(sample(finals.get(final),final));
  vowels.append(table,nasals,el('p','a、oet 于 2018 年补入方案。表格展示拼写组合；部分组合较少见。','jp-section-note'));
  const follow=el('div',undefined,'jp-follow'),followLabel=el('label','选择例字跟读'),select=el('select');select.setAttribute('aria-label','选择韵母例字跟读');
  for(const [final,record] of finals){const option=el('option',`${final} · ${record.text} ${record.jyutping}`);option.value=final;select.append(option);}
  followLabel.append(select);follow.append(followLabel,button('开始跟读',()=>onPractice(finals.get(select.value))));vowels.append(follow);

  const tones=section('tones','六声与入声','跟着同一组例字听音，再比较六条音高线。');
  const contrast=section('contrast','容易混淆的地方','先分清字母写法，再比较发音。');
  const pairs=[
    ['j / yu','j 是声母，yu 是韵母。',[syllables.find(x=>x.kind==='initial'&&x.initial==='j'),finals.get('yu')]],
    ['aa / a','aa 和 a 是不同韵腹，不只是多写一个字母。',[finals.get('aa'),finals.get('am')]],
    ['oe / eo','留意字母顺序，也留意元音差别。',[finals.get('oek'),finals.get('eot')]],
    ['-m / -n / -ng','三种鼻音韵尾要分开听。',[finals.get('am'),finals.get('an'),finals.get('aang')]],
    ['-p / -t / -k','这些是入声韵尾，声调仍用 1、3、6。',[finals.get('ap'),finals.get('at'),finals.get('ak')]],
  ];
  for(const [label,note,records] of pairs){const row=el('div',undefined,'jp-contrast-row'),copy=el('div'),examples=el('div',undefined,'jp-comparison');copy.append(el('h3',label),el('p',note));for(const record of records)examples.append(sample(record));row.append(copy,examples);contrast.append(row);}

  const practice=section('practice','试着拼一拼','把声母、韵母和声调合起来，输入完整粤拼。');
  for(const final of ['oeng','yu','ap']){
    const record=finals.get(final),form=el('form',undefined,'jp-exercise'),label=el('label',undefined,'jp-question');
    label.append(el('span',`${record.text} · ${record.initial} + ${record.final} + ${record.jyutping.at(-1)}`));
    const input=el('input');input.type='text';input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','none');input.placeholder='输入粤拼，如 si1';input.setAttribute('aria-label',`填写${record.text}的粤拼`);label.append(input);
    const submit=el('button','检查');submit.type='submit';const result=el('p','','jp-answer');result.setAttribute('role','status');
    form.addEventListener('submit',event=>{event.preventDefault();const correct=matchesJyutpingAnswer(input.value,record.jyutping);result.textContent=!input.value.trim()?'先填入一个音节。':correct?'拼对了！':'再试一次：按提示连写字母，最后加声调数字。';result.dataset.correct=String(correct);});
    const answer=el('details',undefined,'jp-solution');answer.append(el('summary','看答案'),sample(record));form.append(label,submit,result,answer);practice.append(form);
  }
  const sources=el('footer',undefined,'jp-sources');sources.append(el('h3','资料参考'));
  for(const [title,url] of [['粵拼方案 · jyutping.org','https://jyutping.org/jyutping/'],['一文掌握粵拼 · jyutping.org','https://jyutping.org/learn/'],['香港语言学学会 · 粤拼方案','https://lshk.org/jyutping-scheme/']]){const a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';sources.append(a);}
  sources.append(el('p','本站重新编排讲解与练习；点读沿用课堂的设备粤语参考音。'));article.append(sources);
  return {root,tones};
}
