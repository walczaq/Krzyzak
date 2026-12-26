// Krzyżak relay: a small server that speaks the part of the ntfy protocol the game uses.
//   POST /<topic>                      body = one message (text, up to 16 KB)  -> the stored message as JSON
//   GET  /<topic>/json?poll=1&since=   -> stored messages, one JSON per line (since = all | message id)
//   GET  /<topic>/ws?since=            -> WebSocket: {"event":"open"}, then every message as JSON
// One Durable Object per topic keeps the messages (7 days, newest 400) and the open sockets.
// Sockets use the hibernation API, so a quiet room costs nothing while the phones stay connected.
import { DurableObject } from 'cloudflare:workers';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Max-Age': '86400' };
const TOPIC_RE = /^krzyzak-[a-z0-9]{4,32}$/;
const KEEP_MS = 7 * 24 * 3600 * 1000, KEEP_N = 400, MAX_BODY = 16384, MAX_PER_MIN = 600, MAX_SOCKETS = 16;
const json = (obj, status) => new Response(JSON.stringify(obj) + '\n', { status: status || 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (status, error) => json({ http: status, error }, status);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/' || url.pathname === '/v1/health') return json({ healthy: true, relay: 'krzyzak' });
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 1 || parts.length > 2 || !TOPIC_RE.test(parts[0])) return fail(404, 'not found');
    const post = parts.length === 1 && (request.method === 'POST' || request.method === 'PUT');
    const read = parts.length === 2 && request.method === 'GET' && (parts[1] === 'json' || parts[1] === 'ws');
    if (!post && !read) return fail(404, 'not found');
    if (post && +request.headers.get('Content-Length') > MAX_BODY) return fail(413, 'message too large');
    return env.ROOM.get(env.ROOM.idFromName(parts[0])).fetch(request);
  }
};

const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return Array.from(a, b => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join(''); };

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS msgs (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, time INTEGER NOT NULL, body TEXT NOT NULL)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answered without waking the object
  }
  row(topic, r) { return { id: r.id, time: r.time, event: 'message', topic, message: r.body }; }
  since(topic, since) {
    const sql = this.ctx.storage.sql;
    if (!since) return [];
    let from = 0;
    if (since !== 'all') { const hit = sql.exec('SELECT seq FROM msgs WHERE id = ?', since).toArray()[0]; if (hit) from = hit.seq; }
    return sql.exec('SELECT id, time, body FROM msgs WHERE seq > ? ORDER BY seq', from).toArray().map(r => this.row(topic, r));
  }
  async fetch(request) {
    const url = new URL(request.url), parts = url.pathname.split('/').filter(Boolean), topic = parts[0];
    const sql = this.ctx.storage.sql;
    if (parts.length === 1) {
      const body = await request.text();
      if (!body) return fail(400, 'empty message');
      if (new TextEncoder().encode(body).length > MAX_BODY) return fail(413, 'message too large');
      const now = Date.now(), time = Math.floor(now / 1000);
      if (sql.exec('SELECT COUNT(*) AS c FROM msgs WHERE time > ?', time - 60).one().c >= MAX_PER_MIN) return new Response(JSON.stringify({ http: 429, error: 'too many messages' }), { status: 429, headers: { ...CORS, 'Content-Type': 'application/json', 'Retry-After': '20' } });
      const id = newId();
      sql.exec('INSERT INTO msgs (id, time, body) VALUES (?, ?, ?)', id, time, body);
      sql.exec('DELETE FROM msgs WHERE time < ? OR seq <= (SELECT MAX(seq) FROM msgs) - ?', Math.floor((now - KEEP_MS) / 1000), KEEP_N);
      await this.ctx.storage.setAlarm(now + KEEP_MS); // a room nobody writes to for 7 days is wiped
      const m = { id, time, event: 'message', topic, message: body }, frame = JSON.stringify(m);
      for (const ws of this.ctx.getWebSockets()) { try { ws.send(frame); } catch (e) {} }
      return json(m);
    }
    if (parts[1] === 'json') {
      const out = this.since(topic, url.searchParams.get('since') || 'all').map(m => JSON.stringify(m) + '\n').join('');
      return new Response(out, { headers: { ...CORS, 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } });
    }
    if (request.headers.get('Upgrade') !== 'websocket') return fail(426, 'websocket expected');
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return fail(429, 'too many connections');
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].send(JSON.stringify({ id: newId(), time: Math.floor(Date.now() / 1000), event: 'open', topic, relay: 'krzyzak' }));
    for (const m of this.since(topic, url.searchParams.get('since'))) pair[1].send(JSON.stringify(m));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage() {} // phones only send "ping" (answered automatically)
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch (e) {} }
  webSocketError(ws) { try { ws.close(1011); } catch (e) {} }
  async alarm() { this.ctx.storage.sql.exec('DELETE FROM msgs'); }
}
