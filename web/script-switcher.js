(function () {
  'use strict';
  if (window.__singcantonScriptSwitcher) return;
  window.__singcantonScriptSwitcher = true;

  const base = new URL('.', document.currentScript.src);
  if (!document.querySelector('[data-site-typography-style]')) {
    const style = document.createElement('link'); style.rel = 'stylesheet';
    style.href = new URL('site-typography.css', base).href; style.dataset.siteTypographyStyle = '';
    document.head.append(style);
  }
  if (!window.SingCantonTypography && !document.querySelector('[data-site-typography-script]')) {
    const script = document.createElement('script'); script.src = new URL('site-typography.js', base).href;
    script.dataset.siteTypographyScript = ''; document.head.append(script);
  }
  function ensureStyle(marker, file) {
    if (document.querySelector(`[${marker}]`)) return;
    const style = document.createElement('link'); style.rel = 'stylesheet';
    style.href = new URL(file, base).href; style.setAttribute(marker, ''); document.head.append(style);
  }
  ensureStyle('data-script-switcher-style', 'script-switcher.css');
  ensureStyle('data-site-header-style', 'site-header.css');
  const headerReady = document.querySelector('[data-site-header]') ? Promise.resolve() : new Promise(resolve => {
    const script = document.createElement('script'); script.src = new URL('site-header.js', base).href;
    script.onload = () => {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resolve, {once:true});
      else resolve();
    };
    script.onerror = resolve; document.head.append(script);
  });

  const key = 'singcanton-script';
  let mode = 'simplified';
  try { mode = localStorage.getItem(key) === 'traditional' ? 'traditional' : 'simplified'; } catch (_) {}
  document.documentElement.dataset.script = mode;
  document.documentElement.lang = mode === 'traditional' ? 'zh-Hant-HK' : 'zh-Hans';

  const library = document.createElement('script');
  library.fetchPriority = 'low';
  library.src = new URL('opencc.full.js', base).href;
  library.onload = () => headerReady.then(initialize);
  document.head.append(library);

  function initialize() {
    const toSimplified = OpenCC.Converter({ from: 'hk', to: 'cn' });
    const toTraditional = OpenCC.Converter({ from: 'cn', to: 'hk' });
    const titleSource = document.title;
    const originals = new WeakMap();
    const attributes = new WeakMap();
    const observedAttributes = ['placeholder', 'title', 'aria-label', 'alt'];
    const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE', 'OPTION']);
    const convert = value => mode === 'traditional' ? toTraditional(value) : toSimplified(value);

    function apply(root) {
      if (root.nodeType === Node.TEXT_NODE) {
        convertText(root);
        return;
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) convertText(node);
      const elements = root.nodeType === Node.ELEMENT_NODE ? [root, ...root.querySelectorAll('*')] : root.querySelectorAll('*');
      for (const element of elements) {
        if (element.closest('[data-script-switcher]')) continue;
        let saved = attributes.get(element);
        if (!saved) { saved = {}; attributes.set(element, saved); }
        for (const name of observedAttributes) {
          if (!element.hasAttribute(name)) continue;
          const value = element.getAttribute(name);
          const previous = saved[name];
          const source = previous && previous.rendered === value ? previous.source : value;
          const rendered = convert(source);
          saved[name] = { source, rendered };
          if (value !== rendered) element.setAttribute(name, rendered);
        }
      }
    }

    function convertText(node) {
      if (!node.parentElement || node.parentElement.closest('[data-script-switcher]') || skipTags.has(node.parentElement.tagName)) return;
      const previous = originals.get(node);
      const source = previous && previous.rendered === node.nodeValue ? previous.source : node.nodeValue;
      const rendered = convert(source);
      originals.set(node, { source, rendered });
      if (node.nodeValue !== rendered) node.nodeValue = rendered;
    }

    const nav = document.querySelector('.site-header-inner, .library-nav, .top .nav');
    let buttons = [];
    if (nav) {
      const group = nav.querySelector('[data-script-switcher]') || document.createElement('div');
      group.className = 'script-switcher';
      group.dataset.scriptSwitcher = '';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '简繁文字切换');
      for (const [value, label] of [['simplified', '简体'], ['traditional', '繁體']]) {
        const button = group.querySelector(`[data-mode="${value}"]`) || document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.dataset.mode = value;
        button.addEventListener('click', () => setMode(value));
        group.append(button);
        buttons.push(button);
      }
      nav.append(group);
    }

    const observer = new MutationObserver(records => {
      observer.disconnect();
      const changed = new Set();
      for (const record of records) {
        if (record.type === 'childList') record.addedNodes.forEach(node => changed.add(node));
        else changed.add(record.target);
      }
      changed.forEach(node => { if (node.isConnected) apply(node); });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: observedAttributes });
    });
    function render() {
      observer.disconnect();
      document.documentElement.dataset.script = mode;
      document.documentElement.lang = mode === 'traditional' ? 'zh-Hant-HK' : 'zh-Hans';
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
      apply(document.body);
      document.title = convert(titleSource);
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: observedAttributes });
    }
    function setMode(next) {
      if (mode === next) return;
      mode = next;
      try { localStorage.setItem(key, mode); } catch (_) {}
      render();
    }
    render();
    window.addEventListener('storage', event => {
      if (event.key === key) {
        mode = event.newValue === 'traditional' ? 'traditional' : 'simplified';
        render();
      }
    });
  }
})();
