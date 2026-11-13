import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {createToneAnnotation} from '../web/learn/tone-annotation.mjs';

class Element {
  constructor(tag) {
    this.tagName=tag;this.children=[];this.attributes={};this.dataset={};this.styles={};this.events={};this.className='';this.text='';
    this.style={setProperty:(name,value)=>{this.styles[name]=value;}};
    this.classList={add:name=>{this.className+=' '+name;}};
  }
  set textContent(value){this.text=value;this.children=[];}
  get textContent(){return this.text+this.children.map(child=>child.textContent).join('');}
  append(...children){this.children.push(...children);}
  setAttribute(name,value){this.attributes[name]=value;}
  addEventListener(name,handler){this.events[name]=handler;}
}
const document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),createTextNode:text=>({textContent:text})};
function find(root,tag){return [root,...(root.children||[]).flatMap(child=>find(child,tag))].filter(node=>node.tagName===tag);}
function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function button(text,action,className){const node=el('button',text,className);node.addEventListener('click',action);return node;}
const app=await readFile(new URL('../web/learn/app.mjs',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function units('),app.indexOf('function saveButton('));
const played=[],visited=[];
const units=runInNewContext(source+';units',{document,el,button,createToneAnnotation,progress:{visit:(...args)=>visited.push(args)},playReference:text=>played.push(text)});

test('six tones keep their readings and distinct pitch contours',()=>{
  const paths=['M14 6 L46 6','M14 20 L46 6','M14 20 L46 20','M14 27 L46 34','M14 27 L46 20','M14 27 L46 27'];
  for(let tone=1;tone<=6;tone++){
    const rt=createToneAnnotation(document,`si${tone}`);
    assert.equal(rt.textContent,`si${tone}`);
    assert.equal(find(rt,'sup')[0].textContent,String(tone));
    assert.equal(find(rt,'path')[0].attributes.d,paths[tone-1]);
    assert.equal(rt.styles['--tone-color'],`var(--tone-${tone})`);
    assert.equal(find(rt,'svg')[0].attributes['aria-hidden'],'true');
  }
});

test('checked syllables have short contours and source review flags stay visible',()=>{
  for(const [reading,path] of [['jat1','M22 6 L38 6'],['sik3','M22 20 L38 20'],['sap6','M22 27 L38 27'],['jyut2','M22 20 L38 6']]){
    const rt=createToneAnnotation(document,reading,{flagged:true});
    assert.equal(rt.textContent,reading+'*');assert.equal(find(rt,'path')[0].attributes.d,path);
  }
  for(const reading of ['', '待校订', 'si7']){
    const rt=createToneAnnotation(document,reading);assert.equal(rt.textContent,reading);assert.equal(find(rt,'svg').length,0);
  }
});

test('all classroom dialogue and vocabulary use annotated units without changing source readings',async()=>{
  const content=JSON.parse(await readFile(new URL('../web/learn/data/content.json',import.meta.url)));
  const records=[...content.dialogue_lines,...content.vocabulary];
  const original=JSON.stringify(records);
  for(const record of records){
    for(const interactive of [true,false]){
      const row=units(record,{interactive,compact:!interactive});
      const spoken=record.units.filter(unit=>unit.jyutping);
      assert.equal(find(row,'svg').length,spoken.length,record.id);
      assert.equal(find(row,'sup').length,spoken.length,record.id);
      assert.equal(find(row,'button').length,interactive?spoken.length:0,record.id);
      assert.deepEqual(find(row,'rt').map(rt=>rt.textContent),record.units.flatMap((unit,index)=>unit.jyutping?[unit.jyutping+(record.review.issues?.some(issue=>issue.index===index)?'*':'')]:[]));
      assert.equal(row.className,interactive?'units':'units compact-units');
    }
  }
  assert.equal(JSON.stringify(records),original);
});

test('annotated character buttons retain pronunciation and lesson progress actions',()=>{
  played.length=0;visited.length=0;
  const row=units({id:'greeting-1',lesson_id:'greeting',review:{},units:[{character:'你',jyutping:'nei5'},{character:'好',jyutping:'hou2'},{character:'！',jyutping:''}]});
  const buttons=find(row,'button');buttons[0].events.click();buttons[1].events.click();
  assert.deepEqual(played,['你','好']);assert.deepEqual(visited,[['greeting','greeting-1'],['greeting','greeting-1']]);
  assert.equal(buttons[0].attributes['aria-label'],'你，nei5，播放设备粤语');
  assert.equal(row.children.at(-1).textContent,'！');
});

test('classroom contours and tone numbers share the song palette',async()=>{
  const [course,song]=await Promise.all(['../web/learn/learning.css','../web/song/learning-typography.css'].map(path=>readFile(new URL(path,import.meta.url),'utf8')));
  const colors=[];
  for(let tone=1;tone<=6;tone++){
    const color=course.match(new RegExp(`--tone-${tone}:([^;]+)`))[1];colors.push(color);
    assert.equal(color,song.match(new RegExp(`--lyric-tone-${tone}:([^;]+)`))[1]);
  }
  assert.equal(new Set(colors).size,6);
  for(const selector of ['course-tone-line','course-tone-number'])assert.match(course,new RegExp(`\\.${selector}\\{[^}]*color:var\\(--tone-color\\)`));
});
