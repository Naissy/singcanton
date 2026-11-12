import { alignUnits,parseSyllable } from '../../web/learn/core.mjs';
const provenance = locator => ({source_id:'singcanton-original',revision:'mvp-1',locator,modifications:['Original beginner curriculum; human review pending']});
function reading(id,text,jyutping,translation){
  const units=alignUnits(text,jyutping.split(' '));
  return {id,text,jyutping,translation,units,original_units:structuredClone(units),audio_id:'device-cantonese',provenance:provenance(`seed.mjs#${id}`),review:{status:'pending'}};
}
export function seedContent(){
  const groups={
    colors:['颜色', ['紅色|hung4 sik1|红色','藍色|laam4 sik1|蓝色','黃色|wong4 sik1|黄色','綠色|luk6 sik1|绿色','白色|baak6 sik1|白色','黑色|hak1 sik1|黑色','紫色|zi2 sik1|紫色','橙色|caang2 sik1|橙色']],
    time:['日期时间',['今日|gam1 jat6|今天','聽日|ting1 jat6|明天','尋日|cam4 jat6|昨天','而家|ji4 gaa1|现在','朝早|ziu1 zou2|早上','夜晚|je6 maan5|晚上','星期一|sing1 kei4 jat1|星期一','幾點|gei2 dim2|几点']],
    food:['食物饮品',['奶茶|naai5 caa4|奶茶','咖啡|gaa3 fe1|咖啡','白飯|baak6 faan6|白米饭','麵包|min6 baau1|面包','雞蛋|gai1 daan2|鸡蛋','飲茶|jam2 caa4|喝茶／吃早茶','凍水|dung3 seoi2|冷水','菠蘿包|bo1 lo4 baau1|菠萝包']],
    people:['人物称呼',['我|ngo5|我','你|nei5|你','佢|keoi5|他／她','我哋|ngo5 dei6|我们','朋友|pang4 jau5|朋友','先生|sin1 saang1|先生','小姐|siu2 ze2|小姐','同事|tung4 si6|同事']],
    actions:['常用动作',['食|sik6|吃','飲|jam2|喝','行|haang4|走','睇|tai2|看','聽|teng1|听','講|gong2|说','買|maai5|买','賣|maai6|卖']],
    questions:['疑问与方位',['邊度|bin1 dou6|哪里','幾錢|gei2 cin2|多少钱','點解|dim2 gaai2|为什么','幾時|gei2 si4|什么时候','左邊|zo2 bin1|左边','右邊|jau6 bin1|右边','前面|cin4 min6|前面','後面|hau6 min6|后面']],
    expressions:['礼貌与语气',['唔該|m4 goi1|劳驾／谢谢（服务）','多謝|do1 ze6|谢谢（礼物或帮助）','對唔住|deoi3 m4 zyu6|对不起','唔緊要|m4 gan2 jiu3|没关系','呀|aa3|疑问或感叹语气，随语境变化','啦|laa1|建议或祈使语气，随语境变化']]
  };
  const categories=[],vocabulary=[];
  for(const [group,[title,entries]] of Object.entries(groups)){
    categories.push({id:group,kind:'vocabulary',title});
    entries.forEach((entry,i)=>{const [text,jp,translation]=entry.split('|');vocabulary.push({...reading(`${group}-${i+1}`,text,jp,translation),category_id:group});});
  }
  const colorValues=['#b91c1c','#1d4ed8','#b77900','#15803d','#ffffff','#171717','#7e22ce','#c2410c'];
  vocabulary.filter(v=>v.category_id==='colors').forEach((v,i)=>v.color=colorValues[i]);
  categories.push({id:'numbers',kind:'vocabulary',title:'数字 0–100'});
  const digits=Array.from('零一二三四五六七八九'),sounds='ling4 jat1 ji6 saam1 sei3 ng5 luk6 cat1 baat3 gau2'.split(' ');
  for(let n=0;n<=100;n++){
    let text,jp;
    if(n<10){text=digits[n];jp=sounds[n];}
    else if(n===100){text='一百';jp='jat1 baak3';}
    else {const tens=Math.floor(n/10),ones=n%10;text=(tens>1?digits[tens]:'')+'十'+(ones?digits[ones]:'');jp=[...(tens>1?[sounds[tens]]:[]),'sap6',...(ones?[sounds[ones]]:[])].join(' ');}
    vocabulary.push({...reading(`number-${n}`,text,jp,String(n)),category_id:'numbers',number:n});
  }
  const jyutping_syllables=[];
  const contours=[[5,5],[2,5],[3,3],[2,1],[2,3],[2,2]],names=['阴平','阴上','阴去','阳平','阳上','阳去'];
  Array.from('詩史試時市事').forEach((char,i)=>jyutping_syllables.push({...reading(`tone-${i+1}`,char,`si${i+1}`,names[i]),...parseSyllable(`si${i+1}`),kind:'tone',tone_name:names[i],contour:contours[i]}));
  const initials='巴|baa1 怕|paa3 媽|maa1 花|faa1 打|daa2 他|taa1 那|naa5 啦|laa1 家|gaa1 卡|kaa1 牙|ngaa4 蝦|haa1 瓜|gwaa1 誇|kwaa1 蛙|waa1 渣|zaa1 叉|caa1 沙|saa1 也|jaa5'.split(' ');
  const finals='沙|saa1 西|sai1 收|sau1 心|sam1 新|san1 生|saang1 濕|sap1 失|sat1 塞|sak1 詩|si1 消|siu1 先|sin1 星|sing1 識|sik1 些|se1 四|sei3 石|sek6 書|syu1 孫|syun1 雪|syut3 夫|fu1 灰|fui1 歡|fun1 風|fung1 福|fuk1 疏|so1 開|hoi1 好|hou2 看|hon3 康|hong1 學|hok6 鋸|goe3 香|hoeng1 腳|goek3 需|seoi1 詢|seon1 律|leot6 唔|m4 吳|ng4'.split(' ');
  for(const [kind,entries] of [['initial',initials],['final',finals]]) for(const pair of entries){const [text,jp]=pair.split('|'),p=parseSyllable(jp);jyutping_syllables.push({...reading(`${kind}-${p[kind]}`,text,jp,`${p[kind]} · 示例字`),...p,kind,tone_name:names[p.tone-1],contour:contours[p.tone-1]});}
  return {categories,vocabulary,jyutping_syllables,audio_assets:[{id:'device-cantonese',kind:'system-tts',source_id:'system-voice',language:'yue-HK',redistribution:'not-stored'}]};
}
