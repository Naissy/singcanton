const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function renderer() {
  const element = tag => ({tag, children: [], dataset: {}, attrs: {}, style: {setProperty(k, v) { this[k] = v; }},
    append(...nodes) { this.children.push(...nodes); }, setAttribute(k, v) { this.attrs[k] = v; }});
  const calls = [];
  const context = {
    document: {createElement: element, createElementNS: (_, tag) => element(tag)},
    dictionary: {placements: [[]]}, showDictionary() {},
    makeButton: (text, className, action) => Object.assign(element('button'), {textContent: text, className, action}),
    playPronunciation(...args) { calls.push(args); }
  };
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  vm.runInNewContext(source.slice(source.indexOf('function makeCharacters('), source.indexOf('function render(){')), context);
  return {render: context.makeCharacters, calls};
}
const all = node => [node, ...node.children.flatMap(all)];

test('六声线和数字使用已校订粤拼，点击仍传给微软播放器', () => {
  const run = renderer();
  const units = ['詩', '史', '試', '時', '市', '事'].map((character, i) => ({character, jyutping: `si${i + 1}`, candidates: ['si1']}));
  const chars = run.render({text: '詩史試時市事', units}, 0);
  const cells = chars.children;
  assert.deepEqual(cells.map(cell => cell.dataset.lyricTone), ['1', '2', '3', '4', '5', '6']);
  const paths = [];
  cells.forEach((cell, i) => {
    const nodes = all(cell);
    const jp = nodes.find(n => n.className === 'jp');
    assert.equal(jp.textContent, 'si');
    assert.equal(jp.children[0].textContent, String(i + 1));
    paths.push(nodes.find(n => n.tag === 'path').attrs.d);
    jp.action();
    assert.equal(run.calls[i][0], units[i]);
    assert.equal(run.calls[i][1], 0);
    assert.equal(run.calls[i][2], chars);
  });
  assert.equal(new Set(paths).size, 6);
});

test('紧凑单行布局保留英文单词的高亮范围', () => {
  const run = renderer();
  const text = '今 Cream cheese 好';
  const units = [...text].map(character => ({character, jyutping: character === '今' ? 'gam1' : character === '好' ? 'hou2' : '', candidates: []}));
  const chars = run.render({text, units}, 0);
  const words = chars.children.filter(n => n.className === 'latin-line');
  assert.deepEqual(words.map(n => [n.textContent, n.dataset.readingIndex, n.dataset.readingEnd]), [['Cream', 2, 7], ['cheese', 8, 14]]);
  const total = chars.children.reduce((sum, cell) => sum + (cell.tag === 'ruby' ? 1 : cell.style['--lyric-run-units']), 0);
  assert.ok(Math.abs(total - chars.style['--lyric-units']) < 1e-8);
});

test('所有学习读音入口不再引用旧本地音节库或音源切换', () => {
  for (const file of ['learning.js', 'learning-refined.js']) {
    const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
    assert.doesNotMatch(source, /jyutping-audio|playLocalSyllableLine|setSource\(/, file);
  }
});
