const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const unitsOf = text => Array.from(text, character => ({character, jyutping: ''}));

test('音节索引加载期间连续点读，只播放最后一次选择', async () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const code = source.slice(source.indexOf('function syllablePath('), source.indexOf('function makeButton('));
  let ready;
  const played = [];
  const context = {
    window: {songPlaybackSpeed:1}, playbackKind:'syllable', rate() { return context.window.songPlaybackSpeed; }, edgeVoice: 'WanLung', edgeDirectory: new URL('https://example.test/audio/'), URL,
    playId: 0, clearWordReading: null, clip: null, status() {},
    microsoftSyllablesReady: new Promise(resolve => { ready = resolve; }),
    stop() { context.playId++; context.clearWordReading?.(); context.clearWordReading = null; },
    Audio: class {
      play() { played.push({src: this.src, rate: this.playbackRate}); this.onplaying?.(); return Promise.resolve(); }
    },
  };
  const run = vm.runInNewContext(code + '\n({playReadings})', context);
  const oldMarks = [], newMarks = [];
  const first = run.playReadings(['si1'], index => oldMarks.push(index));
  const second = run.playReadings(['si2'], index => newMarks.push(index));
  assert.equal(played.length, 0);
  context.window.singcantonMicrosoftSyllables = {si1: {WanLung: 'si1.mp3'}, si2: {WanLung: 'si2.mp3'}};
  ready();
  await Promise.all([first, second]);
  assert.deepEqual(played, [{src: 'https://example.test/audio/si2.mp3', rate: 1}]);
  assert.deepEqual(oldMarks, [-1]);
  assert.deepEqual(newMarks, [0]);
  context.clip.onended();
  assert.deepEqual(newMarks, [0, -1]);
});

test('录音中的静音不会提前点亮汉字或英文', async () => {
  const {recordedCues, cueAt} = await import('./recorded-timing.mjs');
  const samples = new Float32Array(1200);
  samples.fill(.3, 150, 310);
  samples.fill(.3, 500, 670);
  samples.fill(.3, 820, 980);
  const cues = recordedCues(unitsOf('你 Hi 好'), samples, 1000);
  assert.equal(cueAt(cues, .1), null);
  assert.deepEqual(cueAt(cues, .2)?.slice(0, 2), [0, 1]);
  assert.equal(cueAt(cues, .4), null);
  assert.deepEqual(cueAt(cues, .6)?.slice(0, 2), [2, 4]);
  assert.deepEqual(cueAt(cues, .9)?.slice(0, 2), [5, 6]);
  assert.equal(cueAt(cues, 1.1), null);
});

test('微软提供的词级边界约束词内逐字高亮', async () => {
  const {recordedCues, cueAt} = await import('./recorded-timing.mjs');
  const samples = new Float32Array(1200);
  samples.fill(.3, 120, 280);
  samples.fill(.3, 300, 540);
  samples.fill(.3, 720, 990);
  const words = [[0, 2, .1, .55], [3, 8, .7, 1]];
  const cues = recordedCues(unitsOf('你好 Cream'), samples, 1000, words);
  assert.deepEqual(cueAt(cues, .18)?.slice(0, 2), [0, 1]);
  assert.deepEqual(cueAt(cues, .45)?.slice(0, 2), [1, 2]);
  assert.equal(cueAt(cues, .65), null);
  assert.deepEqual(cueAt(cues, .9), words[1]);
});

test('播放速度变化时按录音时间高亮，暂停或停止时清理回调', async () => {
  const {cueAt} = await import('./recorded-timing.mjs');
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const start = source.indexOf('function stop()');
  const end = source.indexOf('function playEdgeSpoken(', start);
  const code = source.slice(start, end).replace(/function timing\(\) \{[^}]+\}/, 'function timing() { return Promise.resolve({cueAt}); }');
  const frames = new Map();
  let frameId = 0;
  const marks = () => {
    const classes = new Set();
    return {add: value => classes.add(value), remove: value => classes.delete(value), has: value => classes.has(value)};
  };
  const nodes = [0, 1].map(index => ({dataset: {readingIndex: String(index)}, classList: marks()}));
  const item = {classList: marks(), scrollIntoView() {}};
  const audio = {
    currentTime: 0,
    paused: true,
    play() { this.paused = false; this.onplaying(); return Promise.resolve(); },
    pause() { this.paused = true; this.onpause?.(); },
  };
  const context = {
    window: {songPlaybackSpeed:1}, playbackKind:'line', cueAt, clip: audio, getClip: () => audio, playId: 0, currentLine: null,
    clearWordReading: null, cueCache: new Map(), recordedAudioUrl: () => '/line.mp3',
    status() {}, matchMedia: () => ({matches: true}),
    requestAnimationFrame(fn) { frames.set(++frameId, fn); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); },
  };
  const run = vm.runInNewContext(code + '\n({playEdgeLine, stop, rate})', context);
  const chars = {closest: () => item, querySelectorAll: () => nodes};
  const line = {units: unitsOf('你好'), recordedWordTimings: [[0, 1, .1, .3], [1, 2, .5, .8]]};
  let cancelled = 0;
  run.playEdgeLine(1, line, chars, {onCancel: () => cancelled++});
  await new Promise(resolve => setImmediate(resolve));
  function frame(seconds) {
    audio.currentTime = seconds;
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(callback => callback());
  }
  assert.equal(audio.playbackRate, .8);
  frame(.2);
  assert.equal(nodes[0].classList.has('is-reading'), true);
  context.window.songPlaybackSpeed = .75;
  audio.playbackRate = run.rate();
  assert.ok(Math.abs(audio.playbackRate - .6) < .0001);
  frame(.55);
  assert.equal(nodes[0].classList.has('is-reading'), false);
  assert.equal(nodes[1].classList.has('is-reading'), true);
  audio.pause();
  assert.equal(frames.size, 0);
  run.stop();
  assert.equal(cancelled, 1);
  assert.equal(nodes[1].classList.has('is-reading'), false);
  assert.equal(item.classList.has('is-playing'), false);
});

test('录音路径使用校正版目录，并给带词级时间的录音指定版本', () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const start = source.indexOf('const edgeVoice =');
  const end = source.indexOf('const learningScript', start);
  const recordedAudioUrl = song => vm.runInNewContext(source.slice(start, end) + '\nrecordedAudioUrl;', {song, encodeURIComponent});
  const corrected = recordedAudioUrl({
    id: 'sample', ttsVoice: 'WanLung', edgeAudioPrefix: 'sample-corrected/', recordedAudioVersion: 'word-timing-1',
  });
  assert.equal(corrected(1), '../../tts-samples/edge/wan-lung/sample-corrected/lines/01.mp3?v=word-timing-1');
  assert.equal(corrected(17, 'spoken'), '../../tts-samples/edge/wan-lung/sample-corrected/spoken/17.mp3');
  assert.equal(recordedAudioUrl({id: 'sample'})(1), '../../tts-samples/edge/sample/lines/01.mp3');
});
