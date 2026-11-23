(function () {
  'use strict';
  if (window.__singcantonSupport) return;
  window.__singcantonSupport = true;
  const base = new URL('.', document.currentScript.src);
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('support.css', base).href;
  document.head.append(style);

  function mount() {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'sc-support-trigger';
    trigger.textContent = '♡ 支持本站';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'sc-support-dialog');
    const footer = document.createElement('footer');
    footer.className = 'sc-support-footer';
    footer.append(trigger);
    const homePaths = [base.pathname, new URL('index.html', base).pathname, new URL('songs/', base).pathname, new URL('songs/index.html', base).pathname];
    if (homePaths.includes(location.pathname) || location.pathname === new URL('songs', base).pathname) document.body.append(footer);
    const floating = trigger.cloneNode(true);
    floating.className = 'sc-support-floating';
    floating.textContent = '♡';
    floating.setAttribute('aria-label', '支持本站，请我饮杯茶');
    floating.title = '支持本站';
    document.body.append(floating);

    const dialog = document.createElement('dialog');
    dialog.id = 'sc-support-dialog';
    dialog.className = 'sc-support-dialog';
    dialog.setAttribute('aria-labelledby', 'sc-support-title');
    dialog.setAttribute('aria-describedby', 'sc-support-intro');
    dialog.innerHTML = `
      <button type="button" class="sc-support-close" aria-label="关闭支持弹窗" autofocus>×</button>
      <div class="sc-support-icon" aria-hidden="true">☕</div>
      <h2 id="sc-support-title">请我饮杯茶</h2>
      <p id="sc-support-intro">如果 SingCanton 帮你学会了一句粤语，或唱懂了一首歌，欢迎请我饮杯茶。</p>
      <p>你的支持会帮助我继续维护网站、整理歌曲学习内容和完善读音。</p>
      <fieldset class="sc-support-amounts"><legend>选择支持金额（人民币）</legend>
        ${[1, 5, 10, 20, 30].map(amount => `<label><input type="radio" name="sc-support-amount" value="${amount}" ${amount === 5 ? 'checked' : ''}><span>¥${amount}</span></label>`).join('')}
      </fieldset>
      <p class="sc-support-selection" aria-live="polite"></p>
      <div class="sc-support-methods" aria-label="收款方式"></div>
      <p class="sc-support-note">自愿支持，量力而行。谢谢你让这个小站继续成长。</p>
      <a class="sc-support-github" href="https://github.com/Naissy" target="_blank" rel="noopener noreferrer">我的 GitHub ↗</a>`;
    document.body.append(dialog);
    const selection = dialog.querySelector('.sc-support-selection');
    const update = () => {
      const amount = dialog.querySelector('input:checked').value;
      selection.textContent = `你选择了 ¥${amount}。扫码后，请在支付应用中填写这个金额。`;
    };
    dialog.querySelector('fieldset').addEventListener('change', update);
    update();
    trigger.addEventListener('click', () => dialog.showModal());
    floating.addEventListener('click', () => dialog.showModal());
    dialog.querySelector('.sc-support-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
    let opener = trigger;
    for (const button of [trigger, floating]) button.addEventListener('click', () => { opener = button; });
    dialog.addEventListener('close', () => opener.focus());

    const methods = dialog.querySelector('.sc-support-methods');
    methods.textContent = '收款方式准备中，感谢你的支持。';
    fetch(new URL('support-config.json', base))
      .then(response => { if (!response.ok) throw new Error('Unavailable'); return response.json(); })
      .then(config => {
        for (const [key, title] of [['wechat', '微信支付'], ['alipay', '支付宝']]) {
          const path = config[key];
          if (typeof path !== 'string' || !path) continue;
          const url = new URL(path, base);
          if (url.origin !== base.origin) continue;
          const section = document.createElement('section');
          section.className = 'sc-support-method';
          const heading = document.createElement('h3');
          heading.textContent = title;
          const img = document.createElement('img');
          img.alt = `${title}收款码`;
          img.width = 828; img.height = 1124;
          const save = document.createElement('a');
          save.href = url.href; save.download = url.pathname.split('/').pop();
          save.textContent = '保存收款码';
          const hint = document.createElement('p');
          hint.textContent = '用另一台设备扫码，或保存后在支付应用中从相册识别。付款前请核对收款人及金额。';
          section.append(heading, img, save, hint);
          img.onload = () => {
            if (!methods.querySelector('section')) methods.replaceChildren();
            methods.append(section);
          };
          img.src = url.href;
        }
      }).catch(() => { /* Keep the honest unavailable state when configuration cannot load. */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
