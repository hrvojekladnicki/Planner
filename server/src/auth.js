// Provjera Google/Firebase prijave: potpis, projekt, rok i popis dopuštenih e-mailova
import { unb64u } from './push.js';
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let keys = null, keysAt = 0;
export class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function keyFor(kid) {
  if (!keys || Date.now() - keysAt > 36e5 || (!keys[kid] && Date.now() - keysAt > 6e4)) {
    const r = await fetch(JWKS, { cf: { cacheTtl: 3600 } }); if (!r.ok) throw new Fail(503, 'Provjera prijave trenutno nije dostupna');
    keys = Object.fromEntries((await r.json()).keys.map((k) => [k.kid, k])); keysAt = Date.now();
  }
  return keys[kid];
}
export async function user(req, env) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer /, ''), p = t.split('.');
  const no = () => new Fail(401, 'Prijava nije valjana. Osvježi Planner i pokušaj ponovno.');
  if (p.length !== 3) throw no();
  let h, c; try { h = JSON.parse(new TextDecoder().decode(unb64u(p[0]))); c = JSON.parse(new TextDecoder().decode(unb64u(p[1]))); } catch { throw no(); }
  if (h.alg !== 'RS256' || !h.kid) throw no();
  const jwk = await keyFor(h.kid); if (!jwk) throw no();
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  let sig; try { sig = unb64u(p[2]); } catch { throw no(); }
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, new TextEncoder().encode(p[0] + '.' + p[1]))) throw no();
  const now = Date.now() / 1000;
  if (c.aud !== env.FIREBASE_PROJECT || c.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT || !(c.exp > now) || !(c.iat < now + 60) || !c.sub) throw no();
  const allow = (env.ALLOWED_EMAILS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (!allow.length) throw new Fail(503, 'Na serveru nije postavljen ALLOWED_EMAILS');
  if (!c.email_verified || !allow.includes(String(c.email || '').toLowerCase())) throw new Fail(403, 'Ovaj Google račun nema pristup serveru');
  return c.sub;
}
