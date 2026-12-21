import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import worker from './gokuraku.mjs';

test('admin upload, deduplication and public reads', async t => {
  if (!globalThis.crypto) globalThis.crypto = webcrypto;
  const store = new Map();
  let puts = 0;
  const env = { MANGA: {
    head: async k => store.get(k),
    get: async k => store.get(k),
    put: async (k, body) => { puts++; store.set(k, { size: body.length, body }); },
    list: async () => ({ objects: [...store.values()] })
  } };
  let released = false;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url.endsWith('/reader_page_released')) return Response.json(released);
    assert.ok(url.endsWith('/rest/v1/rpc/reader_is_admin'));
    return Response.json(opts.headers.authorization === 'Bearer admin');
  });
  const image = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA','base64');
  const call = (path, token, body) => {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Length'] = String(body.length);
    return worker.fetch(new Request('https://example.test/' + path,
      { method: token || body ? 'POST' : 'GET', headers, body }), env);
  };
  assert.equal((await call('upload', null, image)).status,401);
  assert.equal((await call('upload', 'guest', image)).status,403);
  assert.equal((await call('upload', 'admin', 'bad')).status,415);
  assert.equal(puts,0);
  const {key} = await (await call('upload', 'admin', image)).json();
  assert.match(key,/^pages\/[0-9a-f]{64}\.webp$/);
  await call('upload', 'admin', image);
  assert.equal(puts,1);
  assert.equal((await (await call('capacity','admin')).json()).available,9500000000-image.length);
  assert.deepEqual(Buffer.from(await (await call(key)).arrayBuffer()),image);
  assert.equal((await call(key, 'admin', image)).status,405);
  const pending = (await (await call('schedule','admin',image)).json()).key;
  assert.match(pending, /^scheduled\//);
  assert.equal((await call(pending)).status,404);
  assert.equal((await call('preview/'+pending,'guest')).status,403);
  assert.deepEqual(Buffer.from(await (await call('preview/'+pending,'admin')).arrayBuffer()),image);
  released = true;
  assert.deepEqual(Buffer.from(await (await call(pending)).arrayBuffer()),image);
});

import { releaseTime } from '../js/release-time.mjs';

test('local midnight, summer time and clock changes', () => {
  assert.equal(releaseTime('2027-01-01T00:00','Europe/Berlin'),'2026-12-31T23:00:00.000Z');
  assert.equal(releaseTime('2027-01-01T00:00','Europe/Kyiv'),'2026-12-31T22:00:00.000Z');
  assert.equal(releaseTime('2027-07-01T00:00','Europe/Berlin'),'2027-06-30T22:00:00.000Z');
  assert.throws(() => releaseTime('2027-03-28T02:30','Europe/Berlin'));
  assert.throws(() => releaseTime('2027-10-31T02:30','Europe/Berlin'));
});
