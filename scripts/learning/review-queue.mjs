import {readFile} from 'node:fs/promises';
const data=JSON.parse(await readFile(new URL('../../web/learn/data/content.json',import.meta.url),'utf8'));
const items=[...data.dialogue_lines,...data.vocabulary,...data.jyutping_syllables].filter(x=>x.review.status==='pending');
const queue=items.map(x=>({id:x.id,expected_text:x.text,expected_units:x.original_units,readings:x.units.map(u=>u.jyutping),translation:x.translation,issues:x.review.issues||[],reviewer:'',reviewed_at:'',note:''}));
console.log(JSON.stringify(queue,null,2));
