const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('粤拼工具只在提交时加载词库并显示结果', async () => {
  const source = fs.readFileSync(path.join(__dirname, 'jyutping-tool.js'), 'utf8');
  const nodes = new Map();
  const makeNode = () => ({hidden: true, children: [], addEventListener(name, fn) { this[name] = fn; }, append(...items) { this.children.push(...items); }, replaceChildren(...items) { this.children = items; }});
  for (const id of ['jyutping-form','jyutping-input','jyutping-result','jyutping-characters','jyutping-text','jyutping-status']) nodes.set(id, makeNode());
  nodes.get('jyutping-input').value = '你好';
  const scripts = [];
  const context = {
    document: {getElementById: id => nodes.get(id), createElement: makeNode, createDocumentFragment: makeNode, head: {append(node) { scripts.push(node); }}},
    window: {}
  };
  vm.runInNewContext(source, context);
  assert.equal(scripts.length, 0);
  let prevented = false;
  nodes.get('jyutping-form').submit({preventDefault() { prevented = true; }});
  assert.equal(prevented, true);
  assert.equal(scripts.length, 1);
  Object.assign(context.window.exports, {getJyutpingList() { return [['你','nei5'],['好','hou2']]; }, getJyutping() { return '你(nei5)好(hou2)'; }});
  scripts[0].onload();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes.get('jyutping-result').hidden, false);
  assert.equal(nodes.get('jyutping-text').textContent, '你(nei5)好(hou2)');
});
