import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import handler from '../web/api/learning.mjs';
import {createSpeaker} from '../web/learn/audio.mjs';

const read = file=>readFileSync(new URL('../web/'+file,import.meta.url),'utf8');
const code = read('vercel-observability.js');
function page(query='',referrer='',storage=new Map(),settings={}) {
  const calls=[], window={};
  const context=vm.createContext({window,location:new URL('https://singcanton.com/songs/'+query),
    navigator:{},URL,URLSearchParams,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    document:{visibilityState:'visible',referrer,createElement:()=>({}),head:{appendChild(){}},addEventListener(){}},
    fetch:async(path,options)=>{
      calls.push({...JSON.parse(options.body),path,options});
    },...settings});
  vm.runInContext(code,context);
  vm.runInContext(code,context);
  return {calls,window,context,events:()=>calls.flatMap(c=>c.events)};
}
for (const channel of ['xiaohongshu','instagram','tiktok']) {
  test(channel+' survives navigation and deduplicates',()=>{
    const store=new Map();
    const p=page('?utm_source='+channel+'&q=private','https://google.com',store);
    p.window.scMetric('search');p.window.scMetric('favorite');
    assert.deepEqual(p.events(),['visit','search','favorite']);
    const q=page('','https://singcanton.com/songs/',store);
    for(const action of ['tap','tap','spoken','line','repeat','private']) q.window.scMetric(action);
    assert.deepEqual(q.events(),['start','tap','spoken','line','repeat']);
    for(const c of [...p.calls,...q.calls]){
      assert.equal(c.channel,channel);assert.equal(c.options.credentials,'omit');
      assert.equal(c.options.referrerPolicy,'no-referrer');
      assert.equal(c.path,'/api/learning');assert.ok(!c.options.body.includes('private'));
    }
    const clean=p.window.vaq[0][1]({url:'https://singcanton.com/song/private/?q=private#private'});
    assert.equal(clean.url,'https://singcanton.com/song/');
  });
}
test('search domains use host boundaries',()=>{
  assert.equal(page('','https://www.google.com.hk/search?q=x').calls[0].channel,'organic');
  assert.equal(page('','https://google.com.fake.com').calls[0].channel,'other');
  assert.equal(page('?gclid=test','https://google.com').calls[0].channel,'other');
  assert.equal(page().calls[0].channel,'direct');
});
test('privacy, preview and storage failures',()=>{
  for(const settings of [{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},
    {location:new URL('https://example.vercel.app')},{sessionStorage:null}]){
    const p=page('','',new Map(),settings);p.window.scMetric?.('tap');assert.deepEqual(p.calls,[]);
  }
  page('','',new Map(),{fetch:async()=>{throw Error()}}).window.scMetric('line');
});
test('idle timeout resets visit',()=>{
  const storage=new Map();const p=page('','',storage);
  const [key,value]=[...storage][0];storage.set(key,JSON.stringify({...JSON.parse(value),time:1}));
  p.window.scMetric('repeat');assert.deepEqual(p.events(),['visit','visit','start','repeat']);
});
test('failed playback does not count',async()=>{
  const p=page();const w=p.window;
  const speaker=createSpeaker(w,()=>{});
  assert.equal(await speaker.speak('private'),false);
  assert.deepEqual(p.events(),['visit']);
  w.SpeechSynthesisUtterance=class {};
  w.speechSynthesis={cancel(){},getVoices:()=>[{lang:'yue'}],speak:u=>u.onend()};
  await speaker.speak('private');assert.deepEqual(p.events(),['visit','start','listen']);
});
test('favorite only on successful insert',()=>{
  const p=page();const data=new Map();
  p.window.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  p.window.location=p.context.location;
  p.context.document.querySelector=()=>null;
  vm.runInContext(read('progress.js'),p.context);
  const f=p.window.SingCantonProgress.toggleFavorite;
  f('private');p.calls.length=0;f('private');assert.equal(p.calls.length,0);
  p.window.localStorage.setItem=()=>{throw Error()};f('private');assert.equal(p.calls.length,0);
});
test('API allows only aggregate increments, rejects untrusted input',async t=>{
  const env={VERCEL_ENV:'production',KV_REST_API_URL:'https://example.invalid',KV_REST_API_TOKEN:'mock'};
  const old={...process.env};Object.assign(process.env,env);
  t.after(()=>{for(const k in env)if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]});
  let commands;
  t.mock.method(globalThis,'fetch',async(_,o)=>{
    commands=JSON.parse(o.body);return {ok:true,json:async()=>commands.map(()=>({result:1}))};
  });
  const headers={host:'singcanton.com',origin:'https://singcanton.com','content-type':'application/json'};
  const send=(body,extra={})=>handler({headers,method:'POST',body,...extra},{setHeader(){},status:code=>({end:()=>code})});
  const body={channel:'instagram',events:['start','tap']};
  assert.equal(await send(body,{headers:{...headers,origin:'https://example.com'}}),403);
  for(const change of [{events:['secret']},{events:['tap','tap']},{channel:'private'},{q:'secret'}])
    assert.equal(await send({...body,...change}),400);
  assert.equal(commands,undefined);
  assert.equal(await send(body),204);
  assert.deepEqual(commands.map(c=>c[2]),['instagram:start','instagram:tap',7776000]);
  assert.match(commands[0][1],/^sc:v1:\d{4}-\d\d-\d\d$/);
});
test('report sums daily buckets and handles empty channels',async()=>{
  const output=[];
  const script=readFileSync(new URL('../tools/learning-report.mjs',import.meta.url),'utf8');
  await vm.runInNewContext('(async()=>{'+script+'})()',{
    process:{env:{KV_REST_API_URL:'https://example.invalid',KV_REST_API_READ_ONLY_TOKEN:'mock'},argv:['node','report','2']},
    console:{log(){},table:rows=>output.push(...rows)},
    fetch:async(_,opts)=>({ok:true,json:async()=>JSON.parse(opts.body).map((cmd,i)=>{
      assert.equal(cmd[0],'HGETALL');
      return {result:['instagram:visit','10','instagram:start',String(i+2)]};
    })})
  });
  assert.equal(output.find(row=>row.渠道==='instagram').开始率,'25.0%');
  assert.equal(output.find(row=>row.渠道==='direct').开始率,'—');
});
