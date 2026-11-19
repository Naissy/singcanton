import {createToneAnnotation} from '../learn/tone-annotation.mjs';

const host=document.getElementById('home-pronunciation');
const units=[['喜','hei2','8d77-hei2'],['歡','fun1','6b61-fun1'],['你','nei5','4f60-nei5'],['那','naa5','90a3-naa5'],['雙','soeng1','76f8-soeng1'],['眼','ngaan5','773c-ngaan5'],['動','dung6','52d5-dung6'],['人','jan4','4eba-jan4']];
if(host){
  host.innerHTML=`<div class="home-sample-heading"><img src="covers/hei-fun-nei-gem.webp" alt="邓紫棋《喜欢你》专辑封面" width="56" height="56"><div><p>先试一句</p><h2>喜欢你 <span>· 邓紫棋</span></h2></div><button type="button" class="home-sample-play" aria-label="逐字播放这一句" aria-pressed="false">听这句</button></div><div class="home-lyric" aria-label="点击歌词听发音"></div><p class="home-sample-status" role="status" aria-live="polite">点一个字，听发音、看声调。</p><a class="text-link" href="../song/hei-fun-nei/index.html">进入完整歌词 →</a>`;
  const row=host.querySelector('.home-lyric'),control=host.querySelector('.home-sample-play'),status=host.querySelector('.home-sample-status');
  for(const [index,[character,reading]] of units.entries()){
    const button=document.createElement('button');button.type='button';button.className='home-syllable';button.dataset.unit=index;
    button.setAttribute('aria-label',`${character}，${reading}，听发音`);
    const ruby=document.createElement('ruby'),han=document.createElement('span');han.className='home-han';han.textContent=character;
    ruby.append(han,createToneAnnotation(document,reading));button.append(ruby);row.append(button);
  }
  let audio=null,cancel=null,session=0;
  function stop(){
    session++;
    if(audio){audio.pause();audio.currentTime=0;audio=null;}
    if(cancel){cancel();cancel=null;}
    row.querySelectorAll('.is-playing').forEach(unit=>unit.classList.remove('is-playing'));
    control.setAttribute('aria-pressed','false');control.textContent='听这句';
  }
  async function play(index=null){
    if(index===null&&control.getAttribute('aria-pressed')==='true'){stop();return;}
    stop();const token=session;status.textContent='点一个字，听发音、看声调。';
    if(index===null){control.setAttribute('aria-pressed','true');control.textContent='停止';}
    try{
      for(const [i,unit] of units.entries()){
        if(index!==null&&i!==index)continue;
        if(token!==session)return;
        const cell=row.children[i],clip=new Audio(new URL(`../tts-samples/edge/wan-lung/chars/${unit[2]}.mp3`,import.meta.url).href);audio=clip;
        await new Promise((resolve,reject)=>{
          cancel=resolve;clip.addEventListener('playing',()=>{if(token===session)cell.classList.add('is-playing');},{once:true});
          clip.addEventListener('ended',resolve,{once:true});clip.addEventListener('error',reject,{once:true});clip.play().catch(reject);
        });
        cell.classList.remove('is-playing');if(token===session){audio=null;cancel=null;}
      }
    }catch(_){if(token===session)status.textContent='发音暂时无法播放，请重试或进入完整歌词。';}
    finally{if(token===session)stop();}
  }
  control.addEventListener('click',()=>play());
  row.addEventListener('click',event=>{const button=event.target.closest('[data-unit]');if(button)play(Number(button.dataset.unit));});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  const intro=host.closest('.library-intro');new MutationObserver(()=>{if(intro.hidden)stop();}).observe(intro,{attributes:true,attributeFilter:['hidden']});
  host.hidden=false;
}
