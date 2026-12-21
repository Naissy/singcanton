export function createSpeaker(page,onStatus){
  let generation=0,settle=null,watchdog=null;
  const clearWatchdog=()=>{if(watchdog!==null){(page.clearTimeout||clearTimeout)(watchdog);watchdog=null;}};
  function stop(){generation++;clearWatchdog();settle?.(false);settle=null;page.speechSynthesis?.cancel();onStatus('');}
  function speak(text){
    stop();const request=generation,synth=page.speechSynthesis;
    const voice=synth?.getVoices().find(v=>/^yue(?:[-_]|$)|^zh[-_]HK/i.test(v.lang));
    if(!voice){onStatus('设备尚未提供粤语语音。请启用香港粤语系统语音后再试；不会改用普通话。');return Promise.resolve(false);}
    return new Promise(resolve=>{
      settle=resolve;
      const finish=result=>{if(request!==generation)return;clearWatchdog();settle=null;resolve(result);};
      const utterance=new page.SpeechSynthesisUtterance(text);
      utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=.8;
      utterance.onerror=event=>{
        if(request!==generation)return;
        if(!['canceled','interrupted'].includes(event.error))onStatus('系统粤语朗读失败，请重试。');
        finish(false);
      };
      utterance.onstart=()=>{if(request===generation)onStatus('正在播放设备粤语参考音。');};
      utterance.onend=()=>{if(request===generation){onStatus('播放结束。');finish(true);page.scMetric?.('listen');}};
      onStatus('正在准备设备粤语参考音…');
      // Browsers sometimes omit end/error events. Do not leave sequential playback stuck.
      watchdog=(page.setTimeout||setTimeout)(()=>{if(request===generation){finish(false);generation++;synth.cancel();onStatus('设备语音没有完成播放，请重试。');}},Math.max(15000,Array.from(text).length*1500));
      watchdog?.unref?.();
      try{synth.speak(utterance);}catch{onStatus('设备粤语朗读不可用，请重试。');finish(false);}
    });
  }
  return {speak,stop};
}
