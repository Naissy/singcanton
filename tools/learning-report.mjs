// Run locally using a read-only token. No public reporting endpoint.
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.SC_READ_TOKEN;
const n = Number(process.argv[2] || 7);
if (!url || !token || !Number.isInteger(n) || n<1 || n>90)
  throw Error('需要 KV_REST_API_URL、KV_REST_API_READ_ONLY_TOKEN 和 1 到 90 天的范围');
const days = Array.from({length:n},(_,i)=>new Date(Date.now()+28800000-i*86400000).toISOString().slice(0,10));
const response = await fetch(url+'/pipeline',{
  method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify(days.map(day=>['HGETALL','sc:v1:'+day]))
});
if (!response.ok) throw Error('报表读取失败');
const rows = await response.json();
if (rows.length!==n || rows.some(r=>!Array.isArray(r.result))) throw Error('报表不完整');
console.log(days.at(-1),'—',days[0],'北京时间，含今天');
const totals = new Map();
for (const {result} of rows) {
  for (let i=0;i<result.length;i+=2) {
    const key = result[i];
    totals.set(key,(totals.get(key)||0)+Number(result[i+1]));
  }
}
console.table(['xiaohongshu','instagram','tiktok','organic','direct','other'].map(channel=>{
  const count = key => totals.get(channel+':'+key)||0;
  const rate = key => count('visit') ? (100*count(key)/count('visit')).toFixed(1)+'%' : '—';
  return {渠道:channel,访问:count('visit'),开始:count('start'),开始率:rate('start'),
    搜歌:count('search'),点读:count('tap'),整句:count('line'),口语:count('spoken'),
    课堂听音:count('listen'),情景跟读:count('repeat'),跟读率:rate('repeat'),
    词汇跟读:count('vocab_repeat'),收藏:count('favorite'),收藏率:rate('favorite')};
}));
