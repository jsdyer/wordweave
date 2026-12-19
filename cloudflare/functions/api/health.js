// Check the production search path without using the one-hour results cache.
// Only a fixed test query can run here. Never return a word, URL or error body.
import {createHandler} from './words.js';

const codes = {ok:200, missing:503, rejected:503, rate_limited:429, unavailable:502};
const headers = {'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};

export function createHealth({fetcher, now = Date.now} = {}) {
  const lookup = createHandler({fetcher, now, cache:()=>null, timeoutMs:8500});
  let last;
  return async function check({request, env = {}}) {
    const url = new URL(request.url);
    if (request.method !== 'GET') return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
    if (url.pathname !== '/api/health' || url.search) return new Response(null,{status:400,headers});
    const reply = (status, count = 0) => {
      const data = {provider:'Datamuse',mode:'server',status,count,checkedAt:new Date(now()).toISOString()};
      last = {time:now(), data};
      return new Response(JSON.stringify(data),{status:codes[status],headers});
    };
    if (typeof env.DATAMUSE_API_KEY !== 'string' || !env.DATAMUSE_API_KEY.trim()) return reply('missing');
    // Bound repeat diagnostics per isolate, retaining only the safe status and original time.
    if (last && last.data.status !== 'missing' && now() - last.time < 60000)
      return new Response(JSON.stringify(last.data),{status:codes[last.data.status],headers});
    try {
      const probe = new Request(new URL('/api/words?ml=ocean&md=ps&max=5',url),{
        headers:{Origin:'https://coolcode.ca'}});
      const response = await lookup({request:probe,env});
      if (response.status === 429) return reply('rate_limited');
      const data = await response.json();
      if (response.status === 503 && [401,403].includes(data.upstreamStatus)) return reply('rejected');
      if (!response.ok || response.headers.get('Access-Control-Allow-Origin') !== 'https://coolcode.ca'
          || !Array.isArray(data) || data.length < 1 || data.length > 5) return reply('unavailable');
      return reply('ok',data.length);
    } catch {
      return reply('unavailable');
    }
  };
}

export const onRequest = createHealth();
