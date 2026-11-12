import {alignUnits} from '../../web/learn/core.mjs';
export function applyReviews(content,reviews){
  if(!Array.isArray(reviews))throw new Error('审校文件必须是数组');
  const records=new Map([...content.dialogue_lines,...content.vocabulary,...content.jyutping_syllables].map(x=>[x.id,x]));
  const seen=new Set();
  for(const patch of reviews){
    const record=records.get(patch.id);
    if(!record||seen.has(patch.id))throw new Error(`未知或重复审校 ID: ${patch.id}`);seen.add(patch.id);
    if(patch.expected_text!==record.text||JSON.stringify(patch.expected_units)!==JSON.stringify(record.original_units))throw new Error(`上游内容已变化，请重新审校 ${patch.id}`);
    if(!patch.reviewer?.trim()||!Number.isFinite(Date.parse(patch.reviewed_at))||!patch.note?.trim())throw new Error(`缺少审校署名、日期或说明 ${patch.id}`);
    record.units=alignUnits(record.text,patch.readings);
    record.jyutping=record.units.map(x=>x.jyutping).filter(Boolean).join(' ');
    if(patch.translation)record.translation=patch.translation;
    record.review={status:'reviewed',reviewer:patch.reviewer,reviewed_at:patch.reviewed_at,note:patch.note};
    record.provenance.modifications.push(`Reviewed by ${patch.reviewer} on ${patch.reviewed_at}: ${patch.note}`);
  }
  return content;
}
