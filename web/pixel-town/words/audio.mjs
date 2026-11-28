// Existing licensed Cantonese recordings, addressed by their explicit Jyutping tone.
// No speechSynthesis fallback: a missing recording must never become Mandarin.
export function createWordAudio({AudioClass=globalThis.Audio, onStatus=()=>{}, timeout=15000}={}) {
  let generation=0, current=null, settle=null;
  function stop(){generation++;if(current){current.pause();current.removeAttribute('src');current.load();current=null;}settle?.(false);settle=null;}
  async function play(jyutping, slow=false, rate) {
    stop();const request=generation;
    const syllables=jyutping.trim().split(/\s+/);
    if (!syllables.length || syllables.some(s=>!(/^[a-z]+[1-6]$/i.test(s)))) {onStatus('此讀音暫未提供，請重試或跳過。');return false;}
    onStatus(slow?'正在慢速播放…':'正在播放粵語讀音…');
    for (const syllable of syllables) {
      if(request!==generation)return false;
      const ok=await new Promise(resolve=>{
        const audio=new AudioClass(`/pixel-town/audio/${syllable.toLowerCase()}.mp3`);current=audio;
        let done=false;const finish=result=>{if(done)return;done=true;clearTimeout(timer);audio.onended=audio.onerror=null;settle=null;resolve(result);};
        const timer=setTimeout(()=>{audio.pause();finish(false);},timeout);
        settle=finish;audio.playbackRate=Number.isFinite(rate)&&rate>=.5&&rate<=2?rate:slow?.75:1;audio.preservesPitch=true;
        audio.onended=()=>finish(true);audio.onerror=()=>finish(false);
        try{Promise.resolve(audio.play()).catch(()=>finish(false));}catch{finish(false);}
      });
      if(request!==generation)return false;
      if(!ok){onStatus('粵語音頻未能播放。可重試，或跳過此題（不計錯）。');return false;}
    }
    onStatus('播放完成。');return true;
  }
  return {play,stop};
}
