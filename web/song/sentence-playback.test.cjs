const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

for (const [name, file] of [['喜欢你', 'hei-fun-nei/index.html']]) {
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

test('共享歌曲页：一次点击预载并连续安排所有音节', async () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const start = source.indexOf('async function playLocalSyllableLine(');
  const end = source.indexOf('function playEdgeLine(', start);
  const started = [];
  let audioPlays = 0;
  class Audio { play() { audioPlays++; return Promise.resolve(); } }
  class AudioContext {
    constructor() { this.currentTime = 1; this.destination = {}; }
    resume() { return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({duration: .5}); }
    createBufferSource() {
      return { playbackRate: {}, connect() {}, start(at) { started.push(at); }, stop() {} };
    }
    close() { return Promise.resolve(); }
  }
  const context = {
    Audio, clip: new Audio(), playId: 0, reading: {}, linePlayback: null,
    window: {AudioContext, syllableOnsets: {}},
    fetch: async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(1)}),
    stop() { this.playId++; }, beginReading() {}, clearReading() {}, status() {}, markReading() {},
    setTimeout() { return 1; }, clearTimeout() {}
  };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nthis.playLine = playLocalSyllableLine;', context);
  await context.playLine(1, {units: [{character:'你',jyutping:'nei5'}, {character:'好',jyutping:'hou2'}]}, {});
  assert.equal(audioPlays, 0);
  assert.equal(started.length, 2);
  assert.ok(started[1] > started[0]);
});
