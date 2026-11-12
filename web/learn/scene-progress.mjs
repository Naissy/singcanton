export function createSceneProgress(storage,lessons,onError=()=>{},now=Date.now){
  const byId=new Map(lessons.map(l=>[l.id,l]));
  const key=id=>`singcanton:v1:progress:scene:${id}`;
  function read(id){
    if(!storage?.getItem)throw new Error('浏览器存储不可用，场景进度暂不保存');
    const lesson=byId.get(id);if(!lesson)throw new Error('未知场景');
    const raw=storage.getItem(key(id));if(!raw)return {lines:[],last:null,t:0};
    const value=JSON.parse(raw);
    if(!value||!Array.isArray(value.lines)||!value.lines.every(x=>typeof x==='string')||!Number.isFinite(value.t)||(value.last!==null&&typeof value.last!=='string'))throw new Error('场景进度数据损坏，未覆盖原记录');
    return {lines:[...new Set(value.lines)].filter(x=>lesson.line_ids.includes(x)),last:lesson.line_ids.includes(value.last)?value.last:null,t:value.t};
  }
  function getSceneProgress(id){
    const totalLines=byId.get(id)?.line_ids.length||0;
    try{const p=read(id);return {learnedLines:p.lines,totalLines,last:p.last,updated:p.t};}
    catch(error){onError(error.message);return {learnedLines:[],totalLines,last:null,updated:0,unavailable:true};}
  }
  function update(id,lineId,learned){
    try{
      if(!byId.get(id)?.line_ids.includes(lineId))throw new Error('场景句子不存在');
      const p=read(id),lines=new Set(p.lines);
      if(learned===true)lines.add(lineId);else if(learned===false)lines.delete(lineId);
      storage.setItem(key(id),JSON.stringify({lines:[...lines],last:lineId,t:now()}));return true;
    }catch(error){onError(error.message||'场景进度保存失败');return false;}
  }
  function latest(){return lessons.map(l=>({lesson:l,progress:getSceneProgress(l.id)})).filter(x=>x.progress.last).sort((a,b)=>b.progress.updated-a.progress.updated)[0]||null;}
  return {getSceneProgress,visit:(id,line)=>update(id,line),setLearned:update,latest};
}
