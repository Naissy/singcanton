const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

test('extracts every current song and library card without changing deployed pages', () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'singcanton-extract-'));
  try {
    const before = fs.readFileSync(path.join(__dirname, '../web/song/aa-mun/index.html'));
    const run = spawnSync(process.execPath, [path.join(__dirname, 'extract.mjs'), '--out', output], {encoding: 'utf8'});
    assert.equal(run.status, 0, run.stderr);
    const files = fs.readdirSync(output).filter(name => name.endsWith('.json'));
    const pageCount = fs.readdirSync(path.join(__dirname, '../web/song'), {withFileTypes: true})
      .filter(entry => entry.isDirectory() && fs.existsSync(path.join(__dirname, '../web/song', entry.name, 'index.html'))).length;
    assert.equal(files.length, pageCount);
    const aaMun = JSON.parse(fs.readFileSync(path.join(output, 'aa-mun.json'), 'utf8'));
    assert.equal(aaMun.slug, 'aa-mun');
    assert.equal(aaMun.song.title, '阿門');
    assert.equal(aaMun.library.title, '阿門');
    assert.ok(aaMun.song.lines.length > 0);
    assert.ok(aaMun.sources.length > 0);
    assert.ok(aaMun.render.shell.beforeDictionary.includes('<html'));
    assert.ok(aaMun.render.staticLinkHtml.includes('aa-mun/index.html'));
    const legacy = JSON.parse(fs.readFileSync(path.join(output, 'hei-fun-nei.json'), 'utf8'));
    assert.equal(legacy.render.variant, 'legacy');
    assert.deepEqual(fs.readFileSync(path.join(__dirname, '../web/song/aa-mun/index.html')), before);
  } finally {
    fs.rmSync(output, {recursive: true, force: true});
  }
});
