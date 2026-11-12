const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('喜欢你：点击荡、多、冰分别打开自己的字词卡', () => {
  const html = fs.readFileSync(path.join(__dirname, 'hei-fun-nei/index.html'), 'utf8');
  const json = id => JSON.parse(html.match(new RegExp(`<script id="${id}" type="application/json">([\\s\\S]*?)<\\/script>`))[1]);
  const song = json('song-data');
  const dictionary = json('dictionary-data');
  const lineIndex = song.lines.findIndex(line => line.text === '随处荡多冰冷');
  assert.notEqual(lineIndex, -1);

  assert.match(html, /<script src="\.\.\/learning\.js(?:\?v=[^"]+)?"><\/script>/);
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const start = source.indexOf('function makeCharacters(');
  const end = source.indexOf('function render(){', start);
  assert.ok(start >= 0 && end > start);
  const makeNode = tag => ({ tag, children: [], dataset: {}, style: {setProperty() {}}, append(...nodes) { this.children.push(...nodes); }, setAttribute() {} });
  const calls = [];
  const context = {
    document: { createElement: makeNode, createElementNS: (_, tag) => makeNode(tag) },
    dictionary,
    makeButton: (label, className, action) => ({ ...makeNode('button'), label, className, action }),
    playPronunciation() {},
    showDictionary(line, index, unitIndex) {
      const unit = line.units[unitIndex];
      const phrase = dictionary.placements[index].find(([first, length]) => unitIndex >= first && unitIndex < first + length);
      calls.push(phrase ? phrase[2] : unit.character);
    }
  };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nthis.makeCharacters = makeCharacters;', context);
  const root = context.makeCharacters(song.lines[lineIndex], lineIndex);
  const buttons = [];
  const collect = node => {
    if (node.tag === 'button' && ['han', 'word-han'].includes(node.className)) buttons.push(node);
    node.children.forEach(collect);
  };
  collect(root);
  buttons.forEach(button => button.action());
  assert.deepEqual(calls, ['随处', '随处', '荡', '多', '冰冷', '冰冷']);
});

test('共享歌曲脚本：单字按钮使用自己的索引', () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning.js'), 'utf8');
  const start = source.indexOf('function makeCharacters(');
  const end = source.indexOf('function render(){', start);
  assert.ok(start >= 0 && end > start);
  const makeNode = tag => ({ tag, children: [], dataset: {}, style: {setProperty() {}}, append(...nodes) { this.children.push(...nodes); }, setAttribute() {} });
  const calls = [];
  const context = {
    document: { createElement: makeNode, createElementNS: (_, tag) => makeNode(tag) },
    dictionary: { placements: [[]] },
    makeButton: (label, className, action) => ({ ...makeNode('button'), label, className, action }),
    playPronunciation() {},
    showDictionary(line, index, unitIndex) { calls.push(line.units[unitIndex].character); }
  };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nthis.makeCharacters = makeCharacters;', context);
  const line = { text: '荡多冰', units: ['荡', '多', '冰'].map(character => ({ character, jyutping: 'dong6', candidates: ['dong6'] })) };
  const root = context.makeCharacters(line, 0);
  const buttons = root.children.filter(node => node.tag === 'ruby').map(node => node.children.find(child => child.className === 'han'));
  buttons.forEach(button => button.action());
  assert.deepEqual(calls, ['荡', '多', '冰']);
});
