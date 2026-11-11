const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const build = path.join(__dirname, 'build.mjs');

test('--check is read-only and verifies every generated page and library', () => {
  const page = path.join(root, 'web/song/aa-mun/index.html');
  const library = path.join(root, 'web/songs/index.html');
  const libraryData = path.join(root, 'web/songs/songs.json');
  const before = [page, library, libraryData].map(file => fs.statSync(file).mtimeMs);
  const run = spawnSync(process.execPath, [build, '--check'], {encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual([page, library, libraryData].map(file => fs.statSync(file).mtimeMs), before);
});

test('rebuild recreates byte-identical song pages and library in a separate output directory', () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'singcanton-build-'));
  try {
    const run = spawnSync(process.execPath, [build, '--out', output], {encoding: 'utf8'});
    assert.equal(run.status, 0, run.stderr);
    for (const slug of ['aa-mun', 'hei-fun-nei', 'can-pang-mat-jau']) {
      assert.deepEqual(fs.readFileSync(path.join(output, 'song', slug, 'index.html')),
        fs.readFileSync(path.join(root, 'web/song', slug, 'index.html')));
    }
    for (const file of ['index.html', 'songs.json']) {
      assert.deepEqual(fs.readFileSync(path.join(output, 'songs', file)),
        fs.readFileSync(path.join(root, 'web/songs', file)));
    }
  } finally {
    fs.rmSync(output, {recursive: true, force: true});
  }
});

test('a song version keeps its study page and shares one catalog entry', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'web/songs/songs.json'), 'utf8'));
  assert.ok(catalog.some(song => song.slug === 'sai-jat'));
  assert.ok(!catalog.some(song => song.slug === 'sai-jat-2'));
  const readPage = slug => fs.readFileSync(path.join(root, 'web/song', slug, 'index.html'), 'utf8');
  assert.ok(readPage('sai-jat').includes('href="../sai-jat-2/index.html"'));
  assert.ok(readPage('sai-jat-2').includes('href="../sai-jat/index.html"'));
});

test('a new song JSON generates its page and library entry without writing deployed files', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'singcanton-new-'));
  const data = path.join(scratch, 'data');
  const output = path.join(scratch, 'web');
  fs.mkdirSync(data);
  try {
    const source = path.join(root, 'data/songs');
    for (const name of fs.readdirSync(source)) fs.symlinkSync(path.join(source, name), path.join(data, name));
    const original = JSON.parse(fs.readFileSync(path.join(source, 'aa-mun.json'), 'utf8'));
    const nextLibraryIndex = JSON.parse(fs.readFileSync(path.join(root, 'web/songs/songs.json'), 'utf8')).length;
    const fresh = structuredClone(original);
    fresh.slug = 'generator-test-song';
    fresh.song.id = fresh.slug;
    fresh.song.title = '新歌测试';
    fresh.song.lines = [fresh.song.lines[0]];
    fresh.dictionary.placements = [fresh.dictionary.placements[0]];
    fresh.library.slug = fresh.slug;
    fresh.library.title = fresh.song.title;
    fresh.library.cover = 'covers/generator-test-song.webp';
    fresh.render = {
      variant: 'standard', cssVersion: '20261016-cover-colors', libraryIndex: nextLibraryIndex,
      staticLinkHtml: '<a href="../song/generator-test-song/index.html" lang="zh-HK">新歌测试 · 容祖兒</a>',
      albumUrl: 'https://example.com/album', coverAlt: '测试唱片封面',
      tagHtml: '<span class="tag">粤语流行</span>',
      introHtml: '<p class="intro">测试简介</p>',
      noticeHtml: '<p class="notice">测试来源</p>'
    };
    fs.writeFileSync(path.join(data, `${fresh.slug}.json`), JSON.stringify(fresh));
    const run = spawnSync(process.execPath, [build, '--data', data, '--out', output, '--only', fresh.slug], {encoding: 'utf8'});
    assert.equal(run.status, 0, run.stderr);
    const page = fs.readFileSync(path.join(output, 'song', fresh.slug, 'index.html'), 'utf8');
    assert.match(page, /<h1>新歌测试<\/h1>/);
    assert.match(page, /"id":"generator-test-song"/);
    assert.match(fs.readFileSync(path.join(output, 'songs/index.html'), 'utf8'), /generator-test-song/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(output, 'songs/songs.json'), 'utf8')).at(-1).slug, fresh.slug);
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
});
