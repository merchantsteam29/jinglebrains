// The TV / laptop screen: runs the game, keeps score, and sends each phone its own view.
(function (global) {
  'use strict';
  const { esc, shuffle, $, toast, confetti } = FX;

  const TEAMS = {
    elf: { name: 'Team Elf', icon: '🧝' },
    deer: { name: 'Team Reindeer', icon: '🦌' },
  };
  const SYMS = ['🎁', '🎄', '🔔', '❄️'];
  const ROUNDS = {
    trivia: { title: 'Christmas Trivia', icon: '🎅', time: 20, desc: 'Pick the right answer on your phone. The faster you answer, the more points you get!' },
    emoji: { title: 'Emoji Guess', icon: '🤔', time: 20, desc: 'Which Christmas movie or song do these emoji spell out?' },
    family: { title: 'The Family Round', icon: '👪', time: 18, desc: 'All about YOU lot! In the "most likely to…" questions, the family vote decides the right answer, so pick who everyone else will pick!' },
  };
  const LENGTHS = {
    quick: { trivia: 4, emoji: 4, family: 4 },
    medium: { trivia: 10, emoji: 8, family: 7 },
    long: { trivia: 20, emoji: 15, family: 15 },
  };
  const CUSTOM_KEY = 'jinglebrains-custom-v1';
  const REVEAL_MS = 7000, INTRO_MS = 5000, SCORES_MS = 9000;

  const S = {
    net: null, code: '', players: new Map(), byConn: new Map(),
    phase: 'lobby', rounds: [], ri: 0, qi: 0, qid: 0, cur: null, answers: new Map(),
    qStart: 0, qEnd: 0, tickTimer: 0, autoTimer: 0, autoAt: 0, lastTickSec: -1,
    settings: { len: 'medium', trivia: true, emoji: true, family: true, auto: true },
  };
  let uid = 0;

  // ---------- custom questions ----------
  function loadCustom() {
    try { const v = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function saveCustom(list) { try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); } catch (e) { toast('Couldn\'t save. Is this a private window?'); } }

  // ---------- helpers ----------
  const list = () => [...S.players.values()];
  const online = () => list().filter(p => p.online);
  const ranked = () => list().sort((a, b) => b.score - a.score);
  function teamScore(team) {
    const m = list().filter(p => p.team === team);
    return m.length ? Math.round(m.reduce((s, p) => s + p.score, 0) / m.length) : 0;
  }
  function teamSizes() { const c = { elf: 0, deer: 0 }; for (const p of S.players.values()) c[p.team]++; return c; }
  function smallerTeam() { const c = teamSizes(); return c.elf <= c.deer ? 'elf' : 'deer'; }
  function rankOf(p) { return ranked().findIndex(x => x.id === p.id) + 1; }
  function joinUrl() { return location.origin + location.pathname + '?room=' + S.code; }

  // ---------- networking ----------
  function start() {
    $('#hstage').innerHTML = '<div class="intro"><div class="ricon">🛷</div><h2>Getting the sleigh ready…</h2></div>';
    S.net = Net.host({
      onCode(code) { S.code = code; render(); },
      onConn() { /* wait for hello */ },
      onData: handleMsg,
      onClose(conn) {
        const id = S.byConn.get(conn); S.byConn.delete(conn);
        const p = id && S.players.get(id);
        if (p && p.conn === conn) { p.online = false; p.conn = null; refreshLight(); }
      },
      onError(msg) { toast(msg, 5000); },
    });
    const bots = parseInt(new URLSearchParams(location.search).get('bots'), 10);
    if (bots > 0) for (let i = 0; i < Math.min(bots, 12); i++) addBot(i);
    bindKeys();
    Sound.init();
    Sound.music(true);
  }

  function handleMsg(conn, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') return hello(conn, m);
    const p = S.players.get(S.byConn.get(conn));
    if (!p) return;
    if (m.t === 'team' && S.phase === 'lobby' && TEAMS[m.team]) { p.team = m.team; render(); sendView(p); }
    if (m.t === 'ans') answer(p, m.qid, m.c);
  }

  function cleanName(n) { return String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Mystery Elf'; }
  function uniqueName(name, id) {
    const taken = n => list().some(p => p.id !== id && p.name.toLowerCase() === n.toLowerCase());
    if (!taken(name)) return name;
    for (let i = 2; ; i++) if (!taken(name + ' ' + i)) return name + ' ' + i;
  }

  function hello(conn, m) {
    const id = String(m.id || '').slice(0, 40) || ('p' + (++uid));
    let p = S.players.get(id);
    const avatar = String(m.avatar || '🎅').slice(0, 8);
    if (p) { // reconnecting phone keeps its score
      if (p.conn && p.conn !== conn) { try { p.conn.close(); } catch (e) { /* ok */ } }
      p.conn = conn; p.online = true; p.avatar = avatar;
      p.name = uniqueName(cleanName(m.name), id);
      if (S.phase === 'lobby' && TEAMS[m.team]) p.team = m.team;
    } else {
      p = {
        id, conn, online: true, bot: false, avatar, name: uniqueName(cleanName(m.name), id),
        team: TEAMS[m.team] ? m.team : smallerTeam(), score: 0, gain: 0, choice: null, correct: false,
      };
      S.players.set(id, p);
      Sound.sfx.join();
      toast(p.avatar + ' ' + p.name + ' joined ' + TEAMS[p.team].name + '!');
    }
    S.byConn.set(conn, id);
    conn.send({ t: 'welcome', id, name: p.name });
    refreshLight();
    sendView(p);
  }

  function addBot(i) {
    const names = ['Bot Grandpa', 'Bot Auntie', 'Bot Timmy', 'Bot Rosie', 'Bot Uncle', 'Bot Nana', 'Bot Max', 'Bot Lily', 'Bot Sam', 'Bot Zoe', 'Bot Jo', 'Bot Ed'];
    const id = 'bot' + i;
    S.players.set(id, { id, conn: null, online: true, bot: true, avatar: ['🤖', '👾', '🦾'][i % 3], name: names[i], team: i % 2 ? 'deer' : 'elf', score: 0, gain: 0, choice: null, correct: false });
  }
  function botsAnswer() {
    for (const p of list()) {
      if (!p.bot) continue;
      const qid = S.qid, n = S.cur.options.length;
      setTimeout(() => {
        if (S.phase !== 'q' || S.qid !== qid) return;
        const right = S.cur.correct ? [...S.cur.correct][0] : 0;
        answer(p, qid, Math.random() < 0.6 ? right : Math.floor(Math.random() * n));
      }, 1500 + Math.random() * 10000);
    }
  }

  // ---------- views sent to phones ----------
  function viewFor(p) {
    const v = {
      t: 'v', ph: S.phase,
      me: { name: p.name, avatar: p.avatar, team: p.team, score: p.score, rank: rankOf(p), of: S.players.size },
      teams: { elf: teamScore('elf'), deer: teamScore('deer') },
    };
    const r = S.rounds[S.ri];
    if (S.phase === 'intro') v.round = { title: ROUNDS[r.kind].title, icon: ROUNDS[r.kind].icon, desc: ROUNDS[r.kind].desc, n: S.ri + 1, of: S.rounds.length };
    if (S.phase === 'q' || S.phase === 'reveal') {
      const c = S.cur;
      Object.assign(v, { qid: S.qid, kind: c.kind, text: c.text, emoji: c.emoji || '', options: c.options });
      if (S.phase === 'q') {
        const a = S.answers.get(p.id);
        v.mine = a ? a.c : null;
        v.left = Math.max(0, S.qEnd - Date.now());
        v.time = c.time * 1000;
      } else {
        Object.assign(v, { correct: [...c.correct], mine: p.choice, ok: p.correct, gain: p.gain, verdict: c.verdict || '' });
      }
    }
    if (S.phase === 'final') {
      const e = teamScore('elf'), d = teamScore('deer');
      v.winner = e === d ? 'tie' : (e > d ? 'elf' : 'deer');
    }
    return v;
  }
  function sendView(p) { if (p.conn && p.online) { try { p.conn.send(viewFor(p)); } catch (e) { /* dropped */ } } }
  function broadcast() { for (const p of S.players.values()) sendView(p); }

  // ---------- game flow ----------
  function buildGame() {
    const n = LENGTHS[S.settings.len];
    const rounds = [];
    if (S.settings.trivia) rounds.push({ kind: 'trivia', qs: shuffle(QB.trivia).slice(0, n.trivia).map(x => ({ kind: 'trivia', text: x.q, answers: x.a })) });
    if (S.settings.emoji) rounds.push({ kind: 'emoji', qs: shuffle(QB.emoji).slice(0, n.emoji).map(x => ({ kind: 'emoji', text: 'Which Christmas movie or song is this?', emoji: x.e, answers: x.a })) });
    if (S.settings.family) {
      const custom = shuffle(loadCustom()).slice(0, n.family).map(x => ({ kind: 'custom', text: x.q, right: x.a, wrong: x.w || [] }));
      const likely = shuffle(QB.likely).slice(0, n.family - custom.length).map(t => ({ kind: 'likely', text: t }));
      rounds.push({ kind: 'family', qs: shuffle(custom.concat(likely)) });
    }
    return rounds;
  }

  function prepare(def, roundKind) {
    const time = ROUNDS[roundKind].time;
    const c = { kind: def.kind, text: def.text, emoji: def.emoji, time, options: [], correct: new Set(), verdict: '' };
    if (def.kind === 'trivia' || def.kind === 'emoji') {
      const order = shuffle([0, 1, 2, 3]);
      c.options = order.map(i => def.answers[i]);
      c.correct.add(order.indexOf(0));
    } else if (def.kind === 'custom') {
      const right = def.right, lc = right.toLowerCase();
      const used = new Set([lc]);
      const wrong = [];
      const addW = w => { w = String(w || '').trim(); if (w && !used.has(w.toLowerCase()) && wrong.length < 3) { used.add(w.toLowerCase()); wrong.push(w); } };
      def.wrong.forEach(addW);
      shuffle(list().map(p => p.name)).forEach(addW);
      shuffle(QB.fillers).forEach(addW);
      c.options = shuffle([right].concat(wrong));
      c.correct.add(c.options.indexOf(right));
    } else { // likely: options are player names; the vote decides
      const names = shuffle([...new Set(list().map(p => p.name))]).slice(0, 4);
      for (const f of shuffle(QB.fillers)) { if (names.length >= 2) break; names.push(f); }
      c.options = names;
    }
    return c;
  }

  function startGame() {
    if (!S.players.size) { toast('Wait for at least one player to join!'); return; }
    S.rounds = buildGame();
    if (!S.rounds.length) { toast('Turn on at least one round!'); return; }
    for (const p of S.players.values()) { p.score = 0; p.gain = 0; p.choice = null; p.correct = false; }
    S.ri = 0; S.qi = 0;
    showIntro();
  }

  function clearTimers() { clearInterval(S.tickTimer); clearTimeout(S.autoTimer); S.tickTimer = 0; S.autoTimer = 0; S.autoAt = 0; }
  function autoAdvance(ms, force) {
    clearTimeout(S.autoTimer);
    if (!S.settings.auto && !force) { S.autoAt = 0; return; }
    S.autoAt = Date.now() + ms;
    S.autoTimer = setTimeout(next, ms);
  }

  function showIntro() {
    clearTimers();
    S.phase = 'intro';
    Sound.duck(false); Sound.sfx.whoosh();
    render(); broadcast();
    autoAdvance(INTRO_MS, true);
  }

  function startQuestion() {
    clearTimers();
    const r = S.rounds[S.ri];
    S.cur = prepare(r.qs[S.qi], r.kind);
    S.qid++;
    S.answers.clear();
    S.phase = 'q';
    S.qStart = Date.now(); S.qEnd = S.qStart + S.cur.time * 1000; S.lastTickSec = -1;
    Sound.duck(true); Sound.sfx.whoosh();
    render(); broadcast();
    S.tickTimer = setInterval(tick, 100);
    botsAnswer();
  }

  function tick() {
    const left = S.qEnd - Date.now();
    const bar = $('#tbar'), num = $('#tnum');
    if (bar) bar.style.transform = 'scaleX(' + Math.max(0, left / (S.cur.time * 1000)) + ')';
    const sec = Math.ceil(Math.max(0, left) / 1000);
    if (num) num.textContent = sec;
    if (sec !== S.lastTickSec) { S.lastTickSec = sec; if (sec <= 5 && sec > 0) Sound.sfx.tick(); }
    const waiting = online().filter(p => !S.answers.has(p.id)).length;
    if (left <= 0 || (waiting === 0 && online().length > 0 && Date.now() - S.qStart > 800)) endQuestion();
  }

  function answer(p, qid, c) {
    if (S.phase !== 'q' || qid !== S.qid || S.answers.has(p.id)) return;
    c = Number(c);
    if (!Number.isInteger(c) || c < 0 || c >= S.cur.options.length) return;
    S.answers.set(p.id, { c, t: Date.now() });
    renderAnswered();
    sendView(p);
  }

  function endQuestion() {
    clearTimers();
    const c = S.cur, dur = c.time * 1000;
    if (c.kind === 'likely') {
      const counts = c.options.map((_, i) => [...S.answers.values()].filter(a => a.c === i).length);
      const max = Math.max(0, ...counts);
      if (max > 0) counts.forEach((n, i) => { if (n === max) c.correct.add(i); });
      const winners = [...c.correct].map(i => c.options[i]);
      c.verdict = max === 0 ? 'Nobody voted! 🙈' : 'The family has spoken: ' + winners.join(' & ') + '!';
    }
    for (const p of S.players.values()) {
      const a = S.answers.get(p.id);
      p.choice = a ? a.c : null;
      p.correct = !!a && c.correct.has(a.c);
      if (!p.correct) p.gain = 0;
      else if (c.kind === 'likely') p.gain = 500;
      else p.gain = 500 + Math.round(500 * Math.max(0, Math.min(1, (S.qEnd - a.t) / dur)));
      p.score += p.gain;
    }
    S.phase = 'reveal';
    Sound.duck(false); Sound.sfx.reveal();
    render(); broadcast();
    autoAdvance(REVEAL_MS);
  }

  function next() {
    const r = S.rounds[S.ri];
    if (S.phase === 'intro') return startQuestion();
    if (S.phase === 'q') return endQuestion();
    if (S.phase === 'reveal') {
      if (S.qi + 1 < r.qs.length) { S.qi++; return startQuestion(); }
      if (S.ri + 1 < S.rounds.length) return showScores();
      return showFinal();
    }
    if (S.phase === 'scores') { S.ri++; S.qi = 0; return showIntro(); }
  }

  function showScores() {
    clearTimers();
    S.phase = 'scores';
    Sound.sfx.reveal();
    render(); broadcast();
    autoAdvance(SCORES_MS);
  }

  function showFinal() {
    clearTimers();
    S.phase = 'final';
    Sound.sfx.fanfare();
    render(); broadcast();
    confetti(220);
    setTimeout(() => confetti(160), 1200);
    setTimeout(() => confetti(160), 2600);
  }

  function backToLobby() {
    clearTimers();
    for (const p of S.players.values()) { p.score = 0; p.gain = 0; }
    for (const [id, p] of S.players) if (!p.online) S.players.delete(id);
    S.phase = 'lobby';
    render(); broadcast();
  }

  // ---------- host rendering ----------
  function renderBar() {
    const sizes = teamSizes();
    const inLobby = S.phase === 'lobby';
    $('#hTeams').innerHTML = Object.keys(TEAMS).map(t =>
      `<div class="tchip ${t}">${TEAMS[t].icon} ${TEAMS[t].name} · ${inLobby ? sizes[t] + (sizes[t] === 1 ? ' player' : ' players') : teamScore(t) + ' pts'}</div>`).join('');
  }

  function playerChip(p, clickable) {
    return `<button class="pchip${p.online ? '' : ' off'}" ${clickable ? `data-move="${esc(p.id)}"` : ''} title="Tap to switch team">
      <span>${esc(p.avatar)}</span><span>${esc(p.name)}</span>${clickable ? `<span class="x" data-kick="${esc(p.id)}" title="Remove">✕</span>` : ''}</button>`;
  }

  function renderLobby() {
    const st = S.settings;
    const custom = loadCustom().length;
    let qr = '';
    if (S.code && typeof qrcode !== 'undefined') {
      try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); qr = `<div class="qr"><img alt="QR code to join" src="${q.createDataURL(6, 2)}"></div>`; } catch (e) { qr = ''; }
    }
    const local = location.protocol === 'file:';
    const col = t => {
      const ps = list().filter(p => p.team === t);
      return `<div class="tcol ${t}"><h3>${TEAMS[t].icon} ${TEAMS[t].name}</h3><div class="pchips">${ps.map(p => playerChip(p, true)).join('') || '<span class="muted">Nobody yet…</span>'}</div></div>`;
    };
    $('#hstage').innerHTML = `
      <div class="lobby">
        <div class="join-card">
          <div class="lbl2">📱 Scan or go to</div>
          ${qr}
          <div class="url">${esc(S.code ? joinUrl() : '…')}</div>
          ${local ? '<p class="muted" style="color:#a33">You opened this as a local file, so phones can\'t open that link. Put it on GitHub Pages, or have phones open the site and type the code.</p>' : ''}
          <div class="lbl2" style="margin-top:10px">Room code</div>
          <div class="code">${esc(S.code || '····')}</div>
        </div>
        <div>
          <div class="teams-cols">${col('elf')}${col('deer')}</div>
          <p class="muted">Tap a name to move them to the other team. Mix kids and grown-ups for fair teams!</p>
          <div class="settings">
            <label>Game length
              <select id="sLen">
                <option value="quick"${st.len === 'quick' ? ' selected' : ''}>Quick (~10 min, 12 Qs)</option>
                <option value="medium"${st.len === 'medium' ? ' selected' : ''}>Medium (~20 min, 25 Qs)</option>
                <option value="long"${st.len === 'long' ? ' selected' : ''}>Long (~40 min, 50 Qs)</option>
              </select>
            </label>
          </div>
          <div class="checks">
            <label><input type="checkbox" id="sTrivia"${st.trivia ? ' checked' : ''}> 🎅 Trivia</label>
            <label><input type="checkbox" id="sEmoji"${st.emoji ? ' checked' : ''}> 🤔 Emoji Guess</label>
            <label><input type="checkbox" id="sFamily"${st.family ? ' checked' : ''}> 👪 Family Round</label>
            <label><input type="checkbox" id="sAuto"${st.auto ? ' checked' : ''}> ⏩ Auto-advance</label>
          </div>
          <div class="row">
            <button class="btn ghost" id="shuffleBtn">🔀 Shuffle teams</button>
            <button class="btn ghost" id="editBtn">✏️ Family questions (${custom})</button>
          </div>
          <button class="btn big red" id="startBtn"${S.players.size ? '' : ' disabled'}>▶ Start the show!</button>
        </div>
      </div>`;
    $('#sLen').onchange = e => { st.len = e.target.value; };
    $('#sTrivia').onchange = e => { st.trivia = e.target.checked; };
    $('#sEmoji').onchange = e => { st.emoji = e.target.checked; };
    $('#sFamily').onchange = e => { st.family = e.target.checked; };
    $('#sAuto').onchange = e => { st.auto = e.target.checked; };
    $('#shuffleBtn').onclick = shuffleTeams;
    $('#editBtn').onclick = openEditor;
    $('#startBtn').onclick = startGame;
    $('#hstage').querySelectorAll('[data-move]').forEach(b => b.onclick = e => {
      const kick = e.target.closest('[data-kick]');
      const p = S.players.get(kick ? kick.dataset.kick : b.dataset.move);
      if (!p) return;
      if (kick) { kickPlayer(p); return; }
      p.team = p.team === 'elf' ? 'deer' : 'elf';
      render(); sendView(p);
    });
  }

  function kickPlayer(p) {
    if (!confirm('Remove ' + p.name + ' from the game?')) return;
    if (p.conn) { try { p.conn.send({ t: 'kicked' }); } catch (e) { /* ok */ } setTimeout(() => { try { p.conn && p.conn.close(); } catch (e) { /* ok */ } }, 300); }
    S.players.delete(p.id);
    render();
  }

  function shuffleTeams() {
    const ps = shuffle(list());
    ps.forEach((p, i) => { p.team = i % 2 ? 'deer' : 'elf'; });
    render(); broadcast();
    Sound.sfx.whoosh();
  }

  function renderIntro() {
    const r = S.rounds[S.ri], R = ROUNDS[r.kind];
    $('#hstage').innerHTML = `<div class="intro">
      <div class="rnum">ROUND ${S.ri + 1} OF ${S.rounds.length}</div>
      <div class="ricon">${R.icon}</div>
      <h2>${esc(R.title)}</h2>
      <p>${esc(R.desc)}</p>
      <p>${r.qs.length} questions · Get your phones ready!</p>
      ${nextRow('Start round ▶')}
    </div>`;
    bindNext();
  }

  function ansHtml(c, reveal) {
    const counts = c.options.map((_, i) => [...S.answers.values()].filter(a => a.c === i).length);
    const total = Math.max(1, S.answers.size);
    return `<div class="answers">${c.options.map((o, i) => {
      const cls = reveal ? (c.correct.has(i) ? ' right' : ' dim') : '';
      return `<div class="ans c${i}${cls}"><span class="sym">${SYMS[i]}</span><span>${esc(o)}</span>${reveal ? `<span class="cnt">${counts[i]}</span><span class="bar" style="width:${(counts[i] / total) * 100}%"></span>` : ''}</div>`;
    }).join('')}</div>`;
  }

  function qHead() {
    const r = S.rounds[S.ri];
    return `<div class="qmeta"><span>${ROUNDS[r.kind].icon} ${esc(ROUNDS[r.kind].title)}</span><span>Question ${S.qi + 1} / ${r.qs.length}</span></div>`;
  }

  function renderQuestion() {
    const c = S.cur;
    $('#hstage').innerHTML = `<div class="qwrap">
      ${qHead()}
      ${c.emoji ? `<div class="qemoji">${esc(c.emoji)}</div>` : ''}
      <h2 class="qtext" style="font-family:Nunito">${esc(c.text)}</h2>
      <div style="display:flex;align-items:center;gap:16px"><div class="timer" style="flex:1"><div id="tbar"></div></div><div id="tnum" class="tnum">${c.time}</div></div>
      ${ansHtml(c, false)}
      <div id="answered" class="answered-row"></div>
      <div class="next-row"><button class="btn ghost small" id="nextBtn">⏭ Time's up!</button></div>
    </div>`;
    $('#nextBtn').onclick = () => next();
    renderAnswered();
  }

  function renderAnswered() {
    const el = $('#answered');
    if (!el) return;
    const done = online().filter(p => S.answers.has(p.id));
    const waiting = online().length - done.length;
    el.innerHTML = done.map(p => `<span title="${esc(p.name)}">${esc(p.avatar)}</span>`).join('') +
      `<span class="muted" style="font-size:.6em;align-self:center;margin-left:10px">${done.length} answered${waiting ? ' · waiting for ' + waiting : ' · everyone\'s in!'}</span>`;
  }

  function renderReveal() {
    const c = S.cur;
    const right = list().filter(p => p.correct).sort((a, b) => b.gain - a.gain);
    const fastest = right[0];
    let verdict = c.verdict ? esc(c.verdict) : (right.length ? `${right.length} of ${S.players.size} got it right!` : 'Nobody got that one! 🙈');
    if (fastest && c.kind !== 'likely') verdict += `<br><span style="font-size:.75em;color:#fff">⚡ Fastest: ${esc(fastest.avatar)} ${esc(fastest.name)} (+${fastest.gain})</span>`;
    $('#hstage').innerHTML = `<div class="qwrap">
      ${qHead()}
      ${c.emoji ? `<div class="qemoji" style="font-size:clamp(3rem,8vw,6rem)">${esc(c.emoji)}</div>` : ''}
      <h2 class="qtext" style="font-family:Nunito;font-size:clamp(1.4rem,3.2vw,2.8rem)">${esc(c.text)}</h2>
      ${ansHtml(c, true)}
      <div class="verdict">${verdict}</div>
      <div class="answered-row">${right.map(p => `<span title="${esc(p.name)}">${esc(p.avatar)}</span>`).join('')}</div>
      ${nextRow('Next ▶')}
    </div>`;
    bindNext();
  }

  function teamBars() {
    const e = teamScore('elf'), d = teamScore('deer'), max = Math.max(1, e, d);
    return `<div class="tbars">
      <div class="tbar elf"><span>🧝 Elves</span><div class="track"><div class="fill" data-w="${(e / max) * 100}"></div></div><span>${e}</span></div>
      <div class="tbar deer"><span>🦌 Reindeer</span><div class="track"><div class="fill" data-w="${(d / max) * 100}"></div></div><span>${d}</span></div>
    </div>`;
  }
  function growBars() { requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.fill[data-w]').forEach(f => { f.style.width = f.dataset.w + '%'; }))); }

  function renderScores() {
    const top = ranked().slice(0, 8);
    $('#hstage').innerHTML = `<div class="scoreboard">
      <h2>Scores after Round ${S.ri + 1}</h2>
      ${teamBars()}
      <p class="muted">Team score = the average of everyone on the team.</p>
      <ol class="toplist">${top.map((p, i) => `<li style="animation-delay:${i * 0.08}s"><span>${i + 1}.</span><span>${esc(p.avatar)}</span><span>${esc(p.name)}</span><span class="dot" style="background:var(--${p.team})"></span><span class="pts">${p.score}</span></li>`).join('')}</ol>
      ${nextRow('Next round ▶')}
    </div>`;
    growBars(); bindNext();
  }

  function renderFinal() {
    const e = teamScore('elf'), d = teamScore('deer');
    const win = e === d ? null : (e > d ? 'elf' : 'deer');
    const top = ranked().slice(0, 3);
    const pod = (p, place) => p ? `<div class="pod p${place}"><div class="face">${esc(p.avatar)}</div><div class="nm">${esc(p.name)}</div><div class="muted">${p.score}</div><div class="blk">${place}</div></div>` : '';
    $('#hstage').innerHTML = `<div class="final scoreboard">
      <div class="winner">${win ? TEAMS[win].icon : '🤝'}</div>
      <h2>${win ? esc(TEAMS[win].name) + ' wins!' : 'It\'s a tie! Everyone wins! '}</h2>
      ${teamBars()}
      <div class="podium">${pod(top[1], 2)}${pod(top[0], 1)}${pod(top[2], 3)}</div>
      <p class="verdict">🌟 Brainiest elf: ${top[0] ? esc(top[0].avatar + ' ' + top[0].name) : '-'} 🌟</p>
      <div class="row" style="max-width:600px;margin:0 auto">
        <button class="btn big green" id="againBtn">🔁 Play again</button>
      </div>
    </div>`;
    growBars();
    $('#againBtn').onclick = backToLobby;
  }

  function nextRow(label) {
    return `<div class="next-row"><span id="autoTxt"></span><button class="btn gold" id="nextBtn">${label}</button></div>`;
  }
  let autoTxtTimer = 0;
  function bindNext() {
    const b = $('#nextBtn');
    if (b) b.onclick = () => { Sound.init(); next(); };
    clearInterval(autoTxtTimer);
    autoTxtTimer = setInterval(() => {
      const t = $('#autoTxt');
      if (!t) { clearInterval(autoTxtTimer); return; }
      t.textContent = S.autoAt ? 'Next in ' + Math.max(0, Math.ceil((S.autoAt - Date.now()) / 1000)) + '…' : '';
    }, 250);
  }

  // Lobby re-render is cheap; mid-game just refresh the bar and the "answered" row.
  function refreshLight() {
    if (S.phase === 'lobby') render();
    else { renderBar(); renderAnswered(); }
  }

  function render() {
    renderBar();
    ({ lobby: renderLobby, intro: renderIntro, q: renderQuestion, reveal: renderReveal, scores: renderScores, final: renderFinal })[S.phase]();
  }

  function bindKeys() {
    addEventListener('keydown', e => {
      if (e.target.closest('input, select, textarea') || !$('#editor').hidden) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        if (S.phase === 'lobby') return;
        if (S.phase === 'final') return;
        e.preventDefault(); next();
      }
    });
  }

  // ---------- editor ----------
  function openEditor() {
    $('#editor').hidden = false;
    renderEditor();
    $('#eQ').focus();
  }
  function renderEditor() {
    const items = loadCustom();
    $('#eList').innerHTML = items.map((x, i) => `<li><div class="q">${esc(x.q)}<small>✅ ${esc(x.a)}${(x.w || []).length ? ' · ❌ ' + x.w.map(esc).join(', ') : ' · ❌ other players\' names'}</small></div><button data-del="${i}" title="Delete">🗑️</button></li>`).join('')
      || '<li class="muted">No questions yet. Add some funny ones about your family!</li>';
    $('#eList').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const l = loadCustom(); l.splice(Number(b.dataset.del), 1); saveCustom(l); renderEditor();
    });
  }
  function bindEditor() {
    $('#eAdd').onclick = () => {
      const q = $('#eQ').value.trim(), a = $('#eA').value.trim();
      if (!q || !a) { toast('Write a question and its right answer.'); return; }
      const w = ['#eW1', '#eW2', '#eW3'].map(s => $(s).value.trim()).filter(Boolean);
      const l = loadCustom(); l.push({ q, a, w }); saveCustom(l);
      ['#eQ', '#eA', '#eW1', '#eW2', '#eW3'].forEach(s => { $(s).value = ''; });
      $('#eQ').focus();
      renderEditor();
    };
    $('#editor').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') $('#eAdd').click(); });
    $('#eClose').onclick = () => { $('#editor').hidden = true; if (S.phase === 'lobby') render(); };
  }

  global.Host = { start, bindEditor };
})(window);
