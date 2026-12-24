// Visual effects and small shared helpers: snow, confetti, toast, escaping.
(function (global) {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const $ = s => document.querySelector(s);

  let toastTimer = 0;
  function toast(msg, ms = 2600) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ---------- snow ----------
  const snow = { flakes: [], cvs: null, ctx: null, count: 110 };
  function sizeCanvas(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function startSnow(count) {
    snow.cvs = $('#snow'); snow.ctx = snow.cvs.getContext('2d');
    snow.count = count || snow.count;
    sizeCanvas(snow.cvs);
    snow.flakes = Array.from({ length: snow.count }, () => newFlake(true));
  }
  function newFlake(anywhere) {
    return {
      x: Math.random() * innerWidth, y: anywhere ? Math.random() * innerHeight : -10,
      r: 1 + Math.random() * 3.2, s: 0.3 + Math.random() * 1.1, w: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.6,
    };
  }

  // ---------- confetti ----------
  const conf = { bits: [], cvs: null, ctx: null };
  const COLORS = ['#e63946', '#2a9d5f', '#f4b400', '#3a86ff', '#ffffff', '#ff7ab6'];
  function confetti(n = 160) {
    if (!conf.cvs) { conf.cvs = $('#confetti'); conf.ctx = conf.cvs.getContext('2d'); sizeCanvas(conf.cvs); }
    for (let i = 0; i < n; i++) {
      const fromLeft = i % 2 === 0;
      conf.bits.push({
        x: fromLeft ? -10 : innerWidth + 10, y: innerHeight * (0.5 + Math.random() * 0.4),
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 9), vy: -(8 + Math.random() * 10),
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
        c: COLORS[i % COLORS.length], life: 0,
      });
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last) / 16.67; last = now;
    if (snow.ctx) {
      const g = snow.ctx;
      g.clearRect(0, 0, innerWidth, innerHeight);
      g.fillStyle = '#fff';
      for (const f of snow.flakes) {
        f.w += 0.02 * dt; f.y += f.s * dt; f.x += Math.sin(f.w) * 0.4 * dt;
        if (f.y > innerHeight + 10) Object.assign(f, newFlake(false));
        g.globalAlpha = f.a; g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (conf.ctx && (conf.bits.length || conf.dirty)) {
      const g = conf.ctx;
      g.clearRect(0, 0, innerWidth, innerHeight);
      conf.dirty = conf.bits.length > 0;
      conf.bits = conf.bits.filter(b => b.y < innerHeight + 40 && b.life < 600);
      for (const b of conf.bits) {
        b.life += dt; b.vy += 0.28 * dt; b.vx *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 2))); g.restore();
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener('resize', () => { if (snow.cvs) sizeCanvas(snow.cvs); if (conf.cvs) sizeCanvas(conf.cvs); });

  global.FX = { esc, shuffle, $, toast, startSnow, confetti };
})(window);
