export const INITIAL_GROUPS=[['唇音',['b','p','m','f']],['舌尖音',['d','t','n','l']],['舌根音／喉音',['g','k','ng','h']],['圆唇舌根音',['gw','kw']],['舌尖前音',['z','c','s']],['半元音',['j','w']]];
export function reviewSummary(records){const pending=records.filter(x=>x.review.status!=='reviewed').length;return {pending,total:records.length,mixed:pending>0&&pending<records.length};}
export function filterScenes(lessons,categories,{category='',query=''}={},convert=x=>x){
  const normalize=value=>convert(value).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  const q=normalize(query),titles=new Map(categories.map(c=>[c.id,c.title]));
  return lessons.filter(l=>(!category||l.category_id===category)&&(!q||normalize(`${l.title} ${titles.get(l.category_id)||''}`).includes(q))).sort((a,b)=>(a.order??0)-(b.order??0));
}
export function matchesVocabulary(record,query,convert=x=>x){
  const normalize=value=>convert(value).normalize('NFKC').toLowerCase().replace(/\s+/g,'').trim();
  const q=normalize(query);if(!q)return true;
  return [record.text,record.translation,record.jyutping,record.jyutping.replace(/[1-6]/g,'')].some(value=>normalize(value).includes(q));
}
export function vocabularyGloss(record,convert=x=>x){const gloss=record.translation?.trim()||'';return gloss&&convert(gloss)!==convert(record.text)?convert(gloss):'';}
export function previewLine(lesson,lines){return lines.find(line=>line.id===(lesson.preview_sentence_id||lesson.line_ids[0])&&line.lesson_id===lesson.id)||null;}
export function readVocabularyQuery(url){const u=new URL(url);return {category:u.searchParams.get('cat')||'',query:u.searchParams.get('q')||''};}
export function vocabularyURL(url,category,query,saved=false){const u=new URL(url);u.hash=saved?'saved':'vocabulary';u.searchParams.set('tab',saved?'saved':'vocab');category?u.searchParams.set('cat',category):u.searchParams.delete('cat');query?u.searchParams.set('q',query):u.searchParams.delete('q');return u;}
