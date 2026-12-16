// Minimal Discord Rich Presence client over Discord's local IPC pipe (no external dependency).
import net from 'node:net';

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };

// Where Discord listens. Windows: a named pipe. Linux/Mac: a socket file, in a folder that depends on how
// Discord was installed (normal, Flatpak or Snap). Each place has numbers 0-9 (one per running Discord).
function ipcPaths() {
  const n = [...Array(10).keys()];
  if (process.platform === 'win32') return n.map((i) => `\\\\?\\pipe\\discord-ipc-${i}`);
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
  const dirs = [base, `${base}/app/com.discordapp.Discord`, `${base}/app/dev.vencord.Vesktop`, `${base}/snap.discord`, '/tmp'];
  return [...new Set(dirs)].flatMap((d) => n.map((i) => `${d}/discord-ipc-${i}`));
}

export class DiscordPresence {
  constructor() {
    this.clientId = null;
    this.sock = null;
    this.ready = false;
    this.pending = null; // last activity requested (re-sent after reconnect)
    this.retryTimer = null;
    this.status = 'off';
    this.onStatus = () => {};
  }

  setStatus(s) { if (this.status !== s) { this.status = s; this.onStatus(s); } }

  configure(clientId) {
    clientId = (clientId || '').trim();
    if (clientId === this.clientId) return;
    this.disconnect();
    this.clientId = clientId || null;
    if (this.clientId) this.connect();
    else this.setStatus('off');
  }

  connect(pipe = 0) {
    clearTimeout(this.retryTimer);
    if (!this.clientId) return;
    const paths = ipcPaths();
    if (pipe >= paths.length) { this.setStatus('discord-not-running'); this.retryTimer = setTimeout(() => this.connect(0), 20000); return; }
    const sock = net.createConnection(paths[pipe]);
    let opened = false;
    sock.once('connect', () => {
      opened = true;
      this.sock = sock;
      this.write(OP.HANDSHAKE, { v: 1, client_id: this.clientId });
    });
    sock.once('error', () => { if (!opened) this.connect(pipe + 1); });
    let buf = Buffer.alloc(0);
    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 8) {
        const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
        if (buf.length < 8 + len) break;
        let msg = null;
        try { msg = JSON.parse(buf.subarray(8, 8 + len).toString('utf8')); } catch {}
        buf = buf.subarray(8 + len);
        this.handle(op, msg);
      }
    });
    sock.on('close', () => {
      if (this.sock !== sock) return;
      this.sock = null;
      this.ready = false;
      if (this.clientId) {
        if (this.status === 'connected') this.setStatus('reconnecting');
        this.retryTimer = setTimeout(() => this.connect(0), 15000);
      }
    });
  }

  handle(op, msg) {
    if (op === OP.PING) return this.write(OP.PONG, msg);
    if (op === OP.CLOSE) { this.setStatus(msg?.code === 4000 ? 'bad-client-id' : 'closed'); return; }
    if (msg?.evt === 'READY') {
      this.ready = true;
      this.setStatus('connected');
      if (this.pending !== undefined) this.send(this.pending);
    } else if (msg?.evt === 'ERROR') {
      console.warn('Discord RPC error', msg.data);
      if (/client id/i.test(msg.data?.message || '')) this.setStatus('bad-client-id');
    }
  }

  write(op, data) {
    if (!this.sock) return;
    const json = Buffer.from(JSON.stringify(data), 'utf8');
    const head = Buffer.alloc(8);
    head.writeInt32LE(op, 0);
    head.writeInt32LE(json.length, 4);
    this.sock.write(Buffer.concat([head, json]));
  }

  send(activity) {
    this.write(OP.FRAME, {
      cmd: 'SET_ACTIVITY',
      args: { pid: process.pid, activity: activity || null },
      nonce: `${Date.now()}-${Math.random()}`,
    });
  }

  /** activity: {title, artist, album, imageUrl, startMs, endMs} or null to clear */
  update(info) {
    const activity = info ? {
      type: 2, // "Listening to"
      details: trim(info.title),
      state: trim(`by ${info.artist}`),
      timestamps: info.startMs ? { start: Math.round(info.startMs), end: Math.round(info.endMs) } : undefined,
      assets: {
        large_image: info.imageUrl || undefined,
        large_text: trim(info.album),
      },
    } : null;
    this.pending = activity;
    if (this.ready) this.send(activity);
  }

  disconnect() {
    clearTimeout(this.retryTimer);
    if (this.sock) { try { this.update(null); this.sock.end(); } catch {} }
    this.sock = null;
    this.ready = false;
  }
}

function trim(s) {
  s = String(s || '').trim();
  if (s.length < 2) s = s.padEnd(2, ' ');
  return s.length > 127 ? s.slice(0, 126) + '…' : s;
}
