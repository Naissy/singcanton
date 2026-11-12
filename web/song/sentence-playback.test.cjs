const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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

test('录音路径使用校正版目录，旧歌曲仍从原目录播放', () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const start = source.indexOf('const edgeVoice =');
  const end = source.indexOf("let source = 'local';", start);
  assert.ok(start >= 0 && end > start);
  const recordedAudioUrl = song => vm.runInNewContext(
    source.slice(start, end) + '\nrecordedAudioUrl;', { song },
  );
  const corrected = recordedAudioUrl({
    id: 'sample', ttsVoice: 'WanLung', edgeAudioPrefix: 'sample-corrected/',
  });
  assert.equal(corrected(1), '../../tts-samples/edge/wan-lung/sample-corrected/lines/01.mp3');
  assert.equal(corrected(17, 'spoken'), '../../tts-samples/edge/wan-lung/sample-corrected/spoken/17.mp3');
  const original = recordedAudioUrl({ id: 'sample', edgeAudioPrefix: '' });
  assert.equal(original(1), '../../tts-samples/edge/sample/lines/01.mp3');
});
