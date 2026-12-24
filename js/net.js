// Networking: one TV host, many phones, no server of our own.
//
// Main path: public MQTT brokers over secure WebSockets. Works on any network that can browse the web,
// with no NAT / Wi-Fi isolation problems. The host listens on several brokers at once; a phone uses the
// first one that answers.
// Backup path: direct WebRTC via PeerJS, in case MQTT is blocked.
//
// A "conn" handed to the host is anything with send(msg), close() and .open.
(function (global) {
  'use strict';

  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081',
  ];
  const ROOT = 'jinglebrains/v2/';
  const PEER_PREFIX = 'jinglebrains-v1-';
  const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const PING_MS = 4000, DEAD_MS = 15000;
  const makeCode = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
  const rid = () => Math.random().toString(36).slice(2, 10);
  const enc = m => JSON.stringify(m);
  const dec = p => { try { return JSON.parse(typeof p === 'string' ? p : new TextDecoder().decode(p)); } catch (e) { return null; } };
  const hasMqtt = () => typeof mqtt !== 'undefined' && mqtt.connect;
  const hasPeer = () => typeof Peer !== 'undefined';

  function mqttClient(url, extra) {
    return mqtt.connect(url, Object.assign({
      clientId: 'jb_' + rid(), clean: true, connectTimeout: 7000, reconnectPeriod: 3000, keepalive: 30, protocolVersion: 4,
    }, extra || {}));
  }

  // =============== HOST ===============
  // handlers = { onCode(code), onConn(conn), onData(conn, msg), onClose(conn), onError(text) }
  function host(handlers) {
    const code = makeCode();
    const t = ROOT + code + '/';
    const api = { code, clients: [], peer: null, timers: [] };
    const vconns = new Map(); // "brokerIndex:cid" -> virtual conn
    let anyUp = false;

    function closeV(key, notify) {
      const c = vconns.get(key);
      if (!c) return;
      vconns.delete(key);
      c.open = false;
      if (notify) handlers.onClose(c);
    }

    if (hasMqtt()) {
      BROKERS.forEach((url, bi) => {
        const cl = mqttClient(url);
        api.clients.push(cl);
        cl.on('connect', () => {
          cl.subscribe(t + 'h', { qos: 1 });
          if (!anyUp) { anyUp = true; }
        });
        cl.on('error', () => { /* mqtt.js retries by itself */ });
        cl.on('message', (topic, payload) => {
          const m = dec(payload);
          if (!m || typeof m.from !== 'string') return;
          const key = bi + ':' + m.from;
          let c = vconns.get(key);
          if (m.t === 'probe') { cl.publish(t + 'p/' + m.from, enc({ t: 'here' }), { qos: 0 }); return; }
          if (m.t === 'bye') { closeV(key, true); return; }
          if (!c) {
            if (m.t !== 'hello') { cl.publish(t + 'p/' + m.from, enc({ t: 'rehello' }), { qos: 1 }); return; }
            c = {
              open: true, last: Date.now(), kind: 'mqtt',
              send(msg) { if (c.open) cl.publish(t + 'p/' + m.from, enc(msg), { qos: 1 }); },
              close() { closeV(key, true); },
            };
            vconns.set(key, c);
            handlers.onConn(c);
          }
          c.last = Date.now();
          if (m.t === 'ping') return;
          handlers.onData(c, m);
        });
      });
      // host heartbeat + dead-phone sweep
      api.timers.push(setInterval(() => {
        api.clients.forEach(cl => { if (cl.connected) cl.publish(t + 'all', enc({ t: 'ping' }), { qos: 0 }); });
        const now = Date.now();
        for (const [key, c] of vconns) if (now - c.last > DEAD_MS) closeV(key, true);
      }, PING_MS));
    }

    // Backup: PeerJS with the same room code.
    if (hasPeer()) {
      try {
        const peer = new Peer(PEER_PREFIX + code, { debug: 0 });
        api.peer = peer;
        const pconns = new Set();
        api.timers.push(setInterval(() => { for (const c of pconns) if (c.open) { try { c.send({ t: 'ping' }); } catch (e) { /* ok */ } } }, PING_MS));
        peer.on('connection', c => {
          c.on('open', () => { pconns.add(c); handlers.onConn(c); });
          c.on('data', d => handlers.onData(c, d));
          let done = false;
          const closed = () => { pconns.delete(c); if (!done) { done = true; handlers.onClose(c); } };
          c.on('close', closed);
          c.on('error', closed);
        });
        peer.on('error', () => { /* backup path only */ });
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
      } catch (e) { /* backup path only */ }
    }

    if (!hasMqtt() && !hasPeer()) handlers.onError('Couldn\'t load the online parts. Check your internet and refresh.');
    setTimeout(() => handlers.onCode(code), 0);
    // If no broker connects at all after a while, warn the host.
    setTimeout(() => {
      if (!api.clients.some(cl => cl.connected) && !(api.peer && api.peer.open)) handlers.onError('Having trouble getting online. Check this screen\'s internet.');
    }, 12000);

    api.destroy = () => {
      api.timers.forEach(clearInterval);
      api.clients.forEach(cl => { try { cl.end(true); } catch (e) { /* ok */ } });
      try { if (api.peer) api.peer.destroy(); } catch (e) { /* ok */ }
    };
    return api;
  }

  // =============== PHONE ===============
  // Tries all MQTT brokers at once, then PeerJS. A path counts as working once the host answers the hello.
  // handlers = { onOpen(), onData(msg), onClose(), onError(text) }
  function join(code, hello, handlers) {
    code = code.toUpperCase().trim();
    const t = ROOT + code + '/';
    const api = { closed: false, send() {}, destroy() { api.closed = true; cleanup(); } };
    let cleanup = () => {};
    let lastFromHost = 0, watch = 0;

    const attempts = [];
    if (hasMqtt()) attempts.push(tryMqttAll);
    if (hasPeer()) attempts.push(tryPeer);
    let idx = 0;

    function nextAttempt() {
      cleanup();
      if (api.closed) return;
      if (idx >= attempts.length) {
        handlers.onError('Couldn\'t find a game with code ' + code + '. Check the code on the TV, and make sure the TV page is still open.');
        return;
      }
      attempts[idx++]();
    }

    function established(sendFn) {
      api.send = sendFn;
      lastFromHost = Date.now();
      clearInterval(watch);
      watch = setInterval(() => {
        if (Date.now() - lastFromHost > DEAD_MS) { clearInterval(watch); lost(); }
      }, 2000);
      handlers.onOpen();
    }
    let lostOnce = false;
    function lost() {
      if (lostOnce || api.closed) return;
      lostOnce = true;
      cleanup();
      handlers.onClose();
    }

    // Ask every broker at once whether the TV is there; use the first that answers.
    function tryMqttAll() {
      let winner = null, ok = false, gaveUp = false, ping = 0, probeTimer = 0;
      const probes = BROKERS.map(url => {
        const cid = rid();
        const cl = mqttClient(url, {
          reconnectPeriod: 2000,
          will: { topic: t + 'h', payload: enc({ t: 'bye', from: cid }), qos: 0, retain: false },
        });
        const pr = { cl, cid, pub: m => cl.publish(t + 'h', enc(Object.assign({ from: cid }, m)), { qos: 1 }) };
        cl.on('connect', () => {
          if (gaveUp || (winner && winner !== pr)) return;
          cl.subscribe([t + 'p/' + cid, t + 'all'], { qos: 1 }, () => {
            if (winner === pr) pr.pub(hello); else if (!winner) pr.pub({ t: 'probe' });
          });
        });
        cl.on('error', () => { /* retries itself; the timeout decides */ });
        cl.on('message', (topic, payload) => {
          if (gaveUp || api.closed) return;
          const m = dec(payload);
          if (!m) return;
          if (!winner) { pick(pr); return; } // a heartbeat or a probe answer: the TV is on this broker
          if (winner !== pr) return;
          lastFromHost = Date.now();
          if (topic === t + 'all' || m.t === 'here') return;
          if (m.t === 'rehello') { pr.pub(hello); return; }
          if (!ok) {
            ok = true;
            clearTimeout(timeout);
            ping = setInterval(() => pr.pub({ t: 'ping' }), PING_MS);
            established(msg => pr.pub(msg));
          }
          handlers.onData(m);
        });
        return pr;
      });
      function pick(pr) {
        winner = pr;
        clearInterval(probeTimer);
        probes.forEach(o => { if (o !== pr) { try { o.cl.end(true); } catch (e) { /* ok */ } } });
        pr.pub(hello);
      }
      // keep probing in case the first probe was sent before the TV was listening
      probeTimer = setInterval(() => probes.forEach(o => { if (!winner && o.cl.connected) o.pub({ t: 'probe' }); }), 2000);
      const timeout = setTimeout(() => { if (!ok) { gaveUp = true; nextAttempt(); } }, 10000);
      cleanup = () => {
        clearTimeout(timeout); clearInterval(ping); clearInterval(probeTimer); clearInterval(watch);
        probes.forEach(o => {
          try { if (o === winner && ok) o.pub({ t: 'bye' }); } catch (e) { /* ok */ }
          try { o.cl.end(false); } catch (e) { /* ok */ }
        });
      };
    }

    function tryPeer() {
      let ok = false, gaveUp = false;
      const peer = new Peer({ debug: 0 });
      const timeout = setTimeout(() => { if (!ok) { gaveUp = true; nextAttempt(); } }, 12000);
      cleanup = () => { clearTimeout(timeout); clearInterval(watch); try { peer.destroy(); } catch (e) { /* ok */ } };
      peer.on('open', () => {
        const c = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
        c.on('open', () => c.send(hello));
        c.on('data', d => {
          if (gaveUp || api.closed) return;
          lastFromHost = Date.now();
          if (!ok) { ok = true; clearTimeout(timeout); established(m => { if (c.open) c.send(m); }); }
          handlers.onData(d);
        });
        c.on('close', () => { if (ok) lost(); });
        c.on('error', () => { if (ok) lost(); });
      });
      peer.on('error', () => { if (!ok && !gaveUp) { gaveUp = true; clearTimeout(timeout); nextAttempt(); } else if (ok) lost(); });
    }

    nextAttempt();
    return api;
  }

  global.Net = { host, join };
})(window);
