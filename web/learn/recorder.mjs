/** Browser adapters are injectable so microphone cleanup can be tested without a browser. */
export function createRecorder({mediaDevices,MediaRecorder,Recognition,Blob:BlobType=globalThis.Blob,onState=()=>{},onAudio=()=>{},onTranscript=()=>{},setTimer=setTimeout,clearTimer=clearTimeout,maxMs=30000}) {
  let epoch=0,stream=null,recorder=null,recognition=null,timer=null,busy=false,disposed=false;
  const state=(phase,message='')=>onState({phase,message});
  function release(){if(timer!==null)clearTimer(timer);timer=null;stream?.getTracks().forEach(t=>t.stop());stream=null;}
  function endRecognition(abort=false){const current=recognition;recognition=null;try{abort?current?.abort():current?.stop();}catch{/* already ended */}}
  function stop(){
    if(!busy)return;
    if(!recorder){epoch++;busy=false;release();endRecognition(true);state('idle');return;}
    state('stopping');
    endRecognition();
    try{if(recorder.state==='recording')recorder.stop();else {busy=false;state('idle');}}
    finally{release();}
  }
  async function start({asr=false}={}){
    if(busy||disposed)return;
    if(!mediaDevices?.getUserMedia||!MediaRecorder){state('error','此浏览器不支持录音，请使用支持麦克风的 HTTPS 浏览器。');return;}
    busy=true;const attempt=++epoch;state('requesting','请允许麦克风访问。');
    try{
      const acquired=await mediaDevices.getUserMedia({audio:true});
      if(disposed||attempt!==epoch){acquired.getTracks().forEach(t=>t.stop());return;}
      stream=acquired;
      const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(type=>MediaRecorder.isTypeSupported?.(type));
      recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
      const current=recorder,chunks=[];
      current.ondataavailable=event=>{if(event.data?.size)chunks.push(event.data);};
      current.onstop=()=>{
        if(attempt!==epoch||disposed)return;
        release();endRecognition();recorder=null;busy=false;
        if(chunks.length){onAudio(new BlobType(chunks,{type:current.mimeType||chunks[0].type}));state('ready','录音已保存在当前页面，可重播。');}
        else state('error','没有录到声音，请检查麦克风后重试。');
      };
      current.onerror=()=>{if(attempt!==epoch)return;epoch++;release();endRecognition(true);recorder=null;busy=false;state('error','录音中断，请重新录制。');};
      current.start();state('recording','录音中，最长 30 秒。');
      timer=setTimer(stop,maxMs);
      if(asr&&Recognition){
        try{
          recognition=new Recognition();const active=recognition;
          active.lang='zh-HK';active.continuous=true;active.interimResults=false;
          active.onresult=event=>{
            if(attempt!==epoch||disposed)return;
            const parts=[];for(let i=0;i<event.results.length;i++)if(event.results[i].isFinal)parts.push(event.results[i][0].transcript);
            onTranscript(parts.join(''));
          };
          active.onerror=event=>{if(attempt===epoch&&!disposed)onTranscript(null,`语音转写未完成（${event.error}）。录音仍可重播，也可手动输入。`);};
          active.start();
        }catch{endRecognition(true);onTranscript(null,'浏览器无法启动粤语转写，录音仍可使用。');}
      }else if(asr)onTranscript(null,'此浏览器不支持语音转写，可手动输入听到的内容。');
    }catch(error){
      if(attempt!==epoch||disposed)return;
      epoch++;release();endRecognition(true);recorder=null;busy=false;
      state('error',error.name==='NotAllowedError'?'麦克风权限被拒绝。可在浏览器设置中允许后重试。':'无法开始录音，请检查麦克风是否可用。');
    }
  }
  function dispose(){disposed=true;epoch++;try{if(recorder?.state==='recording')recorder.stop();}catch{}release();endRecognition(true);busy=false;recorder=null;}
  return {start,stop,dispose,get busy(){return busy;}};
}
