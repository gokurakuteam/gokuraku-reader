const pagePath = /^\/(?:manga\/\d+\/\d+\/\d{3,}|pages\/[a-f0-9]{64})\.(webp|jpg|png)$/;
const types = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

// Supabase → Connect. Public browser configuration only.
const projectUrl = 'https://jvpfsqafqacdyvlzvdsi.supabase.co';
const publishableKey = 'sb_publishable_SJzRm42SEEyVdmpERbEwng_oIVxCil1';

const maxBytes = 16 * 1024 * 1024;
const uploadHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Cache-Control': 'no-store'
};

async function publish(request, env, pathname) {
  const reply = (status, data = {}) => Response.json(data, { status, headers: uploadHeaders });
  if (request.method === 'OPTIONS') return new Response(null, { headers: uploadHeaders });
  if (request.method !== 'POST') return reply(405);
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return reply(401);
  const check = await fetch(projectUrl + '/rest/v1/rpc/reader_is_admin', {
    method: 'POST', headers: { authorization, apikey: publishableKey, 'Content-Type': 'application/json' },
    body: '{}'
  });
  if (!check.ok || await check.json() !== true) return reply(403);
  if (pathname.startsWith('/preview/')) {
    const page = await env.MANGA.get(pathname.slice(9));
    return page ? new Response(page.body, { headers: {...uploadHeaders, 'Content-Type':'image/webp'} }) : reply(404);
  }
  if (pathname === '/capacity') {
    let used = 0, cursor;
    do {
      const page = await env.MANGA.list({ cursor, limit: 1000 });
      for (const object of page.objects) used += object.size;
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    return reply(200, { available: Math.max(0, 9500000000 - used) });
  }
  const size = Number(request.headers.get('Content-Length'));
  if (!size || size > maxBytes) return reply(413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const tag = start => String.fromCharCode(...bytes.slice(start, start + 4));
  if (bytes.length !== size || tag(0) !== 'RIFF' || tag(8) !== 'WEBP' ||
      !['VP8 ', 'VP8L', 'VP8X'].includes(tag(12))) return reply(415);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const key = (pathname === '/schedule' ? 'scheduled/' : 'pages/') + Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') + '.webp';
  if (!await env.MANGA.head(key)) {
    await env.MANGA.put(key, bytes, { httpMetadata: { contentType: 'image/webp' } });
  }
  return reply(200, { key });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (/^\/preview\/scheduled\/[a-f0-9]{64}\.webp$/.test(pathname) || pathname === '/schedule' || pathname === '/upload' || pathname === '/capacity') {
      return publish(request, env, pathname);
    }
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    if (pathname === '/') return new Response('Gokuraku CDN працює!');
    const scheduled = /^\/scheduled\/[a-f0-9]{64}\.(webp)$/.exec(pathname);
    if (scheduled) {
      const check = await fetch(projectUrl + '/rest/v1/rpc/reader_page_released', {
        method:'POST', headers:{ apikey:publishableKey, 'Content-Type':'application/json' },
        body: JSON.stringify({page_key:pathname.slice(1)})
      });
      if (!check.ok || await check.json() !== true) return new Response(null, {status:404});
    }
    const match = scheduled || pagePath.exec(pathname);
    if (!match) return new Response(null, { status: 404 });
    const key = pathname.slice(1);
    const head = request.method === 'HEAD';
    const page = head ? await env.MANGA.head(key) : await env.MANGA.get(key);
    if (!page) return new Response(null, { status: 404 });
    return new Response(head ? null : page.body, {
      headers: {
        'Content-Type': types[match[1]],
        'Content-Length': String(page.size),
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }
};
