export function createSequence({play,stopAudio,onSelect,onState=()=>{},setTimer=setTimeout,clearTimer=clearTimeout,gap=500}){
  let generation=0,running=false,timer=null,finishWait=null;
  function stop(){generation++;running=false;if(timer!==null)clearTimer(timer);timer=null;finishWait?.();finishWait=null;stopAudio();onState(false);}
  async function start(items){
    stop();const request=generation;running=true;onState(true);
    try{
      for(let i=0;i<items.length;i++){
        if(request!==generation)return;
        onSelect(items[i]);const completed=await play(items[i]);
        if(request!==generation||!completed)break;
        if(i<items.length-1)await new Promise(resolve=>{finishWait=resolve;timer=setTimer(()=>{timer=null;finishWait=null;resolve();},gap);});
      }
    }finally{if(request===generation){running=false;onState(false);}}
  }
  return {start,stop,get running(){return running;}};
}
