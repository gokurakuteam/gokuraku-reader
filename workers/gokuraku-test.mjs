export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!/^\/manga\/4\/867\/(?:00[1-9]|01[0-2])\.webp$/.test(pathname)) {
      return new Response('Not found', { status: 404 });
    }
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const key = pathname.slice(1);
    const head = request.method === 'HEAD';
    const page = head ? await env.MANGA.head(key) : await env.MANGA.get(key);
    if (!page) return new Response('Not found', { status: 404 });
    return new Response(head ? null : page.body, {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(page.size),
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }
};
