import test from 'node:test';
import assert from 'node:assert/strict';
import {initCourseFontControls} from '../web/learn/font-control.mjs';

function fixture(storage) {
  const buttons=['sans','song'].map(font=>({
    dataset:{courseFontOption:font},attributes:{},events:{},
    setAttribute(name,value){this.attributes[name]=value;},
    addEventListener(name,handler){this.events[name]=handler;}
  }));
  const events={};
  const document={body:{dataset:{}},querySelectorAll:()=>buttons,defaultView:{addEventListener:(name,handler)=>{events[name]=handler;}}};
  initCourseFontControls(document,storage);
  return {document,buttons,events};
}

test('classroom restores the font selected on song pages',()=>{
  const calls=[];
  const {document,buttons}=fixture({getItem:key=>{calls.push(key);return 'song';}});
  assert.deepEqual(calls,['singcanton-lyric-font']);
  assert.equal(document.body.dataset.lyricFont,'song');
  assert.deepEqual(buttons.map(button=>button.attributes['aria-pressed']),['false','true']);
});

test('both controls update the shared page selection and persist it without touching other preferences',()=>{
  const values=new Map([['favorite','keep']]);
  const {document,buttons}=fixture({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
  for(const button of [buttons[1],buttons[0]]){
    button.events.click();
    assert.equal(document.body.dataset.lyricFont,button.dataset.courseFontOption);
    assert.equal(values.get('singcanton-lyric-font'),button.dataset.courseFontOption);
    assert.equal(button.attributes['aria-pressed'],'true');
    assert.equal(buttons.filter(item=>item.attributes['aria-pressed']==='true').length,1);
  }
  assert.equal(values.get('favorite'),'keep');
});

test('invalid or unavailable storage keeps font switching usable',()=>{
  for(const storage of [undefined,{getItem:()=>'<invalid>'},{getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}}]){
    const {document,buttons}=fixture(storage);
    assert.equal(document.body.dataset.lyricFont,'sans');
    buttons[1].events.click();assert.equal(document.body.dataset.lyricFont,'song');
    buttons[0].events.click();assert.equal(document.body.dataset.lyricFont,'sans');
  }
});

test('font changes in another song or classroom tab update all classroom text via the shared state',()=>{
  const {document,buttons,events}=fixture();
  events.storage({key:'singcanton-lyric-font',newValue:'song'});
  assert.equal(document.body.dataset.lyricFont,'song');assert.equal(buttons[1].attributes['aria-pressed'],'true');
  events.storage({key:'unrelated',newValue:'sans'});assert.equal(document.body.dataset.lyricFont,'song');
  events.storage({key:'singcanton-lyric-font',newValue:null});assert.equal(document.body.dataset.lyricFont,'sans');
});


test('legacy Kai selection migrates to the normal sans-serif font',()=>{
  const {document,buttons}=fixture({getItem:()=> 'kai'});
  assert.equal(document.body.dataset.lyricFont,'sans');
  assert.equal(buttons[0].attributes['aria-pressed'],'true');
});
