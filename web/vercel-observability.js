// Vercel's static HTML integration; Analytics tracks client-side navigation.
if (!window.__singcantonObservability) {
  window.__singcantonObservability = true;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
  // Keep free text, lesson IDs and song choices out of analytics URLs.

  function redact(event) {
    try {
      const url = new URL(event.url, location.origin);
      url.search = url.hash = '';
      url.pathname = url.pathname.replace(/^\/(song|artists|learn)\/.*$/, '/$1/');
      return {...event, url: url.href};
    } catch { return null; }
  }
  window.va('beforeSend', redact);
  window.si('beforeSend', redact);
  for (const src of ['/_vercel/insights/script.js', '/_vercel/speed-insights/script.js']) {
    const script = document.createElement('script');
    script.defer = true;
    script.src = src;
    document.head.appendChild(script);
  }
  (() => {
    const channels = ['xiaohongshu','instagram','tiktok','organic','direct','other'];
    const actions = ['tap','line','spoken','listen','repeat','vocab_repeat'];
    const key = 'sc:metrics:v1';
    const host = location.hostname;
    if (!['singcanton.com','www.singcanton.com'].includes(host) ||
        navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

    function source() {
      const params = new URLSearchParams(location.search);
      const tag = params.get('utm_source')?.toLowerCase();
      if (tag) return channels.slice(0,3).includes(tag) ? tag : 'other';
      if (!document.referrer) return 'direct';
      const ref = new URL(document.referrer).hostname;
      if (ref === host) return 'direct';
      const from = domain => ref === domain || ref.endsWith('.' + domain);
      if (from('xiaohongshu.com') || from('xhslink.com')) return 'xiaohongshu';
      if (from('instagram.com')) return 'instagram';
      if (from('tiktok.com')) return 'tiktok';
      if (['gclid','msclkid','utm_medium'].some(k=>params.has(k))) return 'other';
      return ['google.com','google.com.hk','google.co.uk','google.com.tw','google.de',
        'bing.com','baidu.com','duckduckgo.com','search.yahoo.com','sogou.com'].some(from)
        ? 'organic' : 'other';
    }

    function track(action) {
      try {
        const now = Date.now();
        const day = new Date(now + 8*3600000).toISOString().slice(0,10);
        let state;
        try { state = JSON.parse(sessionStorage.getItem(key)); } catch {}
        if (!channels.includes(state?.channel) || !(now-state.time < 1800000) ||
            state.day !== day || !Array.isArray(state.seen)) {
          state = {day, channel:source(), seen:[]};
        }
        const events = ['visit'];
        if (actions.includes(action)) events.push('start',action);
        if (action === 'search' || action === 'favorite') events.push(action);
        const delta = events.filter(name => !state.seen.includes(name));
        state.seen.push(...delta);
        state.time = now;
        sessionStorage.setItem(key,JSON.stringify(state));
        if (!delta.length) return;
        void fetch('/api/learning', {
          method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true,
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({channel:state.channel,events:delta})
        }).catch(()=>{});
      } catch { /* Storage or network unavailable. Never block a lesson. */ }
    }
    window.scMetric = track;
    if (document.visibilityState === 'visible') track();
    document.addEventListener('visibilitychange',()=>{
      if (document.visibilityState === 'visible') track();
    });
  })();
}
