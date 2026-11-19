const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('站内页面跳转显示加载状态并在下一帧导航', () => {
  const source = fs.readFileSync(path.join(__dirname, 'navigation-progress.js'), 'utf8');
  const listeners = {};
  const frames = [];
  let bar;
  const document = {
    readyState: 'complete',
    createElement() { return {style: {}, append() {}, setAttribute() {}, hidden: true}; },
    body: {append(node) { if (node.id === 'navigation-progress') bar = node; }},
    head: {append() {}},
    addEventListener(name, handler) { listeners[name] = handler; }
  };
  const location = {href: 'https://singcanton.com/songs/', origin: 'https://singcanton.com', pathname: '/songs/', search: '', assign(url) { this.next = url; }};
  const context = {document, location, window: {addEventListener() {}}, requestAnimationFrame(fn) { frames.push(fn); }, setTimeout() { return 1; }, clearTimeout() {}, URL};
  vm.runInNewContext(source, context);
  let prevented = false;
  listeners.click({button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    target: {closest() { return {href: 'https://singcanton.com/song/example/index.html', target: '', hasAttribute() { return false; }}; }},
    preventDefault() { prevented = true; }});
  assert.equal(prevented, true);
  assert.equal(bar.hidden, false);
  assert.equal(location.next, undefined);
  frames.shift()();
  frames.shift()();
  assert.equal(location.next, 'https://singcanton.com/song/example/index.html');
});
