// The phone: join a room, then show whatever view the host sends.
(function (global) {
  'use strict';
  const { esc, $, toast, confetti } = FX;

  const SYMS = ['🎁', '🎄', '🔔', '❄️'];
  const TEAMS = { elf: { name: 'Team Elf', icon: '🧝' }, deer: { name: 'Team Reindeer', icon: '🦌' } };
  const AVATARS = ['🎅', '🤶', '🧝', '⛄', '🦌', '🐧', '🍪', '🎄', '🌟', '🎁', '🐻', '🦊', '🐶', '🐱', '🦉', '👼', '🍩', '🐸'];
  const STORE = 'jinglebrains-me-v1';

  const me = loadMe();
  let net = null, code = '', lastKey = '', view = null, retries = 0, retryTimer = 0, kicked = false, timerRaf = 0, endQid = -1, endAt = 0;

  function loadMe() {
    let m = {};
    try { m = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { m = {}; }
    if (!m.id) m.id = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    return { id: m.id, name: m.name || '', avatar: m.avatar || AVATARS[Math.floor(Math.random() * AVATARS.length)], team: m.team || '' };
  }
  function saveMe() { try { localStorage.setItem(STORE, JSON.stringify(me)); } catch (e) { /* private mode */ } }

  // ---------- join form ----------
  function setupForm(prefillCode) {
    $('#jCode').value = prefillCode || '';
    $('#jName').value = me.name;
    const box = $('#avatars');
    box.innerHTML = AVATARS.map(a => `<button type="button" data-av="${a}" class="${a === me.avatar ? 'sel' : ''}">${a}</button>`).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = () => {
      me.avatar = b.dataset.av;
      box.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    });
    document.querySelectorAll('.team-pick .tbtn').forEach(b => {
      b.classList.toggle('sel', b.dataset.team === me.team);
      b.onclick = () => {
        me.team = me.team === b.dataset.team ? '' : b.dataset.team;
        document.querySelectorAll('.team-pick .tbtn').forEach(x => x.classList.toggle('sel', x.dataset.team === me.team));
      };
    });
    $('#joinBtn').onclick = submit;
    $('#jName').onkeydown = e => { if (e.key === 'Enter') submit(); };
    if (prefillCode) setTimeout(() => $('#jName').focus(), 50);
  }

  function submit() {
    const c = $('#jCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const n = $('#jName').value.trim();
    if (c.length < 4) { err('Type the room code from the TV.'); return; }
    if (!n) { err('What\'s your name?'); $('#jName').focus(); return; }
    me.name = n.slice(0, 14);
    saveMe();
    code = c; kicked = false; retries = 0;
    $('#joinBtn').disabled = true;
    err('Connecting to the TV… 🛷');
    connect();
  }
  function err(t) { $('#jErr').textContent = t; }

  function connect() {
    if (net) net.destroy();
    net = Net.join(code, { t: 'hello', id: me.id, name: me.name, avatar: me.avatar, team: me.team }, {
      onOpen() { retries = 0; },
      onData: onMsg,
      onClose: lost,
      onError(msg) {
        if (view) { lost(); return; } // mid-game: keep retrying
        err(msg);
        $('#joinBtn').disabled = false;
      },
    });
  }

  function lost() {
    if (kicked) return;
    if (!view) return;
    clearTimeout(retryTimer);
    if (retries >= 20) { showMsg('😢', 'Lost the game', 'The TV seems to have left. Refresh to join again.'); return; }
    retries++;
    showMsg('📡', 'Reconnecting…', 'Hang on, finding the TV again.');
    lastKey = '';
    retryTimer = setTimeout(connect, 2500);
  }

  function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'welcome') {
      if (m.name) { me.name = m.name; saveMe(); }
      err(''); $('#joinBtn').disabled = false;
      FX.$('.screen.active').classList.remove('active');
      $('#screen-play').classList.add('active');
      history.replaceState(null, '', location.pathname + '?room=' + code);
      return;
    }
    if (m.t === 'kicked') { kicked = true; view = null; showMsg('👋', 'You were removed', 'Ask the host if you want to join again.'); return; }
    if (m.t === 'v') { view = m; me.team = m.me.team; saveMe(); render(m); }
  }

  // ---------- rendering ----------
  function bar(v) {
    $('#pbar').innerHTML = `<div class="me"><span class="face">${esc(v.me.avatar)}</span><span>${esc(v.me.name)}</span><span>${TEAMS[v.me.team] ? TEAMS[v.me.team].icon : ''}</span></div><div class="pts">${v.me.score} pts</div>`;
  }

  function showMsg(icon, title, text) {
    cancelAnimationFrame(timerRaf);
    $('#pstage').innerHTML = `<div class="big-emoji">${icon}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>`;
  }

  function render(v) {
    const key = [v.ph, v.qid, v.mine, v.me.team, v.me.score, v.me.name].join('|');
    bar(v);
    if (key === lastKey) return;
    const prevPh = lastKey.split('|')[0];
    lastKey = key;
    cancelAnimationFrame(timerRaf);
    const st = $('#pstage');

    if (v.ph === 'lobby') {
      st.innerHTML = `<div class="big-emoji">${esc(v.me.avatar)}</div><h2>You're in!</h2>
        <p>Look at the TV. The show starts soon.</p>
        <div class="lbl">Your team</div>
        <div class="team-pick">
          <button class="tbtn elf${v.me.team === 'elf' ? ' sel' : ''}" data-team="elf">🧝<br>Team Elf</button>
          <button class="tbtn deer${v.me.team === 'deer' ? ' sel' : ''}" data-team="deer">🦌<br>Team Reindeer</button>
        </div>`;
      st.querySelectorAll('.tbtn').forEach(b => b.onclick = () => net.send({ t: 'team', team: b.dataset.team }));
      return;
    }
    if (v.ph === 'intro') {
      st.innerHTML = `<p style="font-weight:900;color:var(--gold);letter-spacing:2px">ROUND ${v.round.n} OF ${v.round.of}</p>
        <div class="big-emoji">${v.round.icon}</div><h2>${esc(v.round.title)}</h2><p>${esc(v.round.desc)}</p>`;
      return;
    }
    if (v.ph === 'q') {
      const locked = v.mine !== null && v.mine !== undefined;
      st.innerHTML = `
        ${v.emoji ? `<div class="pemoji">${esc(v.emoji)}</div>` : ''}
        <div class="pq">${esc(v.text)}</div>
        <div class="ptimer"><div id="ptbar"></div></div>
        <div class="pans${locked ? ' locked' : ''}">${v.options.map((o, i) =>
          `<button class="c${i}${v.mine === i ? ' mine' : ''}" data-i="${i}"><span class="sym">${SYMS[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>
        <p>${locked ? 'Locked in! 🔒 Watch the TV…' : 'Tap your answer!'}</p>`;
      if (!locked) st.querySelectorAll('.pans button').forEach(b => b.onclick = () => {
        const i = Number(b.dataset.i);
        net.send({ t: 'ans', qid: v.qid, c: i });
        if (navigator.vibrate) navigator.vibrate(30);
        render(Object.assign({}, v, { mine: i }));
      });
      if (endQid !== v.qid) { endQid = v.qid; endAt = Date.now() + v.left; }
      const step = () => {
        const b = $('#ptbar');
        if (!b) return;
        b.style.width = Math.max(0, (endAt - Date.now()) / v.time * 100) + '%';
        timerRaf = requestAnimationFrame(step);
      };
      step();
      return;
    }
    if (v.ph === 'reveal') {
      const answered = v.mine !== null && v.mine !== undefined;
      const rightTxt = v.correct.map(i => v.options[i]).join(' / ');
      let icon, title, sub;
      if (v.kind === 'likely') {
        icon = v.ok ? '🎉' : (answered ? '🤷' : '⏰');
        title = v.ok ? 'You matched the family!' : (answered ? 'The family disagreed!' : 'You didn\'t vote!');
        sub = v.verdict;
      } else {
        icon = v.ok ? '✅' : (answered ? '❌' : '⏰');
        title = v.ok ? 'Correct!' : (answered ? 'Not quite!' : 'Too slow!');
        sub = v.ok ? '' : 'It was: ' + rightTxt;
      }
      st.innerHTML = `<div class="result">${icon}</div><div class="result-txt">${esc(title)}</div>
        ${v.gain ? `<div class="gain">+${v.gain}</div>` : ''}
        ${sub ? `<p>${esc(sub)}</p>` : ''}
        <div class="rank">You're #${v.me.rank} of ${v.me.of}</div>`;
      if (prevPh === 'q' && navigator.vibrate) navigator.vibrate(v.ok ? [40, 60, 40] : 150);
      if (v.ok && prevPh === 'q') confetti(40);
      return;
    }
    if (v.ph === 'scores') {
      st.innerHTML = `<div class="big-emoji">📊</div><h2>Scoreboard</h2>
        <p>🧝 Elves: <b>${v.teams.elf}</b> · 🦌 Reindeer: <b>${v.teams.deer}</b></p>
        <div class="rank">You're #${v.me.rank} of ${v.me.of} with ${v.me.score} pts</div>`;
      return;
    }
    if (v.ph === 'final') {
      const won = v.winner === v.me.team, tie = v.winner === 'tie';
      st.innerHTML = `<div class="big-emoji">${tie ? '🤝' : (won ? '🏆' : '🎄')}</div>
        <h2>${tie ? 'It\'s a tie!' : (won ? 'Your team won!' : TEAMS[v.winner].name + ' won!')}</h2>
        <p>🧝 ${v.teams.elf} · 🦌 ${v.teams.deer}</p>
        <div class="rank">You finished #${v.me.rank} of ${v.me.of} with ${v.me.score} pts</div>
        <p>Merry Christmas! 🎅</p>`;
      if (won || tie) { confetti(160); setTimeout(() => confetti(120), 1200); }
      return;
    }
  }

  global.Player = { setupForm };
})(window);
