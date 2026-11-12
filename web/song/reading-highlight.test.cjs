const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function queueHarness() {
  const source = fs.readFileSync(path.join(__dirname, 'learning-refined.js'), 'utf8');
  const start = source.indexOf('  function stopQueue(');
  const end = source.indexOf('  all.setAttribute(', start);
  assert.ok(start >= 0 && end > start);
  const calls = [], selections = [];
  let active, stops = 0;
  const context = {
    queue: null, song: {lines: [{}, {}]},
    lines: [0, 1].map(index => ({querySelector: () => ({index})})),
    all: {textContent: ''}, select(index) { selections.push(index); },
    playLine(index, chars, options) { calls.push(index); active = options; options.onStart(); },
    window: {songPlayer: {stop() { stops++; active?.onCancel(); }}}
  };
  vm.runInNewContext(source.slice(start, end), context);
  return {context, calls, selections, active: () => active, stops: () => stops};
}

test('整首播放复用同一播放器，结束后进入下一句', () => {
  const run = queueHarness();
  run.context.startQueue();
  run.active().onEnd();
  assert.deepEqual(run.calls, [0, 1]);
  assert.deepEqual(run.selections, [0, 1]);
  run.active().onEnd();
  assert.equal(run.context.queue, null);
  assert.equal(run.context.all.textContent, '▶ 整首');
});

test('停止或切入逐句学时，取消回调不会递归重启播放', () => {
  const run = queueHarness();
  run.context.startQueue();
  const previous = run.active();
  run.context.stopQueue();
  assert.equal(run.stops(), 1);
  assert.equal(run.context.queue, null);
  previous.onEnd();
  previous.onCancel();
  assert.deepEqual(run.calls, [0]);
  assert.equal(run.stops(), 1);
});

test('共享录音播放器管理高亮，不再监听并改写行样式', () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning-refined.js'), 'utf8');
  assert.doesNotMatch(source, /new MutationObserver/);
  assert.doesNotMatch(source, /highlightTimer|new Audio/);
});
