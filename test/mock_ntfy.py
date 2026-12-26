# Minimal ntfy-compatible server for tests: POST /<topic>, GET /<topic>/json?poll=1&since=, GET /<topic>/sse?since=
import json, sys, threading, time, random, string, hashlib, base64
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
LOCK = threading.Condition()
TOPICS = {}
def rid(): return ''.join(random.choice(string.ascii_letters + string.digits) for _ in range(12))
def after(msgs, since):
    if since in (None, '', 'all'): return list(msgs)
    for i, m in enumerate(msgs):
        if m['id'] == since: return msgs[i + 1:]
    if since.isdigit(): return [m for m in msgs if m['time'] >= int(since)]
    return list(msgs)
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
    def do_OPTIONS(self):
        self.send_response(200); self.cors(); self.send_header('Content-Length', '0'); self.end_headers()
    def do_POST(self):
        topic = urlparse(self.path).path.strip('/')
        body = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode('utf-8')
        if len(body.encode()) > 4096:
            self.send_response(413); self.cors(); self.end_headers(); return
        if topic == '_drop': # tests: the server forgets a room
            with LOCK: TOPICS.pop(body, None)
            self.send_response(200); self.cors(); self.send_header('Content-Length', '0'); self.end_headers(); return
        m = {'id': rid(), 'time': int(time.time()), 'event': 'message', 'topic': topic, 'message': body}
        with LOCK:
            TOPICS.setdefault(topic, []).append(m); LOCK.notify_all()
        out = json.dumps(m).encode()
        self.send_response(200); self.cors(); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)
    def do_GET(self):
        u = urlparse(self.path); q = parse_qs(u.query); parts = u.path.strip('/').split('/')
        if u.path == '/_dump':
            with LOCK: out = json.dumps({t: [m['message'] for m in ms] for t, ms in TOPICS.items()}).encode()
            self.send_response(200); self.cors(); self.send_header('Content-Type','application/json'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out); return
        if len(parts) != 2: self.send_response(404); self.cors(); self.send_header('Content-Length','0'); self.end_headers(); return
        topic, kind = parts; since = q.get('since', [None])[0]
        if kind == 'json' and q.get('poll', ['0'])[0] == '1':
            with LOCK: msgs = after(TOPICS.get(topic, []), since)
            out = ''.join(json.dumps(m) + '\n' for m in msgs).encode()
            self.send_response(200); self.cors(); self.send_header('Content-Type', 'application/x-ndjson'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out); return
        if kind == 'ws' and self.headers.get('Upgrade', '').lower() == 'websocket' and NO_WS:
            self.send_response(404); self.cors(); self.send_header('Content-Length', '0'); self.end_headers(); return
        if kind == 'ws' and self.headers.get('Upgrade', '').lower() == 'websocket':
            acc = base64.b64encode(hashlib.sha1((self.headers['Sec-WebSocket-Key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
            self.send_response(101); self.send_header('Upgrade', 'websocket'); self.send_header('Connection', 'Upgrade'); self.send_header('Sec-WebSocket-Accept', acc); self.end_headers()
            def frame(obj):
                b = json.dumps(obj).encode(); n = len(b)
                self.wfile.write(b'\x81' + (bytes([n]) if n < 126 else b'\x7e' + n.to_bytes(2, 'big') if n < 65536 else b'\x7f' + n.to_bytes(8, 'big')) + b); self.wfile.flush()
            try:
                frame({'id': rid(), 'time': int(time.time()), 'event': 'open', 'topic': topic})
                with LOCK:
                    allnow = list(TOPICS.get(topic, []))
                    msgs = after(allnow, since) if since else []
                sent = {m['id'] for m in allnow}
                for m in msgs: frame(m)
                while True:
                    with LOCK:
                        LOCK.wait(timeout=20)
                        new = [m for m in TOPICS.get(topic, []) if m['id'] not in sent]
                    for m in new: sent.add(m['id']); frame(m)
                    if not new: frame({'id': rid(), 'time': int(time.time()), 'event': 'keepalive', 'topic': topic})
            except Exception:
                pass
            self.close_connection = True
            return
        if kind == 'sse':
            self.send_response(200); self.cors(); self.send_header('Content-Type', 'text/event-stream'); self.send_header('Cache-Control', 'no-cache'); self.end_headers()
            try:
                self.wfile.write(('event: open\ndata: ' + json.dumps({'id': rid(), 'time': int(time.time()), 'event': 'open', 'topic': topic}) + '\n\n').encode()); self.wfile.flush()
                with LOCK:
                    allnow = list(TOPICS.get(topic, []))
                    msgs = after(allnow, since) if since else []
                sent = {m['id'] for m in allnow}
                for m in msgs: self.wfile.write(('data: ' + json.dumps(m) + '\n\n').encode())
                self.wfile.flush()
                while True:
                    with LOCK:
                        LOCK.wait(timeout=20)
                        new = [m for m in TOPICS.get(topic, []) if m['id'] not in sent]
                    for m in new:
                        sent.add(m['id']); self.wfile.write(('data: ' + json.dumps(m) + '\n\n').encode())
                    if not new: self.wfile.write(('event: keepalive\ndata: ' + json.dumps({'id': rid(), 'time': int(time.time()), 'event': 'keepalive', 'topic': topic}) + '\n\n').encode())
                    self.wfile.flush()
            except Exception:
                return
        self.send_response(404); self.cors(); self.send_header('Content-Length','0'); self.end_headers()
NO_WS = '--no-ws' in sys.argv  # a server with server-sent events only
ThreadingHTTPServer.daemon_threads = True
ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8766), H).serve_forever()
