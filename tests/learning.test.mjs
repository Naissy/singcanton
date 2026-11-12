import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseSyllable,compareText,validateContent,createFavorites,alignUnits} from '../web/learn/core.mjs';
import {createRecorder} from '../web/learn/recorder.mjs';
import {createSpeaker} from '../web/learn/audio.mjs';
import {createHash} from 'node:crypto';
import {SCENE_IMAGES} from '../web/learn/scene-images.mjs';
import {applyReviews} from '../scripts/learning/review.mjs';
import {importConversations} from '../scripts/learning/import-conversations.mjs';
const content=JSON.parse(await readFile(new URL('../web/learn/data/content.json',import.meta.url)));
const sources=JSON.parse(await readFile(new URL('../web/learn/data/sources.json',import.meta.url)));
const clone=()=>structuredClone(content);

test('every lesson has both optimized, versioned WebP assets',async()=>{
  assert.deepEqual(Object.keys(SCENE_IMAGES).sort(),content.lessons.map(l=>l.id).sort());
  const manifest=JSON.parse(await readFile(new URL('../docs/scene-images-webp-manifest.json',import.meta.url)));
  let total=0;
  for(const asset of manifest.images){
    const image=SCENE_IMAGES[asset.id];assert.equal(image.width,960);assert.equal(image.height,640);assert.ok(image.alt.includes(asset.title));
    for(const variant of asset.variants){
      const path=variant.width===480?image.small:image.large;
      assert.match(path,/^\.\/images\/scenes\/clear-blocks-v1\/(480|960)\/[a-z0-9-]+\.webp$/);
      const bytes=await readFile(new URL('../web/learn/'+path,import.meta.url));
      assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
      assert.equal(createHash('sha256').update(bytes).digest('hex'),variant.sha256,asset.id);total+=bytes.length;
    }
  }
  assert.ok(total<5_000_000,'Both image sizes together stay under 5 MB');
});

test('full upstream snapshot matches its audit and preserves every line and reading',async()=>{
  const raw=await readFile(new URL('../scripts/learning/fixtures/conversations.json',import.meta.url));
  const manifest=JSON.parse(await readFile(new URL('../scripts/learning/import-manifest.json',import.meta.url)));
  assert.equal(createHash('sha256').update(raw).digest('hex'),manifest.fixture_sha256);
  assert.equal(createHash('sha1').update(`blob ${raw.length}\0`).update(raw).digest('hex'),manifest.upstream_git_blob_sha1);
  const upstream=importConversations(JSON.parse(raw));
  assert.equal(upstream.categories.length,8);assert.equal(upstream.lessons.length,96);assert.equal(upstream.dialogue_lines.length,982);
  const lines=new Map(content.dialogue_lines.map(x=>[x.id,x]));
  for(const line of upstream.dialogue_lines){
    const local=lines.get(line.id);assert.ok(local,line.id);
    for(const key of ['lesson_id','order','speaker','text','original_units'])assert.deepEqual(local[key],line[key],line.id+' '+key);
  }
  for(const category of upstream.categories)assert.equal(content.lessons.filter(l=>l.category_id===category.id).length,12);
});

test('flagged source readings are draft-only and cannot mask changed or missing readings',()=>{
  const flagged=content.dialogue_lines.filter(l=>l.review.issues?.length);assert.equal(flagged.length,13);
  for(const line of flagged)assert.deepEqual(line.units,line.original_units);
  for(const mode of ['remove-flag','wrong-index','changed-original','reviewed']){
    const d=clone(),line=d.dialogue_lines.find(l=>l.id===flagged[0].id),issue=line.review.issues[0];
    if(mode==='remove-flag')delete line.review.issues;
    if(mode==='wrong-index')issue.index++;
    if(mode==='changed-original')line.original_units[issue.index].jyutping='jyut6';
    if(mode==='reviewed')Object.assign(line.review,{status:'reviewed',reviewer:'Fixture',reviewed_at:'2026-11-12'});
    assert.ok(validateContent(d,sources).some(e=>e.startsWith(line.id)&&e.includes('入声')),mode);
  }
  assert.ok(validateContent(content,sources,{release:true}).some(e=>e.startsWith(flagged[0].id)&&e.includes('入声')));
});

test('human review can resolve a flagged reading while retaining the upstream original',()=>{
  const d=clone(),line=d.dialogue_lines.find(l=>l.id==='portfolio-review-8'),original=structuredClone(line.original_units);
  const readings=line.units.map(u=>u.jyutping);readings[line.review.issues[0].index]='leot6';
  applyReviews(d,[{id:line.id,expected_text:line.text,expected_units:original,readings,reviewer:'Test fixture only',reviewed_at:'2026-11-12',note:'Synthetic review, not production approval'}]);
  assert.equal(line.review.issues,undefined);assert.deepEqual(line.original_units,original);assert.deepEqual(validateContent(d,sources),[]);
});

test('malformed review flags are rejected without throwing',()=>{
  for(const issues of [{},[null],[{type:'checked-tone-review',index:999,character:'月',reading:'jyut2'}]]){
    const d=clone();d.dialogue_lines[0].review.issues=issues;
    assert.ok(validateContent(d,sources).some(error=>error.includes('审校标记无效')));
  }
});

test('Full curriculum coverage and all cross references validate',()=>{
  assert.deepEqual(validateContent(content,sources),[]);
  assert.equal(content.lessons.length,96);assert.equal(content.dialogue_lines.length,982);
  assert.equal(content.vocabulary.filter(v=>v.category_id==='numbers').length,101);
  assert.equal(content.jyutping_syllables.filter(s=>s.kind==='initial').length,19);
  assert.deepEqual(content.jyutping_syllables.filter(s=>s.kind==='tone').map(s=>s.tone),[1,2,3,4,5,6]);
});
test('pending human review blocks release',()=>assert.match(validateContent(content,sources,{release:true}).join('\n'),/尚未人工审校/));
test('syllabic nasals, rounded initials and checked tones',()=>{
  assert.deepEqual(parseSyllable('ng5'),{initial:'',final:'ng',tone:5});assert.deepEqual(parseSyllable('gwaa1'),{initial:'gw',final:'aa',tone:1});
  for(const jp of ['sik2','jat4','sap5','si7','abc1','bng1','gm1','<img>','si','SI1'])assert.equal(parseSyllable(jp),null,jp);
});
test('alignment retains punctuation and supplementary Han',()=>{
  assert.deepEqual(alignUnits('𠮷！',['gat1','']),[{character:'𠮷',jyutping:'gat1'},{character:'！',jyutping:''}]);assert.throws(()=>alignUnits('你好',['nei5']));
});
test('reject missing Han pronunciation, duplicate IDs and missing references',()=>{
  const d=clone();d.dialogue_lines[0].units[0].jyutping='';d.vocabulary.push(d.vocabulary[0]);d.lessons[0].line_ids[0]='missing';
  const errors=validateContent(d,sources).join('\n');assert.match(errors,/漏拼/);assert.match(errors,/重复 ID/);assert.match(errors,/引用/);
});
test('reject unaudited source versions and third-party audio',()=>{
  const d=clone();d.dialogue_lines[0].provenance.revision='main';d.audio_assets[0].url='https://example.com/audio.mp3';
  const errors=validateContent(d,sources).join('\n');assert.match(errors,/版本不匹配/);assert.match(errors,/音频授权/);
});
test('reviews retain originals and reject stale upstream',()=>{
  const d=clone(),record=d.dialogue_lines[0],original=structuredClone(record.original_units);
  const patch={id:record.id,expected_text:record.text,expected_units:original,readings:original.map(u=>u.jyutping),reviewer:'Test reviewer',reviewed_at:'2026-11-11',note:'Fixture review only'};
  applyReviews(d,[patch]);assert.equal(record.review.status,'reviewed');assert.deepEqual(record.original_units,original);
  assert.throws(()=>applyReviews(clone(),[{...patch,expected_text:'changed'}]),/重新审校/);
  assert.throws(()=>applyReviews(clone(),[{...patch,reviewer:''}]),/署名/);
  assert.throws(()=>applyReviews(clone(),[patch,patch]),/重复/);
});
test('import rejects unknown schema and misaligned upstream',()=>{
  assert.throws(()=>importConversations({version:3,categories:[]}));
  assert.throws(()=>importConversations({version:2,categories:[{id:'x',title:{hans:'x'},scenarios:[{id:'x',title:{hans:'x'},sentences:[{colloquial:'你好',jyutping:['nei5']}]}]}]}));
});
test('text comparison handles punctuation, missing, inserted and replaced characters',()=>{
  assert.equal(compareText('你好！','你 好。').distance,0);
  assert.deepEqual(compareText('奶茶','凍奶茶').diff.map(x=>x.kind),['extra','equal','equal']);
  assert.deepEqual(compareText('我想飲茶','我飲茶').diff.map(x=>x.kind),['equal','missing','equal','equal']);
  assert.equal(compareText('茶','水').diff[0].kind,'replace');assert.equal(compareText('茶',' ！').empty,true);
  assert.equal(compareText('紅色','红色',s=>s.replaceAll('紅','红')).distance,0);
  assert.throws(()=>compareText('茶','a'.repeat(501)),/500/);
  assert.equal(Object.hasOwn(compareText('茶','茶'),'score'),false);
});
test('favorites preserve unrelated song storage and corruption',()=>{
  const values=new Map([['singcanton:v1:words','legacy']]);const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const favorites=createFavorites(storage);assert.equal(favorites.toggle('colors-1'),true);assert.equal(favorites.toggle('colors-1'),false);
  assert.equal(values.get('singcanton:v1:words'),'legacy');storage.setItem('singcanton:learning:v1:favorites','bad');assert.throws(()=>favorites.toggle('a'));assert.equal(values.get('singcanton:learning:v1:favorites'),'bad');
});
test('scene favorites persist independently of phrase favorites and preserve corrupt data',()=>{
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const phrases=createFavorites(storage),key='singcanton:learning:v1:scene-favorites',scenes=createFavorites(storage,key);
  phrases.toggle('cha-chaan-teng-1');scenes.toggle('cha-chaan-teng');
  assert.deepEqual([...createFavorites(storage,key).read()],['cha-chaan-teng']);
  assert.deepEqual([...phrases.read()],['cha-chaan-teng-1']);
  scenes.toggle('cha-chaan-teng');assert.equal(scenes.read().size,0);assert.equal(phrases.read().size,1);
  storage.setItem(key,'broken');assert.throws(()=>scenes.toggle('mtr'));
  assert.equal(storage.getItem(key),'broken');assert.deepEqual([...phrases.read()],['cha-chaan-teng-1']);
});
function fakeEnv(options={}){
  const states=[],audios=[],transcripts=[],tracks=[{stops:0,stop(){this.stops++;}}];let mr,recognizer,timeout;
  class Recorder{constructor(stream,opts){mr=this;this.state='inactive';this.mimeType=opts?.mimeType||'audio/webm';}static isTypeSupported(type){return type==='audio/mp4';}start(){this.state='recording';}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'],{type:this.mimeType})});this.onstop?.();}}
  class Recognition{constructor(){recognizer=this;}start(){this.started=true;}stop(){this.stopped=true;}abort(){this.aborted=true;}}
  const mediaDevices={getUserMedia:async()=>({getTracks:()=>tracks})};
  const controller=createRecorder({mediaDevices,MediaRecorder:Recorder,Recognition,onState:s=>states.push(s),onAudio:b=>audios.push(b),onTranscript:(...x)=>transcripts.push(x),setTimer:fn=>{timeout=fn;return 1;},clearTimer:()=>{},...options});
  return {controller,states,audios,transcripts,tracks,get recorder(){return mr;},get recognizer(){return recognizer;},timeout:()=>timeout()};
}
test('record, replay blob MIME, stop microphone; no ASR by default',async()=>{
  const env=fakeEnv();await env.controller.start();assert.equal(env.recognizer,undefined);assert.equal(env.controller.busy,true);env.controller.stop();
  assert.equal(env.audios.length,1);assert.equal(env.audios[0].type,'audio/mp4');assert.ok(env.tracks[0].stops>=1);assert.equal(env.controller.busy,false);assert.equal(env.states.at(-1).phase,'ready');
});
test('ASR opt-in gets Cantonese; failures do not discard audio',async()=>{
  const env=fakeEnv();await env.controller.start({asr:true});assert.equal(env.recognizer.lang,'zh-HK');
  const results=[Object.assign([{transcript:'奶茶'}],{isFinal:true})];env.recognizer.onresult({results});assert.equal(env.transcripts[0][0],'奶茶');
  env.recognizer.onerror({error:'language-not-supported'});assert.match(env.transcripts.at(-1)[1],/手动输入/);env.controller.stop();assert.equal(env.audios.length,1);
});
test('maximum duration stops microphone automatically',async()=>{const env=fakeEnv();await env.controller.start();env.timeout();assert.equal(env.controller.busy,false);assert.ok(env.tracks[0].stops);});
test('denied microphone permission becomes recoverable error',async()=>{
  const env=fakeEnv({mediaDevices:{getUserMedia:async()=>{throw Object.assign(new Error(),{name:'NotAllowedError'});}}});await env.controller.start();assert.equal(env.controller.busy,false);assert.match(env.states.at(-1).message,/拒绝/);
});
test('dispose while permission pending releases late stream and emits no audio',async()=>{
  let resolve;const track={stopped:false,stop(){this.stopped=true;}};
  const env=fakeEnv({mediaDevices:{getUserMedia:()=>new Promise(r=>resolve=r)}});const pending=env.controller.start();env.controller.dispose();resolve({getTracks:()=>[track]});await pending;
  assert.equal(track.stopped,true);assert.equal(env.audios.length,0);assert.equal(env.recorder,undefined);
});
test('cancel pending permission and start again ignores stale stream',async()=>{
  const pending=[];const env=fakeEnv({mediaDevices:{getUserMedia:()=>new Promise(r=>pending.push(r))}});
  const first=env.controller.start();env.controller.stop();const second=env.controller.start();
  const old={stopped:false,stop(){this.stopped=true;}};pending[0]({getTracks:()=>[old]});await first;assert.equal(old.stopped,true);
  pending[1]({getTracks:()=>env.tracks});await second;assert.equal(env.controller.busy,true);env.controller.dispose();assert.ok(env.tracks[0].stops);
});
test('dispose cancels recognition and ignores late callbacks',async()=>{
  const env=fakeEnv();await env.controller.start({asr:true});const recognition=env.recognizer;env.controller.dispose();recognition.onresult({results:[Object.assign([{transcript:'late'}],{isFinal:true})]});assert.equal(env.audios.length,0);assert.equal(env.transcripts.length,0);assert.equal(recognition.aborted,true);
});
test('missing browser capabilities degrade without throwing',async()=>{const env=fakeEnv({MediaRecorder:undefined});await env.controller.start();assert.match(env.states.at(-1).message,/不支持/);});
test('TTS never silently falls back to Mandarin',()=>{
  const statuses=[],spoken=[];const page={speechSynthesis:{cancel(){},getVoices:()=>[{lang:'zh-CN'}],speak:u=>spoken.push(u)},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}};
  const speaker=createSpeaker(page,s=>statuses.push(s));speaker.speak('奶茶');assert.equal(spoken.length,0);assert.match(statuses.at(-1),/不会改用普通话/);
  page.speechSynthesis.getVoices=()=>[{lang:'zh-HK'}];speaker.speak('奶茶');assert.equal(spoken[0].lang,'zh-HK');
});

test('switching or stopping speech ignores canceled and stale events',()=>{
  const statuses=[],spoken=[];
  const page={speechSynthesis:{cancel(){spoken.at(-1)?.onerror({error:'interrupted'});},getVoices:()=>[{lang:'zh-HK'}],speak:u=>spoken.push(u)},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}};
  const speaker=createSpeaker(page,s=>statuses.push(s));speaker.speak('詩');speaker.speak('史');
  const count=statuses.length;spoken[0].onerror({error:'audio-busy'});spoken[0].onend();
  assert.equal(statuses.length,count);
  spoken[1].onstart();assert.match(statuses.at(-1),/正在播放/);
  speaker.stop();assert.equal(statuses.at(-1),'');assert.equal(statuses.some(s=>s.includes('失败')),false);
  speaker.speak('試');spoken[2].onerror({error:'synthesis-failed'});assert.match(statuses.at(-1),/失败/);
});

const {filterScenes,reviewSummary,matchesVocabulary,vocabularyGloss,previewLine,vocabularyURL}=await import('../web/learn/presentation.mjs');
const {createSceneProgress}=await import('../web/learn/scene-progress.mjs');
const {createSequence}=await import('../web/learn/sequence.mjs');
test('redesign metadata validates level, preview ownership and hue',()=>{
  const d=clone();d.lessons[0].level=0;d.lessons[0].hue=361;d.lessons[0].preview_sentence_id=d.lessons[1].line_ids[0];
  const errors=validateContent(d,sources).join('\n');assert.match(errors,/正整数/);assert.match(errors,/预览句/);assert.match(errors,/色相/);
  assert.equal(previewLine(content.lessons[0],content.dialogue_lines).lesson_id,content.lessons[0].id);
});
test('review badges appear only in mixed review collections',()=>{
  const pending={review:{status:'pending'}},reviewed={review:{status:'reviewed'}};
  assert.deepEqual(reviewSummary([pending,pending]),{pending:2,total:2,mixed:false});
  assert.equal(reviewSummary([pending,reviewed]).mixed,true);assert.equal(reviewSummary([reviewed]).pending,0);
});
test('search accepts toneless Jyutping, spaces and simplified/traditional forms',()=>{
  const record={text:'紅色',jyutping:'hung4 sik1',translation:'红色'},convert=s=>s.replaceAll('紅','红');
  for(const query of ['紅色','红色','hung sik','HUNG4 SIK1','hungsik'])assert.equal(matchesVocabulary(record,query,convert),true,query);
  assert.equal(vocabularyGloss(record,convert),'');assert.equal(vocabularyGloss({text:'二十',translation:'20'},convert),'20');
  const url=vocabularyURL('https://example.test/learn/','colors','hung sik');assert.equal(url.searchParams.get('cat'),'colors');assert.equal(url.searchParams.get('q'),'hung sik');assert.equal(url.hash,'#vocabulary');
});
test('legacy scene progress remains compatible while visits only update the resume position',()=>{
  const records=new Map(),storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)};let time=10;
  const progress=createSceneProgress(storage,content.lessons,()=>{},()=>time++),a=content.lessons[0],b=content.lessons[1];
  progress.visit(a.id,a.line_ids[1]);assert.equal(progress.getSceneProgress(a.id).learnedLines.length,0);assert.equal(progress.latest().lesson.id,a.id);
  progress.setLearned(a.id,a.line_ids[1],true);assert.equal(progress.getSceneProgress(a.id).learnedLines.length,1);
  progress.visit(a.id,a.line_ids[2]);assert.equal(progress.getSceneProgress(a.id).last,a.line_ids[2]);
  assert.deepEqual(progress.getSceneProgress(a.id).learnedLines,[a.line_ids[1]]);
  progress.visit(b.id,b.line_ids[0]);assert.equal(progress.latest().lesson.id,b.id);
  progress.setLearned(a.id,a.line_ids[1],false);assert.equal(progress.getSceneProgress(a.id).learnedLines.length,0);
  assert.equal(progress.visit(a.id,b.line_ids[0]),false);
});
test('unavailable or corrupt scene storage never breaks the page or overwrites records',()=>{
  const errors=[],a=content.lessons[0],storage={getItem:()=>'{broken',setItem:()=>assert.fail('must preserve corruption')};
  const progress=createSceneProgress(storage,content.lessons,e=>errors.push(e));assert.equal(progress.getSceneProgress(a.id).unavailable,true);assert.equal(progress.visit(a.id,a.line_ids[0]),false);
  assert.equal(createSceneProgress(undefined,content.lessons).getSceneProgress(a.id).unavailable,true);
});
test('six-tone playback is sequential and stops on failure',async()=>{
  const selected=[],played=[];const sequence=createSequence({play:async x=>{played.push(x);return x!==3;},stopAudio(){},onSelect:x=>selected.push(x),setTimer:fn=>{queueMicrotask(fn);return 1;},clearTimer(){}});
  await sequence.start([1,2,3,4,5,6]);assert.deepEqual(played,[1,2,3]);assert.deepEqual(selected,[1,2,3]);assert.equal(sequence.running,false);
});
test('stopping a sequence during speech prevents later highlights',async()=>{
  let finish;const selected=[];const sequence=createSequence({play:()=>new Promise(r=>finish=r),stopAudio:()=>finish?.(false),onSelect:x=>selected.push(x)});
  const task=sequence.start([1,2,3]);sequence.stop();await task;assert.deepEqual(selected,[1]);assert.equal(sequence.running,false);
});
test('speaker completion promise follows end and cancellation events',async()=>{
  const spoken=[],page={speechSynthesis:{cancel(){},getVoices:()=>[{lang:'yue-HK'}],speak:u=>spoken.push(u)},SpeechSynthesisUtterance:class{}};
  const speaker=createSpeaker(page,()=>{});const done=speaker.speak('詩');spoken[0].onend();assert.equal(await done,true);
  const canceled=speaker.speak('史');speaker.stop();assert.equal(await canceled,false);
});

test('scene search combines category and simplified/traditional title filters',()=>{
  assert.equal(filterScenes(content.lessons,content.categories).length,96);
  assert.equal(filterScenes(content.lessons,content.categories,{category:'scene-finance'}).length,12);
  assert.equal(filterScenes(content.lessons,content.categories,{query:'金融投资'}).length,12);
  assert.equal(filterScenes(content.lessons,content.categories,{query:' 茶 餐 廳 '},s=>s.replaceAll('廳','厅'))[0].id,'cha-chaan-teng');
  assert.equal(filterScenes(content.lessons,content.categories,{query:'茶餐厅',category:'scene-finance'}).length,0);
  assert.equal(filterScenes(content.lessons,content.categories,{query:'unmatched-zz'}).length,0);
});
