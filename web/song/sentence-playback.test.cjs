const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

for (const [name, file] of [
  ['共享歌曲页', 'learning.js'],
  ['喜欢你', 'hei-fun-nei/index.html']
]) {
  test(`${name}：整句逐字播放复用同一音频对象`, () => {
    const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
    const start = source.indexOf('function playLocalSyllableLine(');
    const end = source.indexOf('function playEdgeLine(', start);
    assert.ok(start >= 0 && end > start);
    class Audio { play() { return Promise.resolve(); } }
    const context = {
      Audio, clip: new Audio(), playId: 0, reading: {},
      window: {syllableOnsets: {}},
      stop() { this.playId++; },
      beginReading() {}, clearReading() {}, status() {}, markReading() {},
      requestAnimationFrame() {},
      getClip(url) { const audio = new Audio(); audio.src = url; return audio; }
    };
    vm.createContext(context);
    vm.runInContext(source.slice(start, end) + '\nthis.playLine = playLocalSyllableLine; this.currentClip = () => clip;', context);
    context.playLine(1, {units: [{character:'你',jyutping:'nei5'}, {character:'好',jyutping:'hou2'}]}, {});
    const first = context.currentClip();
    first.onended();
    assert.equal(context.currentClip(), first);
    assert.match(first.src, /hou2\.mp3$/);
  });
}
