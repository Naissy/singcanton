import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHomeShell} from './home-shell.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const build = createHomeShell(root);
const html = build(fs.readFileSync(new URL('./songs/index.html', import.meta.url), 'utf8'));
test('repeat builds keep one complete first screen', () => {
  assert.equal(build(html), html);
  for (const pattern of [/data-site-header>/g, /id="library-search"/g, /data-script-switcher role/g, /data-music-theme aria/g]) assert.equal([...html.matchAll(pattern)].length, 1);
  assert.equal([...html.matchAll(/class="home-syllable"/g)].length, 8);
  assert.match(html, /class="session-cover" src="covers\/hei-fun-nei-gem.webp"/);
  assert.doesNotMatch(html, /id="home-pronunciation"[^>]*hidden/);
  assert.ok(html.indexOf('data-music-theme-style') < html.indexOf('</head>'));
});
test('preferences and query view are known before the body is parsed', () => {
  const code = html.match(/<script data-home-preferences>([\s\S]*?)<\/script>/)[1];
  for (const unavailable of [false, true]) {
    const document = {documentElement:{dataset:{}}};
    const values = {'singcanton:music-theme':'light','singcanton-lyric-font':'song','singcanton-script':'traditional'};
    const localStorage = {getItem: key => {if(unavailable) throw new Error('Storage disabled'); return values[key];}};
    vm.runInNewContext(code, {document, localStorage, location:{search:'?q=Beyond'}, URLSearchParams});
    assert.equal(document.documentElement.dataset.siteTheme, unavailable?'dark':'light');
    assert.equal(document.documentElement.dataset.siteFont, unavailable?'sans':'song');
    assert.equal(document.documentElement.dataset.libraryView, 'results');
  }
});

test('deployment serves the built homepage at the root without a redirect', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'singcanton-home-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'songs'));
  for(const file of ['songs/index.html','site-header.js','site-typography.js','script-switcher.js','site-header.css','site-typography.css','script-switcher.css','music-theme.css']) fs.copyFileSync(path.join(root,file),path.join(dir,file));
  fs.writeFileSync(path.join(dir,'index.html'),'<html><head><title>Old</title></head><body><script>location.replace("songs/")</script></body></html>');
  const run=spawnSync(process.execPath,[path.join(root,'seo-build.mjs'),'--root',dir],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  const home=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.equal(home,fs.readFileSync(path.join(dir,'songs/index.html'),'utf8'));
  assert.doesNotMatch(home,/location\.replace|http-equiv="refresh"/);
});
