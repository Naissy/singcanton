const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('词卡扩展数据仅在首次打开时加载，并刷新已打开的词卡', () => {
  const source = fs.readFileSync(path.join(__dirname, 'learning-refined.js'), 'utf8');
  const start = source.indexOf('const dictionaryScriptBase =');
  const end = source.indexOf('window.renderDictionaryDetails =', start);
  assert.ok(start >= 0 && end > start);
  const appended = [];
  const refreshed = [];
  const context = {
    document: {
      currentScript: {src: 'https://example.com/song/learning-refined.js'},
      head: {append(node) { appended.push(node); }},
      createElement() { return {}; }
    },
    window: {renderDictionaryDetails(...args) { refreshed.push(args); }},
    activeDictionary: ['字', 'zi6', {}, {}],
    $: () => ({open: true}),
    URL
  };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nthis.loadDictionaryExtras = loadDictionaryExtras;', context);
  assert.equal(appended.length, 0);
  context.loadDictionaryExtras();
  context.loadDictionaryExtras();
  assert.deepEqual(appended.map(node => node.src), [
    'https://example.com/song/wordshk-cards.js',
    'https://example.com/song/mandarin-glosses.js'
  ]);
  appended.forEach(node => node.onload());
  assert.equal(refreshed.length, 2);
});
