export const INITIALS = 'b p m f d t n l g k ng h gw kw w z c s j'.split(' ');
export const FINALS = 'aa aai aau aam aan aang aap aat aak a ai au am an ang ap at ak e ei eu em en eng ep et ek i iu im in ing ip it ik o oi ou on ong ot ok oe oeng oek oet eoi eon eot u ui un ung ut uk um up yu yun yut m ng'.split(' ');
export function parseSyllable(value) {
  if (typeof value !== 'string') return null;
  const match = /^([a-z]+)([1-6])$/.exec(value);
  if (!match) return null;
  const [, body, digit] = match, tone = Number(digit);
  const initial = ['m', 'ng'].includes(body) ? '' : [...INITIALS].sort((a,b) => b.length-a.length).find(x => body.startsWith(x)) || '';
  const final = body.slice(initial.length);
  if ((initial && ['m','ng'].includes(final)) || !FINALS.includes(final) || (/[ptk]$/.test(final) && ![1,3,6].includes(tone))) return null;
  return { initial, final, tone };
}
export function alignUnits(text, readings) {
  const chars = Array.from(text);
  if (!Array.isArray(readings) || chars.length !== readings.length) throw new Error('字与粤拼数量不一致');
  return chars.map((character, i) => ({character, jyutping: readings[i]}));
}
export function validateContent(data, sources, {release = false} = {}) {
  const errors = [], fail = message => errors.push(message);
  if (!data || data.version !== 1 || !Array.isArray(sources)) return ['无效的内容版本或来源清单'];
  const tables = ['categories','lessons','dialogue_lines','vocabulary','jyutping_syllables','audio_assets'];
  for (const table of tables) if (!Array.isArray(data[table])) fail(`缺少 ${table}`);
  if (errors.length) return errors;
  const sourceMap = new Map(sources.map(s => [s.id,s]));
  const maps = {};
  for (const table of tables) {
    maps[table] = new Map();
    for (const item of data[table]) {
      if (!item || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(item.id)) {fail(`${table}: ID 无效`);continue;}
      if (maps[table].has(item.id)) fail(`${table}: 重复 ID ${item.id}`);
      maps[table].set(item.id,item);
    }
  }
  const provenance = item => {
    const p = item.provenance, source = sourceMap.get(p?.source_id);
    if (!source || !['text-only','runtime-only'].includes(source.permission) || !source.revision || p.revision !== source.revision || !p.locator || !Array.isArray(p.modifications)) fail(`${item.id}: 来源不可导入或版本不匹配`);
    const review = item.review;
    if (!review || !['pending','reviewed'].includes(review.status)) fail(`${item.id}: 审校状态缺失`);
    if (review?.issues !== undefined && (!Array.isArray(review.issues) || review.issues.some(issue => !issue || issue.type !== 'checked-tone-review' || !Number.isInteger(issue.index) || issue.index < 0 || item.units?.[issue.index]?.character !== issue.character || item.units?.[issue.index]?.jyutping !== issue.reading))) fail(`${item.id}: 审校标记无效`);
    if (review?.status === 'reviewed' && (!review.reviewer?.trim() || !Number.isFinite(Date.parse(review.reviewed_at)))) fail(`${item.id}: 审校签名缺失`);
    if (release && review?.status !== 'reviewed') fail(`${item.id}: 尚未人工审校`);
  };
  for (const item of [...data.dialogue_lines,...data.vocabulary,...data.jyutping_syllables]) {
    provenance(item);
    if (!item.text || !Array.isArray(item.units) || item.units.map(u=>u.character).join('') !== item.text) {fail(`${item.id}: 字符对齐失败`);continue;}
    // Preserve explicitly flagged upstream checked-tone-2 readings in drafts.
    // This never approves their pronunciation, fixes them, or permits release.
    const flagged=(u,index)=>!release&&item.provenance?.source_id==='learner-v2'&&item.review?.status==='pending'&&
      /[ptk]2$/.test(u.jyutping)&&parseSyllable(u.jyutping.replace(/2$/,'3'))&&
      item.original_units?.[index]?.character===u.character&&item.original_units[index].jyutping===u.jyutping&&
      Array.isArray(item.review.issues)&&item.review.issues.some(issue=>issue?.type==='checked-tone-review'&&issue.index===index&&issue.character===u.character&&issue.reading===u.jyutping);
    if (item.units.some((u,index)=>Array.from(u.character).length!==1 || typeof u.jyutping!=='string' || (u.jyutping && !parseSyllable(u.jyutping)&&!flagged(u,index)) || (/\p{Script=Han}/u.test(u.character) && !u.jyutping))) fail(`${item.id}: 漏拼、无效粤拼或入声声调错误`);
    if (!Array.isArray(item.original_units) || item.original_units.map(u=>u.character).join('') !== item.text) fail(`${item.id}: 缺少原始标注`);
    if (item.jyutping !== item.units.map(u=>u.jyutping).filter(Boolean).join(' ')) fail(`${item.id}: 整句粤拼与逐字标注不一致`);
    if (!maps.audio_assets.has(item.audio_id)) fail(`${item.id}: 音频引用无效`);
  }
  for (const c of data.categories) if (!c.title || !['scenario','vocabulary'].includes(c.kind)) fail(`${c.id}: 分类无效`);
  for (const l of data.lessons) {
    if(!Number.isInteger(l.level)||l.level<1)fail(`${l.id}: 难度必须是正整数`);
    if(l.preview_sentence_id!==undefined&&!l.line_ids?.includes(l.preview_sentence_id))fail(`${l.id}: 预览句引用错误`);
    if(l.hue!==undefined&&(!Number.isFinite(l.hue)||l.hue<0||l.hue>360))fail(`${l.id}: 图标色相无效`);
    if(l.order!==undefined&&(!Number.isInteger(l.order)||l.order<0))fail(`${l.id}: 显示顺序无效`);
    if (maps.categories.get(l.category_id)?.kind !== 'scenario' || !l.title || !Array.isArray(l.line_ids) || !l.line_ids.length || new Set(l.line_ids).size !== l.line_ids.length) fail(`${l.id}: 课程无效`);
    else l.line_ids.forEach((id,index) => { const line=maps.dialogue_lines.get(id); if (!line || line.lesson_id!==l.id || line.order!==index) fail(`${l.id}: 台词顺序或引用错误`); });
  }
  for (const l of data.dialogue_lines) {
    if (!maps.lessons.get(l.lesson_id)?.line_ids.includes(l.id) || !l.speaker || !l.translation) fail(`${l.id}: 孤立或不完整台词`);
    if (!Array.isArray(l.vocabulary_ids) || l.vocabulary_ids.some(id=>!maps.vocabulary.has(id))) fail(`${l.id}: 词汇引用无效`);
  }
  for (const v of data.vocabulary) if (maps.categories.get(v.category_id)?.kind !== 'vocabulary' || !v.translation) fail(`${v.id}: 词汇分类或释义无效`);
  for (const s of data.jyutping_syllables) {
    const p=parseSyllable(s.jyutping);
    if (!p || p.initial!==s.initial || p.final!==s.final || p.tone!==s.tone || !['tone','initial','final'].includes(s.kind) || !Array.isArray(s.contour) || s.contour.length!==2 || s.contour.some(n=>n<1||n>5)) fail(`${s.id}: 音节结构无效`);
  }
  for (const a of data.audio_assets) {
    const source=sourceMap.get(a.source_id);
    // This MVP deliberately ships no third-party audio files.
    if (a.kind!=='system-tts' || a.url || a.redistribution!=='not-stored' || source?.permission!=='runtime-only') fail(`${a.id}: 音频授权未核实`);
  }
  return errors;
}
export function normalizeText(text, convert = x => x) {
  return Array.from(convert(String(text).normalize('NFKC')).toLowerCase()).filter(c=>/[\p{L}\p{N}]/u.test(c)).join('');
}
export function compareText(reference, transcript, convert) {
  const a=Array.from(normalizeText(reference,convert)), b=Array.from(normalizeText(transcript,convert));
  if (a.length>500 || b.length>500) throw new Error('请比较不超过 500 字的短句');
  const rows=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=0;i<=a.length;i++) rows[i][0]=i;
  for(let j=0;j<=b.length;j++) rows[0][j]=j;
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+(a[i-1]!==b[j-1]));
  const diff=[];let i=a.length,j=b.length;
  while(i||j){
    if(i&&j&&rows[i][j]===rows[i-1][j-1]+(a[i-1]!==b[j-1])) {diff.push({kind:a[i-1]===b[j-1]?'equal':'replace',expected:a[--i],actual:b[--j]});}
    else if(i&&rows[i][j]===rows[i-1][j]+1) diff.push({kind:'missing',expected:a[--i],actual:''});
    else diff.push({kind:'extra',expected:'',actual:b[--j]});
  }
  return {diff:diff.reverse(),distance:rows[a.length][b.length],empty:!b.length};
}
export function createFavorites(storage,key='singcanton:learning:v1:favorites') {
  function read() {const raw=storage.getItem(key);const value=raw?JSON.parse(raw):[];if(!Array.isArray(value)||!value.every(x=>typeof x==='string'))throw new Error('课程收藏数据损坏，未覆盖旧数据');return new Set(value);}
  return {read,toggle(id){const next=read();next.has(id)?next.delete(id):next.add(id);storage.setItem(key,JSON.stringify([...next]));return next.has(id);}};
}
