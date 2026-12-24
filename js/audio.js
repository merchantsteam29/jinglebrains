// All sound is synthesized with WebAudio: a looping "Jingle Bells" (public domain) and game-show effects.
(function (global) {
  'use strict';

  let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  let musicOn = true, musicTimer = 0, nextNoteTime = 0, noteIndex = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  const N = { C3: 130.81, D3: 146.83, F3: 174.61, G3: 196.0, C4: 261.63, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };

  function tone(freq, t, dur, type, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function bell(freq, t, dur, vol, dest) {
    tone(freq, t, dur, 'triangle', vol, dest);
    tone(freq * 2, t, dur * 0.6, 'sine', vol * 0.4, dest);
    tone(freq * 3.01, t, dur * 0.3, 'sine', vol * 0.15, dest);
  }
  function jingle(t, vol, dest) { // sleigh-bell shake: filtered noise burst
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    s.connect(f); f.connect(g); g.connect(dest || sfxGain);
    s.start(t, Math.random() * 0.3, 0.15);
  }

  // Jingle Bells chorus: [note, beats]. Bass roots per 4-beat bar.
  const MELODY = [
    ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
    ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
    ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
    ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
    ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
    ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4],
  ];
  const BASS = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'D3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3'];
  const BEAT = 60 / 168;
  let beatPos = 0; // beats since loop start

  function scheduleMusic() {
    while (nextNoteTime < ctx.currentTime + 0.25) {
      const [n, len] = MELODY[noteIndex];
      bell(N[n], nextNoteTime, Math.max(0.25, len * BEAT * 0.95), 0.5, musicGain);
      // bass + bells on each whole beat crossed by this note
      for (let b = Math.ceil(beatPos - 1e-6); b < beatPos + len - 1e-6; b++) {
        const t = nextNoteTime + (b - beatPos) * BEAT;
        const bar = Math.floor(b / 4) % BASS.length;
        if (b % 2 === 0) tone(N[BASS[bar]], t, BEAT * 1.6, 'sine', 0.55, musicGain);
        jingle(t, b % 2 === 0 ? 0.25 : 0.14, musicGain);
      }
      nextNoteTime += len * BEAT;
      beatPos += len;
      noteIndex++;
      if (noteIndex >= MELODY.length) { noteIndex = 0; beatPos = 0; nextNoteTime += BEAT * 2; }
    }
  }

  function startMusic() {
    if (!ctx || musicTimer) return;
    musicOn = true;
    noteIndex = 0; beatPos = 0; nextNoteTime = ctx.currentTime + 0.1;
    musicGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.2);
    musicTimer = setInterval(scheduleMusic, 80);
  }
  function stopMusic() {
    musicOn = false;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
  }
  function duck(on) { if (ctx) musicGain.gain.setTargetAtTime(on ? 0.06 : 0.16, ctx.currentTime, 0.3); }

  const sfx = {
    join() { if (!ctx) return; const t = ctx.currentTime; bell(N.C5, t, 0.3, 0.4); bell(N.G5, t + 0.09, 0.4, 0.4); jingle(t, 0.3); },
    tick() { if (!ctx) return; tone(1400, ctx.currentTime, 0.05, 'square', 0.08); },
    whoosh() {
      if (!ctx) return;
      const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(4000, t + 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + 0.5);
    },
    reveal() { if (!ctx) return; const t = ctx.currentTime; [N.C5, N.E5, N.G5, N.C5 * 2].forEach((f, i) => bell(f, t + i * 0.08, 0.6, 0.35)); jingle(t, 0.4); },
    buzz() { if (!ctx) return; tone(110, ctx.currentTime, 0.35, 'sawtooth', 0.12); },
    fanfare() {
      if (!ctx) return;
      const t = ctx.currentTime, seq = [N.G5 / 2, N.C5, N.E5, N.G5, N.E5, N.G5, N.C5 * 2];
      const lens = [0.15, 0.15, 0.15, 0.3, 0.15, 0.15, 0.9];
      let at = t;
      seq.forEach((f, i) => { bell(f, at, lens[i] + 0.3, 0.45); tone(f, at, lens[i], 'square', 0.05); at += lens[i]; });
      for (let i = 0; i < 12; i++) jingle(t + i * 0.12, 0.35);
    },
  };

  global.Sound = {
    init, sfx, duck,
    music(on) { musicOn = on; if (on) startMusic(); else stopMusic(); },
    get musicOn() { return musicOn; },
  };
})(window);
