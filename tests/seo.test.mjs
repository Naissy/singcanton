import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {applySeo, BRAND, sitemap} from '../web/seo-meta.mjs';

const shell = (title, body = '<main>Existing content</main>', head = '') => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>${head}</head><body>${body}</body></html>`;
const songPage = song => shell('旧标题 · 唱懂粤语', `<h1>Original</h1><script id="song-data" type="application/json">${JSON.stringify(song).replaceAll('<','\\u003c')}</script>`);
const song = {title: '海阔天空', artist: 'Beyond', audioReady: true};

test('home and library use the exact brand, a single canonical and valid site-name markup', () => {
  for (const route of ['index.html','songs/index.html']) {
    const before = shell('歌曲库 · 唱懂粤语', '<main>Keep this layout</main>', '<meta name="description" content="从115首歌开始"><link rel="canonical" href="https://old.test">');
    const html = applySeo(before, route);
    assert.match(html, new RegExp(`<title>${BRAND}</title>`));
    assert.equal((html.match(/<title>/g) || []).length, 1);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.ok(!html.includes('115首'));
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(data.name, BRAND);
    assert.equal(data.url, 'https://singcanton.com/');
    assert.equal(html.split('<body>')[1], before.split('<body>')[1]);
    assert.equal(applySeo(html, route), html);
  }
});

test('song metadata stays unique, escaped, and does not change lyrics or playback markup', () => {
  const before = songPage({...song, title: 'A & B " < C'});
  const html = applySeo(before, 'song/test-song/index.html');
  assert.match(html, /<title>粤唱粤识 SingCanton · A &amp; B &quot; &lt; C - Beyond<\/title>/);
  assert.match(html, /href="https:\/\/singcanton.com\/song\/test-song\/index.html"/);
  assert.match(html, /支持发音点读/);
  assert.equal(html.split('<body>')[1], before.split('<body>')[1]);
  assert.equal(applySeo(html, 'song/test-song/index.html'), html);
  assert.ok(!applySeo(songPage({...song,audioReady:false}), 'song/test-song/index.html').includes('支持发音点读'));
});

test('personal pages stay out of search; public descriptions and unrelated structured data are retained appropriately', () => {
  const extra = '<script type="application/ld+json">{"@type":"Thing","name":"Preserve"}</script>';
  const html = applySeo(shell('单词卡', '<main>words</main>', extra), 'words/index.html');
  assert.match(html, /name="robots" content="noindex,follow"/);
  assert.ok(html.includes(extra));
  assert.equal(applySeo(html, 'words/index.html'), html);
  const demo = shell('Demo');
  assert.equal(applySeo(demo, 'design-demo/index.html'), demo);
});

test('legacy implicit-head catalog gains valid metadata without losing any song links', () => {
  const html = applySeo('<html lang="zh-CN"><meta charset="utf-8"><title>目录 · SingCanton</title><main><a href="../song/test/index.html">Test</a></main></html>', 'songs/catalog.html');
  assert.match(html, /<head>/);
  assert.match(html, /<\/head><body><main>/);
  assert.match(html, /<title>粤唱粤识 SingCanton · 完整歌曲目录<\/title>/);
  assert.equal(applySeo(html, 'songs/catalog.html'), html);
});

test('sitemap uses canonical public URLs, excludes the redirect homepage and has no invented freshness dates', () => {
  const xml = sitemap(['index.html','songs/index.html','song/test/index.html','songs/index.html']);
  assert.equal((xml.match(/<url>/g) || []).length, 2);
  assert.match(xml, /<loc>https:\/\/singcanton.com\/songs\/<\/loc>/);
  assert.ok(!xml.includes('lastmod'));
});

test('deployment build normalizes current and newly added pages and is repeatable', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'singcanton-seo-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const write = (name,value) => { const p=path.join(dir,name); fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,value); };
  write('index.html',shell('歌曲库')); write('songs/index.html',shell('歌曲库'));
  write('song/test-song/index.html',songPage(song)); write('words/index.html',shell('单词卡'));
  write('about/index.html',shell('关于')); write('contact/index.html',shell('联系我'));
  write('robots.txt','User-agent: *\nDisallow: /private/\n');
  const script=fileURLToPath(new URL('../web/seo-build.mjs',import.meta.url));
  const run = (...args) => spawnSync(process.execPath,[script,'--root',dir,...args],{encoding:'utf8'});
  assert.equal(run().status,0);
  assert.equal(run('--check').status,0);
  assert.ok(!fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8').includes('/words/'));
  for (const route of ['about']) {
    assert.ok(fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8').includes(`https://singcanton.com/${route}/`));
    assert.ok(fs.readFileSync(path.join(dir,route,'index.html'),'utf8').includes(`<title>${BRAND} · `));
  }
  assert.ok(!fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8').includes('/contact/'));
  assert.match(fs.readFileSync(path.join(dir,'contact/index.html'),'utf8'), /rel="canonical" href="https:\/\/singcanton\.com\/about\/"/);
  assert.match(fs.readFileSync(path.join(dir,'robots.txt'),'utf8'),/Disallow: \/private\//);
  write('song/new-song/index.html',songPage({...song,title:'新歌'}));
  assert.notEqual(run('--check').status,0);
  assert.equal(run().status,0);
  assert.match(fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8'),/song\/new-song\/index.html/);
  assert.equal(run('--check').status,0);
});
