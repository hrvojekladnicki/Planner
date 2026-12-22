// Planner server: podsjetnici i kad je Planner zatvoren, recept iz slike, čitanje recepta s linka
import { user, Fail } from './auth.js';
import { sendPush, newVapid } from './push.js';
import { readRecipe } from './recipe.js';

let ready = null;
function db(env) { // tablice se naprave same kod prvog pokretanja
  ready ??= env.DB.batch([
    'CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, uid TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created INTEGER)',
    'CREATE TABLE IF NOT EXISTS reminders(uid TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, title TEXT, body TEXT, url TEXT, sent INTEGER DEFAULT 0, PRIMARY KEY(uid,id))',
    'CREATE INDEX IF NOT EXISTS due ON reminders(sent,at)',
    'CREATE TABLE IF NOT EXISTS usage(uid TEXT, day TEXT, n INTEGER, PRIMARY KEY(uid,day))',
    'CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)',
  ].map((q) => env.DB.prepare(q))).catch((e) => { ready = null; throw e; });
  return ready;
}
async function vapid(env) {
  const get = () => env.DB.prepare("SELECT v FROM cfg WHERE k='vapid'").first('v');
  let v = await get();
  if (!v) { await env.DB.prepare("INSERT OR IGNORE INTO cfg VALUES('vapid',?)").bind(JSON.stringify(await newVapid())).run(); v = await get(); }
  return JSON.parse(v);
}
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)$/;
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
async function json(req) { if (+req.headers.get('content-length') > 3e5) throw new Fail(413, 'Prevelik zahtjev'); try { return await req.json(); } catch { throw new Fail(400, 'Neispravan zahtjev'); } }

// šalje na sve uređaje korisnika; vraća { ok: broj uspješnih, retry: treba li pokušati ponovno }
async function pushTo(env, uid, payload, vk) {
  const { results } = await env.DB.prepare('SELECT * FROM subs WHERE uid=? LIMIT 10').bind(uid).all();
  let ok = 0, retry = false;
  await Promise.all(results.map(async (s) => {
    let st = 0; try { st = await sendPush(s, payload, vk, env.APP_ORIGIN); } catch (e) { console.error('push', e.message); }
    if (st >= 200 && st < 300) ok++;
    else if (st === 404 || st === 410) await env.DB.prepare('DELETE FROM subs WHERE endpoint=?').bind(s.endpoint).run(); // uređaj je odjavljen
    else { console.error('push status', st); if (!st || st === 429 || st >= 500) retry = true; }
  }));
  return { ok, retry, devices: results.length };
}

const R = {
  'GET /push/key': async (req, env) => ({ key: (await vapid(env)).pub }),
  'POST /push/subscribe': async (req, env, uid) => {
    const s = await json(req); let u; try { u = new URL(s.endpoint); } catch { throw new Fail(400, 'Neispravna pretplata'); }
    if (u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname) || !/^[\w-]{80,100}$/.test(s.keys?.p256dh) || !/^[\w-]{16,40}$/.test(s.keys?.auth)) throw new Fail(400, 'Neispravna pretplata');
    await env.DB.prepare('INSERT INTO subs VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET uid=excluded.uid,p256dh=excluded.p256dh,auth=excluded.auth').bind(u.href, uid, s.keys.p256dh, s.keys.auth, Date.now()).run();
    return { ok: true };
  },
  'POST /push/unsubscribe': async (req, env, uid) => { await env.DB.prepare('DELETE FROM subs WHERE endpoint=? AND uid=?').bind(str((await json(req)).endpoint, 2000), uid).run(); return { ok: true }; },
  'POST /push/test': async (req, env, uid) => { const r = await pushTo(env, uid, { id: 'test', title: 'Planner', body: 'Obavijesti rade i kad je Planner zatvoren.', url: '#/' }, await vapid(env)); if (!r.ok) throw new Fail(502, r.devices ? 'Obavijest nije isporučena. Isključi pa ponovno uključi obavijesti.' : 'Nijedan uređaj nije prijavljen'); return r; },
  'PUT /reminders': async (req, env, uid) => { // cijeli popis nadolazećih; ono čega više nema se briše
    const l = (await json(req)).list; if (!Array.isArray(l)) throw new Fail(400, 'Neispravan popis');
    const rows = JSON.stringify(l.slice(0, 200).filter((x) => x && typeof x.id === 'string' && Number.isFinite(x.at)).map((x) => ({ id: str(x.id, 80), at: Math.round(x.at), title: str(x.title, 160), body: str(x.body, 160), url: /^#\//.test(x.url) ? str(x.url, 300) : '#/' })));
    await env.DB.batch([
      env.DB.prepare("DELETE FROM reminders WHERE uid=?1 AND id NOT IN (SELECT value->>'id' FROM json_each(?2))").bind(uid, rows),
      env.DB.prepare(`INSERT INTO reminders(uid,id,at,title,body,url) SELECT ?1,value->>'id',value->>'at',value->>'title',value->>'body',value->>'url' FROM json_each(?2) WHERE true
        ON CONFLICT(uid,id) DO UPDATE SET sent=CASE WHEN at=excluded.at THEN sent ELSE 0 END,at=excluded.at,title=excluded.title,body=excluded.body,url=excluded.url`).bind(uid, rows),
    ]);
    return { ok: true };
  },
  'POST /recipe': async (req, env, uid) => {
    const max = +env.DAILY_SCANS || 30;
    const n = await env.DB.prepare('INSERT INTO usage VALUES(?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=n+1 RETURNING n').bind(uid, new Date().toISOString().slice(0, 10)).first('n');
    if (n > max) throw new Fail(429, `Dnevni limit od ${max} slika je potrošen`);
    return readRecipe(req, env);
  },
  'GET /fetch': async (req) => { // javna stranica recepta ili njezina slika
    let u; try { u = new URL(new URL(req.url).searchParams.get('url')); } catch { throw new Fail(400, 'Neispravan link'); }
    if (!/^https?:$/.test(u.protocol) || u.port || u.username || !/\.[a-z]{2,}$/i.test(u.hostname) || /\.(local|internal|localhost|workers\.dev)$/i.test(u.hostname)) throw new Fail(400, 'Ovaj link nije dopušten');
    let r; try { r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Planner/5.1)', accept: 'text/html,image/*;q=0.9,*/*;q=0.5', 'accept-language': 'hr,en;q=0.7' }, signal: AbortSignal.timeout(12000) }); } catch { throw new Fail(502, 'Stranica nije dostupna'); }
    const type = (r.headers.get('content-type') || '').split(';')[0].trim();
    if (!r.ok) throw new Fail(502, 'Stranica je vratila grešku ' + r.status);
    const img = /^image\/(jpeg|png|webp|gif|avif)$/.test(type); if (!img && !/^(text\/html|application\/xhtml\+xml)$/.test(type)) throw new Fail(415, 'Na linku nije stranica ni slika');
    if (+r.headers.get('content-length') > 8e6) throw new Fail(413, 'Stranica je prevelika');
    // charset se prosljeđuje; HTML se vraća kao običan tekst da se nikad ne može izvršiti
    const cs = /charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') || '')?.[1] || 'utf-8';
    return new Response(r.body, { headers: { 'content-type': img ? type : `text/plain; charset=${cs}` } });
  },
};

export default {
  async fetch(req, env) {
    const o = req.headers.get('origin') || ''; const okO = o === env.APP_ORIGIN;
    const H = { 'access-control-allow-origin': env.APP_ORIGIN, vary: 'origin', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
    const out = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...H, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...H, 'access-control-allow-methods': 'GET,POST,PUT', 'access-control-allow-headers': 'authorization,content-type', 'access-control-max-age': '86400' } });
    const path = new URL(req.url).pathname;
    if (path === '/') return out({ ok: true, planner: 'server radi', postavljeno: { ALLOWED_EMAILS: !!env.ALLOWED_EMAILS, ANTHROPIC_API_KEY: !!env.ANTHROPIC_API_KEY } });
    try {
      const h = R[req.method + ' ' + path]; if (!h) throw new Fail(404, 'Ne postoji');
      if (o && !okO) throw new Fail(403, 'Nedopušteno podrijetlo');
      const uid = await user(req, env); await db(env);
      const r = await h(req, env, uid);
      if (r instanceof Response) { for (const k in H) r.headers.set(k, H[k]); return r; }
      return out(r);
    } catch (e) {
      if (e instanceof Fail) return out({ error: e.message }, e.status);
      console.error(e.stack || e); return out({ error: 'Greška na serveru' }, 500);
    }
  },
  async scheduled(ev, env) {
    await db(env); const now = Date.now();
    // "sent" se postavi prije slanja da ista obavijest nikad ne dođe dvaput
    const { results } = await env.DB.prepare('UPDATE reminders SET sent=1 WHERE rowid IN (SELECT rowid FROM reminders WHERE sent=0 AND at<=?1 AND at>?2 ORDER BY at LIMIT 12) RETURNING *').bind(now, now - 36e5).all();
    if (!results.length) { if (new Date(now).getUTCMinutes() === 17) await env.DB.batch([env.DB.prepare('DELETE FROM reminders WHERE at<?').bind(now - 2 * 864e5), env.DB.prepare('DELETE FROM usage WHERE day<?').bind(new Date(now - 7 * 864e5).toISOString().slice(0, 10))]); return; }
    const vk = await vapid(env);
    for (const r of results) {
      const x = await pushTo(env, r.uid, { id: r.id, title: r.title, body: r.body, url: r.url }, vk);
      if (!x.ok && x.retry) await env.DB.prepare('UPDATE reminders SET sent=0 WHERE uid=? AND id=? AND at=?').bind(r.uid, r.id, r.at).run(); // privremena greška: pokušaj za minutu
    }
  },
};
