import { alignUnits,parseSyllable } from '../../web/learn/core.mjs';
export const REVISION='9d0dcbc071236ee79a7ccab736c3067b3c72c2c0';
export function importConversations(input) {
  if(input?.version!==2 || !Array.isArray(input.categories)) throw new Error('不支持的上游格式');
  const categories=[],lessons=[],dialogue_lines=[];
  for(const c of input.categories){
    categories.push({id:`scene-${c.id}`,kind:'scenario',title:c.title.hans});
    for(const s of c.scenarios){
      const lesson={id:s.id,category_id:`scene-${c.id}`,title:s.title.hans,level:s.level,line_ids:[]};lessons.push(lesson);
      for(const [order,line] of s.sentences.entries()){
        const id=`${s.id}-${order+1}`,units=alignUnits(line.colloquial,line.jyutping);
        const issues=units.flatMap((u,index)=>/[ptk]2$/.test(u.jyutping)&&parseSyllable(u.jyutping.replace(/2$/,'3'))?[{type:'checked-tone-review',index,character:u.character,reading:u.jyutping}]:[]);
        lesson.line_ids.push(id);
        dialogue_lines.push({id,lesson_id:s.id,order,speaker:line.speaker.hans,text:line.colloquial,translation:line.formal,english:line.en,
          jyutping:units.map(u=>u.jyutping).filter(Boolean).join(' '),units,original_units:structuredClone(units),audio_id:'device-cantonese',vocabulary_ids:[],
          provenance:{source_id:'learner-v2',revision:REVISION,locator:`frontend/data/conversations.json#${c.id}/${s.id}/${line.id}`,modifications:['Full upstream curriculum; normalized schema; audio excluded']},review:{status:'pending',note:'上游自动标注，未经过本项目人工审校',...(issues.length?{issues}: {})}});
      }
    }
  }
  return {categories,lessons,dialogue_lines};
}
