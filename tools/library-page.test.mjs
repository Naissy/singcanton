import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {libraryPayload,renderLibrary,renderCatalog} from './library-page.mjs';
const require=createRequire(import.meta.url);
const {resultPage,filterSongs}=require('../web/songs/library.js');
const catalog=JSON.parse(fs.readFileSync(new URL('../web/songs/songs.json',import.meta.url),'utf8'));
const template=fs.readFileSync(new URL('./templates/library.html',import.meta.url),'utf8');
const profiles=JSON.parse(fs.readFileSync(new URL('../web/discover/artists.json',import.meta.url),'utf8'));
test('homepage contains only starter songs and accurate normalized artist counts',()=>{
 const payload=libraryPayload(catalog,profiles);
 assert.equal(payload.songs.length,Math.min(12,catalog.length));
 assert.equal(payload.summary.count,catalog.length);
 const aliases={'陈奕迅':'陳奕迅','陈慧娴':'陳慧嫻','邓紫棋':'鄧紫棋'};
 for(const artist of payload.summary.popular)assert.equal(artist.count,catalog.filter(s=>(aliases[s.artist]||s.artist)===artist.name).length);
});
test('both slash and non-slash library URLs resolve assets to songs/',()=>{
 assert.match(template,/<base href="\/songs\/">/);
 for(const route of ['/songs','/songs/'])assert.equal(new URL('library.js',new URL('/songs/','https://example.test'+route)).pathname,'/songs/library.js');
});
test('pagination preserves order and every result without oversized pages',()=>{
 const collected=[];
 for(let page=0;page<Math.ceil(catalog.length/60);page++){
  const result=resultPage(catalog,page);assert.ok(result.items.length<=60);collected.push(...result.items.map(s=>s.slug));
 }
 assert.deepEqual(collected,catalog.map(s=>s.slug));
 assert.equal(resultPage(catalog,999999).index,Math.ceil(catalog.length/60)-1);
 assert.deepEqual(resultPage([],0).items,[]);
 const last=catalog.at(-1);assert.ok(filterSongs(catalog,{q:last.title}).some(s=>s.slug===last.slug));
});
test('embedded JSON remains parseable and script terminators cannot escape',()=>{
 const song={slug:'test',title:'</script><img src=x>',artist:'Artist',year:2026};
 const html=renderLibrary(template,[song],[],[],{});
 assert.ok(!html.includes('</script><img src=x>'));
 const parsed=JSON.parse(html.match(/<script id="library-data"[^>]*>(.*?)<\/script>/s)[1]);
 assert.equal(parsed[0].title,song.title);
});
test('complete static directory keeps every supplied song link',()=>{
 const links=catalog.map(s=>`<a href="../song/${s.slug}/index.html">Song</a>`);
 const html=renderCatalog(links);assert.equal((html.match(/href="\.\.\/song\//g)||[]).length,catalog.length);
});
