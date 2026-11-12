import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {importConversations,REVISION} from './import-conversations.mjs';
import {seedContent} from './seed.mjs';
import {validateContent} from '../../web/learn/core.mjs';
const root=new URL('../../',import.meta.url), read=p=>readFile(new URL(p,root),'utf8');
const raw=await read('scripts/learning/fixtures/conversations.json');
const manifest=JSON.parse(await read('scripts/learning/import-manifest.json'));
if(createHash('sha256').update(raw).digest('hex')!==manifest.fixture_sha256) throw new Error('导入快照已变化；请重新核对来源版本与摘要，勿沿用旧许可审计');
const imported=importConversations(JSON.parse(raw)), seed=seedContent();
if(manifest.revision!==REVISION||manifest.scope!=='all')throw new Error('来源版本或完整导入范围不一致');
for(const table of ['categories','lessons','dialogue_lines'])if(imported[table].length!==manifest.expected_counts?.[table])throw new Error(`${table}: 导入数量与已核验上游不符`);
const content={version:1,fixture_sha256:createHash('sha256').update(raw).digest('hex'),...imported,...seed,categories:[...imported.categories,...seed.categories]};
content.lessons.forEach((lesson,order)=>Object.assign(lesson,{order,icon:Array.from(lesson.title)[0],hue:[...lesson.id].reduce((n,c)=>(n*31+c.charCodeAt(0))%360,0),preview_sentence_id:lesson.line_ids[0],featured:order===0}));
for(const line of content.dialogue_lines) line.vocabulary_ids=content.vocabulary.filter(v=>line.text.includes(v.text)).map(v=>v.id);
// Reviews are separate from generated output and survive deterministic reimports.
const {applyReviews}=await import('./review.mjs');
applyReviews(content,JSON.parse(await read('scripts/learning/reviews.json')));
const sources=JSON.parse(await read('web/learn/data/sources.json'));
const errors=validateContent(content,sources,{release:process.argv.includes('--release')});
if(errors.length) {console.error(errors.join('\n'));process.exit(1);}
const output=JSON.stringify(content,null,2)+'\n';
if(process.argv.includes('--check')) {
  if(await read('web/learn/data/content.json')!==output) {console.error('课程产物过期，请运行 node scripts/learning/build.mjs');process.exit(1);}
} else await writeFile(new URL('web/learn/data/content.json',root),output);
console.log(`${content.lessons.length} lessons / ${content.dialogue_lines.length} lines / ${content.vocabulary.length} words / ${content.jyutping_syllables.length} syllables: valid${process.argv.includes('--release')?' for release':' (draft)'}`);
