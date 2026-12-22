// Testovi u pravom Cloudflareovom okruženju (workerd). Google, Claude i push servisi su zamijenjeni lokalnim odgovorima.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, hkdfSync, verify, createPublicKey } from 'node:crypto';
import { Miniflare, Response } from 'miniflare';
const O = 'https://hrvojekladnicki.github.io', P = 'planner-96d7c', enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
let mf, good, evil, jwk, calls, pushStatus = 201, ai;
const dev = createECDH('prime256v1'); dev.generateKeys(); const authS = Buffer.alloc(16, 7);
const SUB = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: dev.getPublicKey('base64url'), auth: authS.toString('base64url') } };
async function token(over = {}, k = good, head = {}) {
  const n = Math.floor(Date.now() / 1000); const b = enc({ alg: 'RS256', kid: 'k1', ...head }) + '.' + enc({ aud: P, iss: 'https://securetoken.google.com/' + P, sub: 'u1', iat: n - 5, exp: n + 3000, email: 'ja@example.com', email_verified: true, ...over });
  return b + '.' + Buffer.from(await crypto.subtle.sign(RSA.name, k.privateKey, Buffer.from(b))).toString('base64url');
}
const call = async (m, p, { body, t, origin = O } = {}) => mf.dispatchFetch('https://s.workers.dev' + p, { method: m, headers: { origin, ...(t === null ? {} : { authorization: 'Bearer ' + (t || await token()) }) }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) });
const cron = async () => (await mf.getWorker()).scheduled({ cron: '* * * * *' });
const JPG = '/9j/' + 'A'.repeat(4000);
function open(buf) { // raspakiraj šifriranu obavijest kao što to radi preglednik
  buf = Buffer.from(buf); const salt = buf.subarray(0, 16), as = buf.subarray(21, 86), ct = buf.subarray(86);
  const ikm = hkdfSync('sha256', dev.computeSecret(as), authS, Buffer.concat([Buffer.from('WebPush: info\0'), dev.getPublicKey(), as]), 32);
  const d = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', Buffer.from(ikm), salt, 'Content-Encoding: aes128gcm\0', 16)), Buffer.from(hkdfSync('sha256', Buffer.from(ikm), salt, 'Content-Encoding: nonce\0', 12)));
  d.setAuthTag(ct.subarray(-16)); const pt = Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]); assert.equal(pt.at(-1), 2); return JSON.parse(pt.subarray(0, -1));
}
before(async () => {
  good = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']); evil = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
  jwk = { ...await crypto.subtle.exportKey('jwk', good.publicKey), kid: 'k1' }; calls = [];
  mf = new Miniflare({ modules: true, modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }], scriptPath: 'src/index.js', compatibilityDate: '2026-08-01', d1Databases: ['DB'],
    bindings: { FIREBASE_PROJECT: P, APP_ORIGIN: O, MODEL: 'claude-sonnet-5-6', DAILY_SCANS: '3', ALLOWED_EMAILS: 'Ja@example.com, partner@example.com', ANTHROPIC_API_KEY: 'sk-test' },
    async outboundService(q) {
      const u = new URL(q.url);
      if (u.hostname === 'www.googleapis.com') return Response.json({ keys: [jwk] });
      const c = { url: q.url, h: Object.fromEntries(q.headers), body: await q.arrayBuffer() }; calls.push(c);
      if (u.hostname === 'fcm.googleapis.com') return new Response('', { status: pushStatus });
      if (u.hostname === 'api.anthropic.com') return ai();
      if (u.hostname === 'recepti.hr') return u.pathname === '/pdf' ? new Response('x', { headers: { 'content-type': 'application/pdf' } }) : new Response('<h1>Štrukli</h1>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
      return new Response('', { status: 404 });
    } });
  await mf.ready;
});
after(() => mf.dispose());

test('bez valjane prijave nema pristupa', async () => {
  const n = Math.floor(Date.now() / 1000);
  for (const [t, s] of [[null, 401], ['a.b.c', 401], [await token({}, evil), 401], [await token({ aud: 'drugi' }), 401], [await token({ iss: 'x' }), 401], [await token({ exp: n - 1 }), 401], [await token({}, good, { alg: 'none' }), 401], [await token({ email: 'stranac@example.com' }), 403], [await token({ email_verified: false }), 403]]) assert.equal((await call('GET', '/push/key', { t })).status, s);
  assert.equal((await call('GET', '/push/key', { origin: 'https://zlo.hr' })).status, 403);
  assert.equal((await call('GET', '/push/key')).status, 200); assert.equal(calls.length, 0);
});
test('javna provjera ne otkriva tajne', async () => { const t = await (await call('GET', '/', { t: null })).text(); assert.match(t, /"ANTHROPIC_API_KEY":true/); assert.ok(!t.includes('sk-test') && !t.toLowerCase().includes('example.com')); });
test('podsjetnik stigne jednom, šifriran i ispravno potpisan', async () => {
  const { key } = await (await call('GET', '/push/key')).json(); assert.equal((await (await call('GET', '/push/key')).json()).key, key);
  assert.equal((await call('POST', '/push/subscribe', { body: SUB })).status, 200);
  const r = { id: 'a1', at: Date.now() - 1000, title: 'Nazvati majstora čćžšđ', body: '18:00', url: '#/dash/a1' }, later = { id: 'b', at: Date.now() + 36e5, title: 'Kasnije', url: 'javascript:alert(1)' };
  assert.equal((await call('PUT', '/reminders', { body: { list: [r, later] } })).status, 200);
  calls = []; await cron(); await cron(); await call('PUT', '/reminders', { body: { list: [r, later] } }); await cron(); assert.equal(calls.length, 1);
  assert.deepEqual(open(calls[0].body), { id: 'a1', title: r.title, body: '18:00', url: '#/dash/a1' });
  const [, t, k] = /vapid t=(\S+), k=(\S+)/.exec(calls[0].h.authorization); assert.equal(k, key); const raw = Buffer.from(k, 'base64url'); const [a, b, s] = t.split('.');
  const pk = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
  assert.ok(verify('sha256', Buffer.from(a + '.' + b), { key: pk, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))); assert.equal(JSON.parse(Buffer.from(b, 'base64url')).aud, 'https://fcm.googleapis.com');
  const D = await mf.getD1Database('DB'); assert.equal(await D.prepare("SELECT url FROM reminders WHERE id='b'").first('url'), '#/');
});
test('odgođen podsjetnik stigne ponovno, maknuti ne stiže', async () => {
  calls = []; await call('PUT', '/reminders', { body: { list: [{ id: 'a1', at: Date.now() - 500, title: 'Opet' }, { id: 'c', at: Date.now() - 500, title: 'C' }] } });
  await call('PUT', '/reminders', { body: { list: [{ id: 'a1', at: Date.now() - 400, title: 'Opet' }] } }); await cron(); assert.deepEqual(calls.map((c) => open(c.body).title), ['Opet']);
});
test('drugi korisnik ne vidi i ne briše moje', async () => {
  const t = await token({ sub: 'u2', email: 'partner@example.com' }); await call('PUT', '/reminders', { body: { list: [{ id: 'm', at: Date.now() - 1, title: 'Moj' }] } }); await call('PUT', '/reminders', { t, body: { list: [] } }); await call('POST', '/push/unsubscribe', { t, body: { endpoint: SUB.endpoint } });
  calls = []; await cron(); assert.equal(calls.length, 1); assert.equal((await call('POST', '/push/test', { t })).status, 502);
});
test('privremena greška se ponavlja, odjavljen uređaj se briše', async () => {
  await call('PUT', '/reminders', { body: { list: [{ id: 'r', at: Date.now() - 1, title: 'R' }] } }); calls = []; pushStatus = 503; await cron(); pushStatus = 201; await cron(); assert.equal(calls.length, 2);
  await call('PUT', '/reminders', { body: { list: [{ id: 'q', at: Date.now() - 1, title: 'Q' }] } }); pushStatus = 410; await cron(); pushStatus = 201; assert.match((await (await call('POST', '/push/test')).json()).error, /Nijedan/);
});
test('pretplata samo na prave push servise', async () => { for (const e of ['https://zlo.hr/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.zlo.hr/x', 'x']) assert.equal((await call('POST', '/push/subscribe', { body: { ...SUB, endpoint: e } })).status, 400); });
test('recept iz slike', async () => {
  const o = { je_recept: true, naslov: 'Sarma', kategorija: 'Meso', porcije: 6, priprema_min: 0, kuhanje_min: 120, sastojci: ['1 kg mesa'], koraci: ['Kuhaj 2 h.'], biljeske: '', nejasno: [] };
  ai = () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(o) }] }); calls = [];
  const r = await call('POST', '/recipe', { body: JPG + '\n' + JPG }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), o);
  const b = JSON.parse(Buffer.from(calls[0].body)); assert.equal(b.model, 'claude-sonnet-5-6'); assert.equal(b.messages[0].content.length, 3); assert.equal(b.messages[0].content[0].source.data, JPG); assert.equal(b.output_config.format.type, 'json_schema'); assert.equal(calls[0].h['x-api-key'], 'sk-test');
  assert.equal((await call('POST', '/recipe', { body: '/9j/"}}],"x":"' })).status, 400);
  ai = () => new Response('tajni detalji sk-test', { status: 401 }); const e = await call('POST', '/recipe', { body: JPG }); assert.equal(e.status, 502); assert.ok(!(await e.text()).includes('sk-test'));
  assert.equal((await call('POST', '/recipe', { body: JPG })).status, 429); // dnevni limit
});
test('čitanje stranice recepta', async () => {
  const r = await call('GET', '/fetch?url=' + encodeURIComponent('https://recepti.hr/strukli')); assert.equal(await r.text(), '<h1>Štrukli</h1>'); assert.match(r.headers.get('content-type'), /^text\/plain/);
  assert.equal((await call('GET', '/fetch?url=' + encodeURIComponent('https://recepti.hr/pdf'))).status, 415);
  for (const u of ['http://127.0.0.1/', 'http://localhost/', 'file:///etc/passwd', 'http://[::1]/', 'https://a:b@recepti.hr/', 'http://recepti.hr:8080/', 'x']) assert.equal((await call('GET', '/fetch?url=' + encodeURIComponent(u))).status, 400, u);
});
