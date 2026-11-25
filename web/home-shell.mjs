import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {renderHomePreview} from './songs/home-preview.mjs';

// Produce the final first-screen markup at build time, before any browser scripts run.
export function createHomeShell(root) {
  const version = file => createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex').slice(0, 12);
  const asset = file => `/${file}?v=${version(file)}`;
  const source = fs.readFileSync(path.join(root, 'site-header.js'), 'utf8');
  const template = source.match(/header\.innerHTML = `([\s\S]*?)`;/)?.[1];
  if (!template) throw new Error('Shared header template is missing');
  const controls = `<button type="button" class="music-theme-toggle" data-music-theme aria-label="切换到浅色模式" aria-pressed="true">☀</button>
    <div class="script-switcher" data-script-switcher role="group" aria-label="简繁文字切换"><button type="button" data-mode="simplified" aria-pressed="true">简体</button><button type="button" data-mode="traditional" aria-pressed="false">繁體</button></div>`;
  const header = '<header class="site-header site-header-expanded" data-site-header>' + template
    .replace('class="site-header-brand"', 'class="site-header-brand" href="/"')
    .replace('<img width="165"', '<img src="/logo.png" width="165"')
    .replace('data-header-artists>', 'data-header-artists href="/artists/">')
    .replace('data-header-learn>', 'data-header-learn href="/learn/">')
    .replace('data-header-about>', 'data-header-about href="/about/">')
    .replace('method="get"', 'method="get" action="/songs/"')
    .replace('<input class="site-header-search"', '<input id="library-search" class="site-header-search"')
    .replace(/\s*<\/div>$/, controls + '</div>') + '</header>';
  const init = `<script data-home-preferences>(function(){
    var d=document.documentElement,s={};try{s=localStorage}catch(_){}
    function get(k){try{return s.getItem(k)}catch(_){return null}}
    d.dataset.siteTheme=get('singcanton:music-theme')==='light'?'light':'dark';
    d.dataset.siteFont=get('singcanton-lyric-font')==='song'?'song':'sans';
    d.dataset.script=get('singcanton-script')==='traditional'?'traditional':'simplified';
    d.lang=d.dataset.script==='traditional'?'zh-Hant-HK':'zh-Hans';
    var q=new URLSearchParams(location.search);
    d.dataset.libraryView=['mood','era','artist','q','collection','sort','view'].some(function(k){return q.has(k)})?'results':'home';
  })();</script>`;
  const styles = [['script-switcher.css','data-script-switcher-style'],['site-typography.css','data-site-typography-style'],['site-header.css','data-site-header-style'],['music-theme.css','data-music-theme-style']]
    .map(([file, marker]) => `<link rel="stylesheet" href="${asset(file)}" ${marker}>`).join('\n');
  const scripts = ['site-typography.js','site-header.js','script-switcher.js'].map(file => `<script defer src="${asset(file)}"${file==='site-typography.js'?' data-site-typography-script':''}></script>`).join('\n');
  const head = `<!-- home-shell:start -->\n${init}\n${styles}\n${scripts}\n<style>
    html[data-library-view] #static-song-links{display:none}
    html[data-library-view="home"] #library-app{min-height:100vh}
    html[data-library-view="home"] #library-moods,html[data-library-view="results"] .library-intro{display:none}
    html[data-script="traditional"] .site-header .script-switcher [data-mode="traditional"],html[data-script="simplified"] .site-header .script-switcher [data-mode="simplified"]{background:var(--music-accent);color:var(--music-page)}
    html[data-script="traditional"] .site-header .script-switcher [data-mode="simplified"],html[data-script="simplified"] .site-header .script-switcher [data-mode="traditional"]{background:transparent;color:inherit}
    @media(min-width:1101px){.music-home .home-pronunciation{min-height:480px}}
    @media(min-width:851px) and (max-width:1100px){.music-home .home-pronunciation{min-height:440px}}
    @media(max-width:700px){.music-home .site-header .site-header-inner{grid-template-rows:48px 44px 44px}}
  </style>\n<!-- home-shell:end -->`;
  return html => {
    let result = html.replace(/<!-- home-shell:start -->[\s\S]*?<!-- home-shell:end -->\s*/g,'')
      .replace(/<script\b[^>]*src=["'][^"']*\/(?:site-header|site-typography|script-switcher)\.js(?:\?[^"']*)?["'][^>]*><\/script>\s*/g,'');
    result = result.replace('</head>', head + '\n</head>');
    result = result.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, header);
    result = result.replace(/<section id="home-pronunciation"[^>]*>[\s\S]*?<\/section>/,
      '<section id="home-pronunciation" class="home-pronunciation" aria-label="試一句粵語發音">'+renderHomePreview()+'</section>');
    result = result.replace(/<!-- home-controls:start -->[\s\S]*?<!-- home-controls:end -->/g,'');
    result = result.replace('</header>', `</header><!-- home-controls:start --><script>
      document.body.classList.toggle('music-home-view',document.documentElement.dataset.libraryView!=='results');
      var header=document.querySelector('[data-site-header]');
      header.querySelector('[data-site-font-select]').value=document.documentElement.dataset.siteFont;
      if(document.documentElement.dataset.siteTheme==='light'){var t=header.querySelector('[data-music-theme]');t.textContent='☾';t.setAttribute('aria-label','切换到深色模式');t.setAttribute('aria-pressed','false')}
      header.querySelectorAll('[data-mode]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.mode===document.documentElement.dataset.script))});
    </script><!-- home-controls:end -->`);
    return result;
  };
}
