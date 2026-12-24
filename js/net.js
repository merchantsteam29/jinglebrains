// WebRTC over PeerJS's free public broker: no server of our own.
// The TV (host) registers a peer id made from the room code; each phone connects straight to it.
(function (global) {
  'use strict';

  const PREFIX = 'jinglebrains-v1-';
  const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const makeCode = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

  function niceError(e) {
    switch (e && e.type) {
      case 'peer-unavailable': return 'No game with that code. Check the TV and try again.';
      case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
        return 'Couldn\'t reach the game server. Check your internet.';
      case 'browser-incompatible': return 'This browser can\'t join. Try Chrome, Safari or Firefox.';
      default: return 'Connection problem: ' + ((e && (e.message || e.type)) || 'unknown');
    }
  }

  // Host: many connections. handlers = { onCode(code), onConn(conn), onData(conn, msg), onClose(conn), onError(text) }
  function host(handlers, tries = 0) {
    if (typeof Peer === 'undefined') { handlers.onError('Couldn\'t load the online library. Check your internet.'); return null; }
    const code = makeCode();
    const peer = new Peer(PREFIX + code);
    const api = { peer, code, conns: new Set(), destroy() { try { peer.destroy(); } catch (e) { /* gone */ } } };
    peer.on('open', () => handlers.onCode(code));
    peer.on('connection', c => {
      c.on('open', () => { api.conns.add(c); handlers.onConn(c); });
      c.on('data', d => handlers.onData(c, d));
      const closed = () => { if (api.conns.delete(c)) handlers.onClose(c); };
      c.on('close', closed);
      c.on('error', closed);
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && tries < 6) {
        peer.destroy();
        const again = host(handlers, tries + 1);
        if (again) Object.assign(api, again);
        return;
      }
      if (e.type === 'peer-unavailable') return; // irrelevant for host
      handlers.onError(niceError(e));
    });
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    return api;
  }

  // Phone: one connection to the host. handlers = { onOpen(), onData(msg), onClose(), onError(text) }
  function join(code, handlers) {
    if (typeof Peer === 'undefined') { handlers.onError('Couldn\'t load the online library. Check your internet.'); return null; }
    const peer = new Peer();
    const api = {
      peer, conn: null, closed: false,
      send(m) { if (api.conn && api.conn.open) api.conn.send(m); },
      destroy() { api.closed = true; try { peer.destroy(); } catch (e) { /* gone */ } },
    };
    peer.on('open', () => {
      const c = peer.connect(PREFIX + code.toUpperCase().trim(), { reliable: true });
      api.conn = c;
      c.on('open', () => handlers.onOpen());
      c.on('data', d => handlers.onData(d));
      c.on('close', () => { if (!api.closed) handlers.onClose(); });
      c.on('error', () => { if (!api.closed) handlers.onClose(); });
    });
    peer.on('error', e => handlers.onError(niceError(e)));
    peer.on('disconnected', () => { if (!peer.destroyed && !api.closed) peer.reconnect(); });
    return api;
  }

  global.Net = { host, join };
})(window);
