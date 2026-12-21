const channels = new Set(['xiaohongshu','instagram','tiktok','organic','direct','other']);
const allowed = new Set(['visit','start','search','tap','line','spoken','listen','repeat','vocab_repeat','favorite']);
export default async function learning(req,res) {
  res.setHeader('Cache-Control','no-store');
  const end = code => res.status(code).end();
  if (req.method !== 'POST') return end(405);
  const origin = req.headers.origin;
  if (!['https://singcanton.com','https://www.singcanton.com'].includes(origin) ||
      origin !== 'https://' + req.headers.host) return end(403);
  if (Number(req.headers['content-length']) > 256 ||
      req.headers['content-type'] !== 'application/json') return end(400);
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token || process.env.VERCEL_ENV !== 'production') return end(503);
  try {
    const body = req.body;
    const {channel,events} = body || {};
    if (!channels.has(channel) || Object.keys(body).length !== 2 ||
        !Array.isArray(events) || !events.length || events.length > 3 ||
        new Set(events).size !== events.length || !events.every(e=>allowed.has(e))) return end(400);
    const day = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
    const key = 'sc:v1:' + day;
    const commands = events.map(e=>['HINCRBY',key,channel+':'+e,1]);
    commands.push(['EXPIRE',key,90*86400]);
    const response = await fetch(url+'/pipeline',{
      method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(commands),signal:AbortSignal.timeout(3000)
    });
    if (!response.ok) return end(503);
    const rows = await response.json();
    return end(rows.length === commands.length && rows.every(r=>Number.isInteger(r.result)) ? 204 : 503);
  } catch { return end(503); }
}
