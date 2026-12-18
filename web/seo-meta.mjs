export const BRAND = '粤唱粤识 SingCanton';
export const ORIGIN = 'https://singcanton.com';
const HOME_DESCRIPTION = '粤唱粤识 SingCanton，跟着喜欢的粤语歌学粤语。搜索歌曲与歌手，查看歌词、逐字粤拼和词义，从读懂一句歌词开始。';
const sections = {
  'about/index.html': ['关于与联系', '从喜欢的歌开始，慢慢听懂粤语。了解粤唱粤识 SingCanton，也欢迎联系我，分享建议、反馈读音与释义问题，或聊聊合作。'],
  'contact/index.html': ['关于与联系', '从喜欢的歌开始，慢慢听懂粤语。了解粤唱粤识 SingCanton，也欢迎联系我，分享建议、反馈读音与释义问题，或聊聊合作。'],
  'songs/catalog.html': ['完整歌曲目录', '浏览粤唱粤识 SingCanton 的完整粤语歌曲目录，按歌名找到歌词、粤拼与学习页面。'],
  'learn/index.html': ['粤语课堂', '在粤唱粤识 SingCanton 练习日常粤语情景对话、常用词汇与粤拼六声，支持逐句点读和录音练习。'],
  'artists/index.html': ['歌手档案', '在粤唱粤识 SingCanton 认识粤语歌手的音乐风格与代表作品，从喜欢的歌手开始探索粤语歌曲。'],
  'credits/index.html': ['来源与致谢', '查看粤唱粤识 SingCanton 的歌词、粤拼、词典、封面与发音素材来源及授权说明。'],
  'words/index.html': ['我的单词卡', '在粤唱粤识 SingCanton 查看本设备收藏的粤语词汇、粤拼与释义。'],
  'account/index.html': ['我的学习库', '在粤唱粤识 SingCanton 管理个人学习记录、收藏歌曲和生词。'],
  'support/index.html': ['支持我们', '了解如何支持粤唱粤识 SingCanton 的粤语歌曲学习项目。'],
};
const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'is').exec(tag)?.[2];
export const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const decode = value => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>');
export const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const canonicalPath = relative => '/' + (relative.startsWith('song/') ? relative : relative.replace(/index\.html$/, ''));

export function pageMetadata(html, relative) {
  const home = ['index.html', 'songs/index.html'].includes(relative);
  let title, description;
  if (home) { title = BRAND; description = HOME_DESCRIPTION; }
  else if (/^song\/[a-z0-9-]+\/index\.html$/.test(relative)) {
    const match = /<script\b(?=[^>]*\bid=["']song-data["'])[^>]*>([\s\S]*?)<\/script>/i.exec(html);
    if (!match) throw new Error(`Missing song metadata: ${relative}`);
    const song = JSON.parse(match[1]);
    if (!song.title || !song.artist) throw new Error(`Missing song title or artist: ${relative}`);
    title = `${BRAND} · ${song.title} - ${song.artist}`;
    description = `在${BRAND} 学习${song.artist}的《${song.title}》，查看粤语歌词、逐字粤拼与词义。${song.audioReady ? '支持发音点读与逐句播放，从喜欢的歌开始练习粤语。' : '从读懂歌词开始，认识歌曲中的粤语表达。'}`;
  } else if (sections[relative]) {
    title = `${BRAND} · ${sections[relative][0]}`;
    description = sections[relative][1];
  } else if (/^artists\/[a-z0-9-]+\/index\.html$/.test(relative)) {
    const original = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '歌手档案';
    const label = decode(original).replace(/粤唱粤识\s*SingCanton|唱懂粤语|SingCanton/g, '').replace(/^[\s·|—-]+|[\s·|—-]+$/g, '');
    title = `${BRAND} · ${label}`;
    description = `在${BRAND}认识${label}，探索代表歌曲与粤语歌词学习内容。`;
  } else return null;
  const redirect = relative === 'contact/index.html';
  const url = ORIGIN + (home ? '/songs/' : redirect ? '/about/' : canonicalPath(relative));
  const privatePage = ['account/index.html', 'words/index.html'].includes(relative);
  return {title, description, url, home, privatePage, redirect};
}

// The song source generator uses the original metadata. Deployment passes
// richer metadata computed with the full catalog and classroom available.
export function applySeo(html, relative, meta = pageMetadata(html, relative)) {
  if (!meta) return html;
  // The historical complete catalog used an implicit head/body.
  if (!/<head\b/i.test(html) && relative === 'songs/catalog.html') {
    html = html.replace(/(<html\b[^>]*>)([\s\S]*?)(<main\b)/i, '$1<head>$2</head><body>$3').replace(/<\/html>/i, '</body></html>');
  }
  if (!/<head\b[^>]*>[\s\S]*?<\/head>/i.test(html)) throw new Error(`Missing head: ${relative}`);
  return html.replace(/(<head\b[^>]*>)([\s\S]*?)(<\/head>)/i, (_, open, original, close) => {
    let head = original.replace(/\s*<!-- singcanton-seo:start -->[\s\S]*?<!-- singcanton-seo:end -->\s*/g, '\n');
    head = head.replace(/<title\b[^>]*>[\s\S]*?<\/title>\s*/gi, '');
    head = head.replace(/<meta\b[^>]*>\s*/gi, tag => {
      const name = (attr(tag, 'name') || attr(tag, 'property') || '').toLowerCase();
      return ['description', 'application-name', 'og:title', 'og:description', 'og:site_name', 'og:url', 'og:type', 'og:locale', 'og:image', 'og:image:alt', 'twitter:image', 'twitter:image:alt', 'twitter:title', 'twitter:description', 'twitter:card'].includes(name) || meta.privatePage && name === 'robots' ? '' : tag;
    });
    head = head.replace(/<link\b[^>]*>\s*/gi, tag => attr(tag, 'rel')?.toLowerCase() === 'canonical' ? '' : tag);
    const tags = [
      '<!-- singcanton-seo:start -->',
      `<title>${escape(meta.title)}</title>`,
      `<meta name="description" content="${escape(meta.description)}">`,
      `<meta name="application-name" content="${BRAND}">`,
      `<link rel="canonical" href="${escape(meta.url)}">`,
      `<meta property="og:site_name" content="${BRAND}">`,
      '<meta property="og:type" content="website">',
      `<meta property="og:locale" content="${meta.language === 'en' ? 'en_US' : 'zh_CN'}">`,
      `<meta property="og:title" content="${escape(meta.title)}">`,
      `<meta property="og:description" content="${escape(meta.description)}">`,
      `<meta property="og:url" content="${escape(meta.url)}">`,
      `<meta name="twitter:card" content="${meta.wideImage ? 'summary_large_image' : 'summary'}">`,
      `<meta name="twitter:title" content="${escape(meta.title)}">`,
      `<meta name="twitter:description" content="${escape(meta.description)}">`,
    ];
    if (meta.privatePage) tags.push('<meta name="robots" content="noindex,follow">');
    if (meta.image) {
      tags.push(`<meta property="og:image" content="${escape(meta.image)}">`,
        `<meta property="og:image:alt" content="${escape(meta.imageAlt)}">`,
        `<meta name="twitter:image" content="${escape(meta.image)}">`,
        `<meta name="twitter:image:alt" content="${escape(meta.imageAlt)}">`);
    }
    if (meta.graph) tags.push(`<script type="application/ld+json">${json({'@context':'https://schema.org','@graph':meta.graph})}</script>`);
    else if (meta.home) tags.push(`<script type="application/ld+json">${json({'@context':'https://schema.org','@type':'WebSite',name:BRAND,alternateName:['粤唱粤识','SingCanton'],url:ORIGIN+'/'})}</script>`);
    tags.push('<!-- singcanton-seo:end -->');
    return open + head.trimEnd() + '\n  ' + tags.join('\n  ') + '\n' + close;
  });
}

export function sitemap(paths) {
  const urls = [...new Set(paths.filter(p => !['index.html', 'contact/index.html'].includes(p)).map(p => ORIGIN + canonicalPath(p)))].sort();
  if (urls.length > 50000) throw new Error('Split the sitemap before publishing more than 50,000 URLs.');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n') + '\n</urlset>\n';
}
