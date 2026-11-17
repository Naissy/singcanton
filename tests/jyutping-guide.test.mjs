import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FINAL_ROWS,ENDINGS,matchesJyutpingAnswer} from '../web/learn/jyutping-guide.mjs';

test('finals table contains each existing example and puts codas in the correct columns',async()=>{
  const data=JSON.parse(await readFile(new URL('../web/learn/data/content.json',import.meta.url)));
  const all=FINAL_ROWS.flatMap(([,finals])=>finals).filter(Boolean);
  assert.equal(new Set(all).size,all.length);
  for(const record of data.jyutping_syllables.filter(x=>x.kind==='final'&&!['m','ng'].includes(x.final)))assert.ok(all.includes(record.final),record.final);
  for(const [nucleus,finals] of FINAL_ROWS){
    assert.equal(finals.length,ENDINGS.length);
    finals.forEach((final,index)=>{if(final)assert.equal(final,nucleus+(index?ENDINGS[index].slice(1):''));});
  }
  assert.ok(all.includes('a'));assert.ok(all.includes('oet'));
  assert.equal(FINAL_ROWS.find(([nucleus])=>nucleus==='eo')[1][1],'eoi');
  assert.equal(FINAL_ROWS.find(([nucleus])=>nucleus==='eo')[1][0],'');
});

test('spelling exercises accept case and spacing but require the correct tone and spelling',()=>{
  for(const answer of ['hoeng1',' HOENG1 ','h oeng 1'])assert.equal(matchesJyutpingAnswer(answer,'hoeng1'),true);
  for(const answer of ['','hoeng','hoeng2','heong1','hoeng¹','hoeng1!'])assert.equal(matchesJyutpingAnswer(answer,'hoeng1'),false);
});
