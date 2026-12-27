/* HTR Visualizer engine - ONE copy, used by HTR Studio > Make Video and by the radio player.
   Pure canvas drawing: hand it the song info, the lyric lines, a look (cfg) and the live audio levels, and it paints a frame.
   Add a particle / spectrum / backdrop here and it shows up in both places. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const easeOut = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

  const DEF = {
    vzAccent: '#ff2d8a', vzAccent2: '#7a1bff', vzBg: '#07070b', vzPanel: 'neon', vzArt: 'square',
    vzSpec: 'bars', vzBarPal: ['#ff2d8a', '#ff8a3d', '#ffd23f', '#7a1bff'], vzBars: 56, vzBounce: 60, vzCaps: true,
    vzBack: 'glow', vzBackAmt: 70, vzPart: 'dots', vzPartPal: ['#ffffff', '#ff2d8a', '#ffd23f'], vzDots: 60, vzPartSize: 100, vzPartSpeed: 100, vzPartFront: false,
    vzGlow: 18, vzRadius: 22, vzFloor: 60, vzSlot: 'brand', vzProg: true, vzSung: 100, vzEnergy: 100, vzPart2: 'none', vzTitleFont: '', font: 'Bebas Neue', text: '#ffffff', upper: true
  };
  const LOOK_KEYS = Object.keys(DEF).concat('bold');
  const PARTICLES = [['dots', 'Dots'], ['snow', 'Snowflakes'], ['notes', 'Music notes'], ['stars', 'Lone stars'], ['embers', 'Embers'], ['fireflies', 'Fireflies'],
    ['bubbles', 'Bubbles'], ['hearts', 'Hearts'], ['confetti', 'Confetti'], ['rain', 'Rain'], ['leaves', 'Leaves'], ['sparkles', 'Sparkles'],
    ['butterflies', 'Butterflies'], ['petals', 'Rose petals'], ['balloons', 'Balloons'], ['horseshoes', 'Horseshoes'], ['guitars', 'Guitars'], ['feathers', 'Feathers']];
  const SPECTRA = [['bars', 'Bars'], ['mirror', 'Mirrored'], ['led', 'LED meter'], ['curve', 'Analyzer'], ['scope', 'Scope'], ['ribbon', 'Ribbons'], ['matrix', 'Dot matrix'], ['vu', 'VU needles']];
  const BACKS = [['plain', 'Plain'], ['glow', 'Color glow'], ['aurora', 'Aurora'], ['stage', 'Stage lights'], ['bokeh', 'City bokeh'], ['smoke', 'Smoke'],
    ['night', 'Texas night'], ['sunset', 'Sunset'], ['grid', 'Neon grid'], ['rays', 'Sunburst'], ['pulse', 'Beat rings']];
  const look = (o) => Object.assign({ vzPanel: 'neon', vzArt: 'square', vzBars: 56, vzBounce: 60, vzCaps: true, vzBackAmt: 70, vzPartSize: 100, vzPartSpeed: 100, vzPartFront: false, vzGlow: 14, vzRadius: 22, vzFloor: 50, vzDots: 60 }, o);
  const PRESETS = {
    'Neon': look({ vzAccent: '#ff2d8a', vzAccent2: '#7a1bff', vzBg: '#07070b', vzSpec: 'bars', vzBarPal: ['#ff2d8a', '#ff8a3d', '#ffd23f', '#7a1bff'], vzBack: 'glow', vzPart: 'dots', vzPartPal: ['#ffffff', '#ff2d8a', '#ffd23f'], vzGlow: 18, vzFloor: 60 }),
    'Glass': look({ vzAccent: '#4fd8ff', vzAccent2: '#2b5cff', vzBg: '#060a12', vzPanel: 'glass', vzSpec: 'mirror', vzBarPal: ['#4fd8ff', '#2b5cff', '#9a6bff'], vzBack: 'bokeh', vzPart: 'bubbles', vzPartPal: ['#bfeeff', '#4fd8ff'], vzDots: 25, vzGlow: 8, vzFloor: 30 }),
    'Vinyl': look({ vzAccent: '#ffb347', vzAccent2: '#ff5e3a', vzBg: '#0c0906', vzArt: 'vinyl', vzSpec: 'vu', vzBarPal: ['#ffb347', '#ff5e3a'], vzBack: 'smoke', vzPart: 'notes', vzPartPal: ['#ffb347', '#ffe3b0'], vzDots: 22, vzGlow: 10, vzFloor: 40 }),
    'Red Dirt': look({ vzAccent: '#e0863a', vzAccent2: '#8a3b12', vzBg: '#120b07', vzPanel: 'glass', vzSpec: 'bars', vzBarPal: ['#ffcf6b', '#e0863a', '#b3401d'], vzBack: 'sunset', vzPart: 'embers', vzPartPal: ['#ffcf6b', '#ff7a2f'], vzDots: 45, vzBars: 48, vzGlow: 6, vzRadius: 8, vzFloor: 35 }),
    'Texas Night': look({ vzAccent: '#7fb2ff', vzAccent2: '#26407f', vzBg: '#050914', vzPanel: 'glass', vzSpec: 'curve', vzBarPal: ['#7fb2ff', '#ffffff', '#ff5a5a'], vzBack: 'night', vzPart: 'fireflies', vzPartPal: ['#ffe58a', '#d6ff8a'], vzDots: 30, vzGlow: 8, vzFloor: 0 }),
    'Big Stage': look({ vzAccent: '#ff4d4d', vzAccent2: '#3d6bff', vzBg: '#050508', vzSpec: 'led', vzBarPal: ['#2dff7a', '#ffe13d', '#ff3d3d'], vzBack: 'stage', vzPart: 'sparkles', vzPartPal: ['#ffffff', '#ffd23f'], vzDots: 30, vzBars: 40, vzRadius: 10 }),
    'Christmas': look({ vzAccent: '#ff4b4b', vzAccent2: '#1f9d55', vzBg: '#06100b', vzPanel: 'glass', vzSpec: 'bars', vzBarPal: ['#ff3b3b', '#ffd86b', '#2fc46b', '#ffffff'], vzBack: 'bokeh', vzPart: 'snow', vzPartPal: ['#ffffff', '#cfe8ff'], vzDots: 90, vzPartFront: true, vzGlow: 8 }),
    'Honky Tonk': look({ vzAccent: '#ffc93d', vzAccent2: '#d1213a', vzBg: '#100609', vzSpec: 'matrix', vzBarPal: ['#ffc93d', '#ff5a3d', '#d1213a'], vzBack: 'rays', vzPart: 'stars', vzPartPal: ['#ffc93d', '#ffffff', '#ff5a3d'], vzDots: 25, vzBars: 44, vzRadius: 6 }),
    'Dream': look({ vzAccent: '#c9a2ff', vzAccent2: '#3fb8a8', vzBg: '#090716', vzPanel: 'glass', vzSpec: 'ribbon', vzBarPal: ['#c9a2ff', '#ff9ad5', '#6be8d8'], vzBack: 'aurora', vzPart: 'sparkles', vzPartPal: ['#ffffff', '#e5ccff'], vzDots: 45, vzGlow: 12, vzRadius: 28, vzFloor: 0 }),
    'Arcade': look({ vzAccent: '#39ff88', vzAccent2: '#00c2ff', vzBg: '#03060a', vzSpec: 'scope', vzBarPal: ['#39ff88', '#00c2ff', '#ff3df2'], vzBack: 'grid', vzPart: 'dots', vzPartPal: ['#39ff88', '#00c2ff', '#ff3df2'], vzDots: 40, vzGlow: 22, vzRadius: 4, vzFloor: 0 }),
    'Minimal': look({ vzAccent: '#ffffff', vzAccent2: '#888888', vzBg: '#000000', vzPanel: 'none', vzSpec: 'curve', vzBarPal: ['#ffffff', '#9a9a9a'], vzBack: 'plain', vzPart: 'dots', vzPartPal: ['#ffffff'], vzDots: 0, vzGlow: 0, vzRadius: 10, vzFloor: 0 })
  };

  // ---------- colors ----------
  const hexN = (h) => parseInt(String(h || '#ffffff').slice(1), 16) || 0;
  function rgba(h, a) { const n = hexN(h); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function mixHex(h1, h2, p) {
    const a = hexN(h1), b = hexN(h2), ch = (s) => Math.round((a >> s & 255) * (1 - p) + (b >> s & 255) * p);
    return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
  }
  const palOf = (p, d) => (Array.isArray(p) && p.length ? p : d);
  function palAt(pal, p) {
    if (pal.length === 1) return pal[0];
    const x = clamp(p, 0, 1) * (pal.length - 1), i = Math.min(pal.length - 2, Math.floor(x)); return mixHex(pal[i], pal[i + 1], x - i);
  }
  function palGrad(ctx, pal, x0, y0, x1, y1, a) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    if (pal.length === 1) { g.addColorStop(0, rgba(pal[0], a)); g.addColorStop(1, rgba(pal[0], a)); }
    else pal.forEach((c, i) => g.addColorStop(i / (pal.length - 1), rgba(c, a)));
    return g;
  }

  // ---------- lyrics ----------
  // Suno sheets are full of [Verse 2: airy, close-mic] notes. Nobody watching needs to see them.
  function cleanLine(s) {
    s = String(s || '');
    let prev; do { prev = s; s = s.replace(/\[[^\[\]]*\]/g, ' '); } while (s !== prev);
    return s.replace(/\[[^\]]*$/, ' ').replace(/^[^\[]*\]/, ' ').replace(/\s+/g, ' ').trim();
  }
  // "M:SS.s<TAB>text" -> [{start,end,text}] (same rules as Make Video)
  function parseLyrics(txt) {
    const ev = [];
    String(txt || '').split(/\r?\n/).forEach((ln) => {
      const m = ln.match(/^\s*(\d+):(\d{2}(?:\.\d+)?)\s+(.+)$/); if (!m) return;
      ev.push({ t: +m[1] * 60 + parseFloat(m[2]), raw: m[3].trim(), text: cleanLine(m[3]) });
    });
    ev.sort((a, b) => a.t - b.t);
    const out = [];
    for (let i = 0; i < ev.length; i++) {
      if (!ev[i].text) continue;
      let j = i; while (j + 1 < ev.length && ev[j + 1].text && ev[j + 1].t === ev[i].t) j++;
      const nx = ev.slice(j + 1).find((x) => x.t > ev[i].t), end = nx ? nx.t : ev[i].t + 6, st = (end - ev[i].t) / (j - i + 1);
      for (let k = i; k <= j; k++) out.push({ start: ev[i].t + (k - i) * st, end: ev[i].t + (k - i + 1) * st, text: ev[k].text });
      i = j;
    }
    return out;
  }

  // ---------- shapes ----------
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function RR(ctx, x, y, w, h, r) { ctx.beginPath(); rr(ctx, x, y, w, h, r); }
  function star(ctx, R, r, n) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); }
  function tri(ctx, x, y, s, dir) { ctx.beginPath(); ctx.moveTo(x - dir * s * 0.5, y - s * 0.6); ctx.lineTo(x + dir * s * 0.5, y); ctx.lineTo(x - dir * s * 0.5, y + s * 0.6); ctx.closePath(); ctx.fill(); }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // particles are stamped from small pre-drawn sprites, so 150 of them cost almost nothing per frame
  const SPR = {};
  function sprite(kind, v, col) {
    const key = kind + v + col; if (SPR[key]) return SPR[key];
    const c = mk(96, 96), x = c.getContext('2d'); x.translate(48, 48); x.fillStyle = x.strokeStyle = col; x.lineCap = x.lineJoin = 'round';
    const soft = (r, a) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.fillStyle = col; };
    if (kind === 'snow') {
      if (v === 0) { soft(26, 1); }
      else {
        x.lineWidth = v === 1 ? 4 : 3;
        for (let i = 0; i < 6; i++) {
          x.save(); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -40);
          (v === 1 ? [16, 28] : [12, 22, 32]).forEach((d) => { const b = v === 1 ? 11 : (42 - d) * 0.42; x.moveTo(-b, -d - b * 0.7); x.lineTo(0, -d); x.lineTo(b, -d - b * 0.7); }); x.stroke(); x.restore();
        }
      }
    } else if (kind === 'notes') {
      const head = (a, b) => { x.beginPath(); x.ellipse(a, b, 10, 7.5, -0.4, 0, TAU); x.fill(); };
      x.lineWidth = 4;
      if (v === 0) { head(-6, 26); x.beginPath(); x.moveTo(3, 24); x.lineTo(3, -30); x.bezierCurveTo(6, -16, 24, -14, 18, 6); x.stroke(); }
      else if (v === 1) { head(-22, 24); head(18, 18); x.beginPath(); x.moveTo(-13, 22); x.lineTo(-13, -24); x.moveTo(27, 16); x.lineTo(27, -30); x.stroke(); x.beginPath(); x.moveTo(-15, -26); x.lineTo(29, -32); x.lineTo(29, -20); x.lineTo(-15, -14); x.fill(); }
      else if (v === 2) { head(-4, 26); x.beginPath(); x.moveTo(5, 24); x.lineTo(5, -30); x.stroke(); }
      else if (v === 3) { x.lineWidth = 4; x.beginPath(); x.moveTo(-9, -32); x.lineTo(-9, 34); x.moveTo(9, -36); x.lineTo(9, 30); x.stroke(); x.lineWidth = 8; x.beginPath(); x.moveTo(-20, -8); x.lineTo(20, -16); x.moveTo(-20, 16); x.lineTo(20, 8); x.stroke(); } // sharp
      else { x.lineWidth = 4.5; x.beginPath(); x.moveTo(4, 40); x.bezierCurveTo(-10, 46, -14, 32, -4, 31); x.moveTo(4, 40); x.bezierCurveTo(12, 30, -2, -10, 0, -28); x.bezierCurveTo(2, -44, 14, -42, 11, -28); x.bezierCurveTo(8, -12, -20, -6, -20, 12); x.bezierCurveTo(-20, 28, 18, 30, 17, 12); x.bezierCurveTo(16, -2, -8, -2, -7, 12); x.stroke(); } // treble clef
    } else if (kind === 'stars') { star(x, 38, 15, 5); if (v) x.fill(); else { x.lineWidth = 4; x.stroke(); } }
    else if (kind === 'sparkles') { soft(30, 0.35); star(x, 44, 5, 4); x.fill(); }
    else if (kind === 'hearts') { x.beginPath(); x.moveTo(0, 34); x.bezierCurveTo(-56, -4, -28, -44, 0, -16); x.bezierCurveTo(28, -44, 56, -4, 0, 34); x.fill(); }
    else if (kind === 'bubbles') { x.lineWidth = 2.5; x.globalAlpha = 0.9; x.beginPath(); x.arc(0, 0, 40, 0, TAU); x.stroke(); x.globalAlpha = 0.13; x.fill(); x.globalAlpha = 0.9; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 29, Math.PI * 1.1, Math.PI * 1.45); x.stroke(); }
    else if (kind === 'confetti') { if (v === 0) x.fillRect(-18, -30, 36, 60); else if (v === 1) { x.beginPath(); x.arc(0, 0, 24, 0, TAU); x.fill(); } else { x.lineWidth = 9; x.beginPath(); x.moveTo(-34, 10); x.bezierCurveTo(-16, -34, 8, 34, 34, -10); x.stroke(); } }
    else if (kind === 'leaves') { x.beginPath(); x.moveTo(0, -42); x.bezierCurveTo(34, -18, 26, 22, 0, 34); x.bezierCurveTo(-26, 22, -34, -18, 0, -42); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -34); x.lineTo(0, 46); x.moveTo(0, -6); x.lineTo(13, -16); x.moveTo(0, -6); x.lineTo(-13, -16); x.moveTo(0, 12); x.lineTo(13, 2); x.moveTo(0, 12); x.lineTo(-13, 2); x.stroke(); }
    else if (kind === 'butterflies') { [-1, 1].forEach((d) => { x.save(); x.scale(1, d); x.fillStyle = col; x.beginPath(); x.moveTo(-1, 2); x.bezierCurveTo(-12, 10, -40, 14, -36, 27); x.bezierCurveTo(-32, 38, -8, 30, 1, 4); x.fill(); x.beginPath(); x.moveTo(3, 2); x.bezierCurveTo(-8, 22, -10, 46, 14, 47); x.bezierCurveTo(38, 47, 34, 18, 8, 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-6, 34); x.bezierCurveTo(-4, 47, 8, 47, 16, 45.5); x.bezierCurveTo(30, 44, 32, 30, 26, 19); x.stroke(); x.lineWidth = 1.4; x.beginPath(); x.moveTo(6, 5); x.lineTo(4, 40); x.moveTo(6, 5); x.lineTo(17, 40); x.moveTo(7, 4); x.lineTo(26, 30); x.moveTo(0, 5); x.lineTo(-27, 27); x.stroke(); x.fillStyle = 'rgba(255,255,255,0.6)'; [[-24, 25, 3.5], [20, 38, 2.4], [26, 30, 2]].forEach((q) => { x.beginPath(); x.arc(q[0], q[1], q[2], 0, TAU); x.fill(); }); x.restore(); }); x.fillStyle = x.strokeStyle = mixHex(col, '#1a100a', 0.8); x.beginPath(); x.ellipse(-2, 0, 18, 3, 0, 0, TAU); x.fill(); x.lineWidth = 1.6; x.beginPath(); x.moveTo(14, 1); x.quadraticCurveTo(27, 3, 33, 11); x.moveTo(14, -1); x.quadraticCurveTo(27, -3, 33, -11); x.stroke(); }
    else if (kind === 'petals') { x.beginPath(); x.moveTo(0, 38); x.bezierCurveTo(-40, 18, -34, -34, -8, -32); x.quadraticCurveTo(0, -24, 8, -32); x.bezierCurveTo(34, -34, 40, 18, 0, 38); x.fill(); const g = x.createLinearGradient(0, -32, 0, 38); g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); x.fillStyle = g; x.fill(); }
    else if (kind === 'balloons') { x.lineWidth = 1.6; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(0, 20); x.bezierCurveTo(-7, 30, 7, 36, 0, 46); x.stroke(); x.globalAlpha = 0.92; x.beginPath(); x.ellipse(0, -14, 24, 30, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(0, 14); x.lineTo(-5, 22); x.lineTo(5, 22); x.fill(); x.fillStyle = 'rgba(255,255,255,0.5)'; x.beginPath(); x.ellipse(-9, -25, 5, 9, 0.5, 0, TAU); x.fill(); }
    else if (kind === 'horseshoes') { x.lineCap = 'butt'; x.lineWidth = 13; x.beginPath(); x.arc(0, -4, 27, Math.PI * 0.78, Math.PI * 2.22); x.stroke(); x.beginPath(); x.moveTo(-22, 14); x.lineTo(-17, 34); x.moveTo(22, 14); x.lineTo(17, 34); x.stroke(); x.fillStyle = 'rgba(0,0,0,0.6)'; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.86 + i * 0.213); x.beginPath(); x.arc(Math.cos(a) * 27, -4 + Math.sin(a) * 27, 2.6, 0, TAU); x.fill(); } }
    else if (kind === 'guitars') { x.rotate(0.5); x.beginPath(); x.ellipse(0, 24, 19, 17, 0, 0, TAU); x.ellipse(0, 3, 14, 12, 0, 0, TAU); x.fill(); x.fillRect(-3, -36, 6, 34); x.fillRect(-5.5, -46, 11, 12); x.fillStyle = 'rgba(0,0,0,0.6)'; x.beginPath(); x.arc(0, 11, 6, 0, TAU); x.fill(); x.fillRect(-7, 27, 14, 3); }
    else if (kind === 'feathers') { x.beginPath(); x.moveTo(0, -44); x.bezierCurveTo(22, -24, 18, 14, 2, 30); x.bezierCurveTo(-16, 16, -20, -20, 0, -44); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -40); x.quadraticCurveTo(3, 0, 1, 46); [-22, -8, 6, 18].forEach((y) => { x.moveTo(1, y + 6); x.lineTo(13, y - 5); x.moveTo(1, y + 6); x.lineTo(-12, y - 5); }); x.stroke(); }
    else if (kind === 'embers' || kind === 'fireflies') { soft(44, 0.9); x.fillStyle = mixHex(col, '#ffffff', 0.6); x.beginPath(); x.arc(0, 0, 7, 0, TAU); x.fill(); }
    else if (kind === 'soft') { const g = x.createRadialGradient(0, 0, 0, 0, 0, 47); g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.5, rgba(col, 0.4)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(-48, -48, 96, 96); }
    else if (kind === 'disc') { const g = x.createRadialGradient(0, 0, 0, 0, 0, 44); g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(0.82, rgba(col, 0.7)); g.addColorStop(0.92, rgba(col, 1)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 44, 0, TAU); x.fill(); }
    else { x.beginPath(); x.arc(0, 0, 40, 0, TAU); x.fill(); }
    return (SPR[key] = c);
  }
  // how each kind moves: up/down speed, size in px at 1080, side sway, spin, number of drawings, additive light
  const PT = {
    dots: { vy: -1, s: [1.5, 7], sway: 0, spin: 0, n: 1 }, snow: { vy: 1.5, s: [8, 34], sway: 0.03, spin: 0.35, n: 3 }, notes: { vy: -1.3, s: [26, 58], sway: 0.025, spin: 0, tilt: 0.3, n: 5 },
    stars: { vy: -0.8, s: [12, 36], sway: 0.01, spin: 0.4, n: 2 }, embers: { vy: -3, s: [10, 34], sway: 0.03, spin: 0, n: 1, add: 1, flick: 9 }, fireflies: { vy: -0.25, s: [18, 44], sway: 0.05, spin: 0, n: 1, add: 1, flick: 1.6 },
    bubbles: { vy: -1.8, s: [12, 60], sway: 0.02, spin: 0, n: 1 }, hearts: { vy: -1.5, s: [14, 40], sway: 0.025, spin: 0, tilt: 0.25, n: 1 }, confetti: { vy: 3, s: [12, 26], sway: 0.03, spin: 2.4, flip: 1, n: 3 },
    rain: { vy: 34, s: [1, 2.6], sway: 0, spin: 0, n: 1 }, leaves: { vy: 1.8, s: [22, 50], sway: 0.07, spin: 0.7, flip: 0.5, n: 1 }, sparkles: { vy: -0.3, s: [12, 40], sway: 0, spin: 0, n: 1, add: 1, flick: 2.6 },
    butterflies: { vy: -0.7, s: [30, 66], sway: 0.09, spin: 0, tilt: 0.5, flap: 9, face: -1.1, n: 1 }, petals: { vy: 1.4, s: [16, 38], sway: 0.08, spin: 0.8, flip: 0.7, n: 1 }, balloons: { vy: -1.7, s: [40, 92], sway: 0.02, spin: 0, tilt: 0.12, n: 1 },
    horseshoes: { vy: -0.9, s: [24, 52], sway: 0.015, spin: 0.5, n: 1 }, guitars: { vy: -1.1, s: [34, 74], sway: 0.03, spin: 0, tilt: 0.4, n: 1 }, feathers: { vy: 0.9, s: [26, 60], sway: 0.11, spin: 0, tilt: 0.9, flip: 0.3, n: 1 }
  };
  const SEEDS = []; (function () { let sd = 1234567; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; for (let i = 0; i < 150; i++) SEEDS.push({ x: rnd(), y: rnd(), r: rnd(), v: rnd(), a: rnd(), k: Math.floor(rnd() * 997) }); })();

  function create() {
    const V = { bars: [], vel: [], caps: [], capV: [], wave: new Float32Array(128), bass: 0, beat: 0, avg: 0, lvl: 0, hi: 0, agc: 0.5, needles: [0, 0], nv: [0, 0], rings: [], k: 1, off: {}, last: 0, cfg: DEF };
    const mem = {}; // measured text sizes
    let c = DEF;
    const glow = (ctx, px, col) => { ctx.shadowColor = col || c.vzAccent; ctx.shadowBlur = px * V.k; };
    const F = (px, w) => (w || 400) + ' ' + px.toFixed(1) + 'px "' + c.font + '", "Barlow Condensed", sans-serif';

    const energy = () => clamp((c.vzEnergy == null ? 100 : c.vzEnergy) / 100, 0, 2); // 0 = almost still, 1 = normal, 2 = wild
    // once per frame. src = { freq: Uint8Array, time: Uint8Array, hz: Hz per bin } or null when nothing is playing
    function tick(cfg, src) {
      c = cfg; const n = clamp(Math.round(c.vzBars) || 56, 8, 128), now = performance.now() / 1000, dt = clamp(now - (V.last || now - 0.033), 0.005, 0.08); V.last = now;
      if (V.bars.length !== n) { V.bars = new Array(n).fill(0); V.vel = new Array(n).fill(0); V.caps = new Array(n).fill(0); V.capV = new Array(n).fill(0); V.mn = new Array(n).fill(0.4); V.mx = new Array(n).fill(0.6); }
      const en = energy(), b01 = clamp((c.vzBounce == null ? 60 : c.vzBounce) / 100 * (0.25 + 0.75 * en), 0, 1), tall = en < 1 ? 0.5 + 0.5 * en : 1, raw = new Array(n); let peak = 0;
      for (let i = 0; i < n; i++) {
        if (src) { // log-spaced 45Hz..13kHz, highs lifted so the right side of the meter earns its keep
          const f0 = 45 * Math.pow(290, i / n), f1 = 45 * Math.pow(290, (i + 1) / n), a = Math.max(1, Math.floor(f0 / src.hz)), z = Math.max(a + 1, Math.ceil(f1 / src.hz)); let m = 0;
          for (let j = a; j < z && j < src.freq.length; j++) if (src.freq[j] > m) m = src.freq[j];
          raw[i] = m / 255 * (0.82 + 0.5 * i / n);
        } else raw[i] = 0;
        if (raw[i] > peak) peak = raw[i];
      }
      V.agc += (Math.max(0.35, peak) - V.agc) * (peak > V.agc ? 0.25 : 0.006);
      const sub = Math.ceil(dt / 0.009), h1 = dt / sub; // small steps, so slow TVs don't blow the springs up
      const st = 90 + 260 * b01, damp = 2 * Math.sqrt(st) * (1.05 - 0.75 * b01);
      for (let i = 0; i < n; i++) {
        let v = 0; const x = raw[i];
        if (src) { // measure each bar against its own recent low and high, so every band jumps instead of hovering
          V.mn[i] += (x - V.mn[i]) * (x < V.mn[i] ? 0.35 : 0.012); V.mx[i] += (x - V.mx[i]) * (x > V.mx[i] ? 0.5 : 0.01);
          const rel = clamp((x - V.mn[i]) / Math.max(0.16, V.mx[i] - V.mn[i]), 0, 1.05), abs = clamp(x / V.agc, 0, 1); v = Math.pow(abs, 1.6) * ((1 - b01 * 0.85) + b01 * 0.85 * Math.pow(rel, 1.15) * 1.25);
        } else v = 0.07 + 0.045 * Math.sin(now * 1.4 + i * 0.33) + 0.02 * Math.sin(now * 0.7 - i * 0.6);
        v = Math.min(1.05, v * tall); // springs: they shoot up, overshoot a hair, and settle - that is the "bounce"
        for (let q = 0; q < sub; q++) { V.vel[i] += ((v - V.bars[i]) * st * (v > V.bars[i] ? 2.2 : 0.55) - V.vel[i] * damp) * h1; V.bars[i] += V.vel[i] * h1; if (V.bars[i] < 0 || V.bars[i] > 1.12) { V.bars[i] = clamp(V.bars[i], 0, 1.12); V.vel[i] = 0; } }
        if (V.bars[i] >= V.caps[i]) { V.caps[i] = V.bars[i]; V.capV[i] = -0.25 * b01; } else { V.capV[i] += 1.5 * dt; V.caps[i] = Math.max(V.bars[i], V.caps[i] - Math.max(0, V.capV[i]) * dt); }
      }
      let b = 0, l = 0, h = 0;
      if (src) { const z = Math.max(2, Math.round(160 / src.hz)); for (let i = 1; i <= z; i++) b += src.freq[i]; b /= z * 255; for (let i = 0; i < n; i++) { l += V.bars[i]; if (i > n * 0.55) h += V.bars[i]; } l /= n; h /= n * 0.45; }
      if (b > V.avg * 1.14 + 0.02 && V.beat < 0.35 && src) { V.beat = 1; V.rings.push(now); if (V.rings.length > 7) V.rings.shift(); }
      V.avg += (b - V.avg) * 0.06; V.beat *= Math.pow(0.02, dt); V.bass += (b - V.bass) * 0.3; V.lvl = l; V.hi = h;
      [V.bass * 1.05, l * 1.7].forEach((t, i) => { for (let q = 0; q < sub; q++) { V.nv[i] += ((clamp(t, 0, 1.05) - V.needles[i]) * 120 - V.nv[i] * 13) * h1; V.needles[i] = clamp(V.needles[i] + V.nv[i] * h1, 0, 1.08); } });
      for (let i = 0; i < 128; i++) {
        const w = src && src.time ? (src.time[Math.floor(i * Math.min(src.time.length, 1024) / 128)] - 128) / 128 : 0.05 * Math.sin(i * 0.12 + now * 2);
        V.wave[i] += (w - V.wave[i]) * 0.6;
      }
    }

    // ---------- layout ----------
    function layout(W, H, o) {
      const m = Math.min(W, H) * 0.04, g = m * 0.5, L = {}, land = W > H, h = {};
      const parts = land ? ['lyr', 'title', 'wave', 'prog', 'ctrl'] : ['title', 'lyr', 'wave', 'prog', 'ctrl'];
      Object.assign(h, land ? { title: H * 0.13, wave: H * 0.11, prog: H * (o.buttons ? 0.095 : 0.065), ctrl: H * (o.buttons ? 0.16 : 0.14) } : { title: Math.min(H * 0.07, 150), wave: Math.min(H * 0.065, 150), prog: o.buttons ? Math.min(H * 0.065, 136) : Math.min(H * 0.04, 84), ctrl: o.buttons ? Math.min(H * 0.095, 210) : Math.min(H * 0.08, 170) });
      if (!c.vzProg) delete h.prog; if (c.vzSlot === 'none') delete h.ctrl;
      if (o.show) Object.keys(h).forEach((k) => { if (o.show.indexOf(k) < 0) delete h[k]; }); // the player's simpler screens leave parts out
      const use = parts.filter((k) => (k === 'lyr' ? o.lyrics : h[k])), fixed = use.reduce((a, k) => a + (h[k] || 0), 0) + g * (use.length - 1);
      let x, y, w, room;
      let top = m + (o.top || 0); const roomy = o.show && !o.lyrics && !land; // tall screen, little on it: bigger cover, and the whole thing sits in the middle
      if (land) { const s = Math.min(H - m - top, W * (o.lyrics ? 0.47 : 0.52)); L.art = { x: m, y: top + (H - m - top - s) / 2, w: s, h: s }; x = m + s + g * 1.4; w = W - x - m; y = top; room = H - m - top; }
      else { const s = Math.min(W - 2 * m, W * (o.lyrics ? 0.74 : 0.86), H * (o.lyrics ? 0.4 : roomy ? 0.62 : 0.45)); if (roomy) top = Math.max(top, (H - s - g - fixed) / 2); L.art = { x: (W - s) / 2, y: top, w: s, h: s }; x = m; w = W - 2 * m; y = top + s + g; room = H - m - y; }
      if (o.lyrics) h.lyr = Math.max(H * 0.1, room - fixed); else if (!roomy) y += Math.max(0, (room - fixed) / 2);
      use.forEach((k) => { L[k] = { x: x, y: y, w: w, h: h[k] }; y += h[k] + g; });
      return L;
    }
    function panel(ctx, r) {
      if (c.vzPanel === 'none') return;
      ctx.save(); RR(ctx, r.x, r.y, r.w, r.h, c.vzRadius);
      if (c.vzPanel === 'neon') { ctx.fillStyle = 'rgba(8,8,14,0.7)'; ctx.fill(); glow(ctx, c.vzGlow); ctx.strokeStyle = rgba(c.vzAccent, 0.85); ctx.lineWidth = 2; ctx.stroke(); }
      else { ctx.fillStyle = rgba(c.vzBg, 0.45); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.restore();
    }
    function fit(ctx, str, px, maxW) {
      const w = V.wt;
      const key = c.font + '|' + (w || 400) + '|' + str; let u = mem[key];
      ctx.font = F(100, w); if (!u || u.ok !== document.fonts.check(ctx.font)) u = mem[key] = { w: ctx.measureText(str).width / 100, ok: document.fonts.check(ctx.font) };
      const s = Math.min(px, u.w ? maxW / u.w : px); ctx.font = F(s, w); return s;
    }

    // ---------- backdrops ----------
    function lowRes(key, W, H, div) { const k = key + div + (W > H); let o = V.off[k]; const w = Math.round(W / div), h = Math.round(H / div); if (!o || o.width !== w || o.height !== h) o = V.off[k] = mk(w, h); return o; }
    const stamp = (ctx, sp, x, y, s, a) => { ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(sp, x - s / 2, y - s / 2, s, s); };
    function hills(ctx, W, H, base, col, dark, t) {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = mixHex(col, dark, 0.45 + k * 0.25); ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W + 20; x += 20) { const u = x / Math.min(W, H); ctx.lineTo(x, H * (base + k * 0.06) + Math.min(W, H) * (0.022 * Math.sin(u * 3.1 + k * 2.2) + 0.012 * Math.sin(u * 7.3 + k * 4.1) + 0.003 * Math.sin(u * 31 + k))); }
        ctx.lineTo(W, H); ctx.fill();
        if (k === 1) { // the windmill, because Texas
          const s = Math.min(W, H) * 0.13, x = W * 0.93, y = H * (base + 0.055); ctx.save(); ctx.strokeStyle = ctx.fillStyle = mixHex(col, dark, 0.85); ctx.lineWidth = s * 0.022;
          ctx.beginPath(); ctx.moveTo(x - s * 0.17, y + s * 0.1); ctx.lineTo(x, y - s); ctx.lineTo(x + s * 0.17, y + s * 0.1); ctx.moveTo(x - s * 0.1, y - s * 0.3); ctx.lineTo(x + s * 0.1, y - s * 0.3); ctx.moveTo(x - s * 0.06, y - s * 0.62); ctx.lineTo(x + s * 0.06, y - s * 0.62); ctx.stroke();
          ctx.translate(x, y - s); ctx.fillRect(0, -s * 0.02, s * 0.34, s * 0.04); ctx.fillRect(s * 0.28, -s * 0.09, s * 0.16, s * 0.18); ctx.rotate(t * 0.7);
          for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(-s * 0.012, -s * 0.05); ctx.lineTo(-s * 0.045, -s * 0.28); ctx.lineTo(s * 0.045, -s * 0.28); ctx.lineTo(s * 0.012, -s * 0.05); ctx.fill(); } ctx.restore();
        }
      }
    }
    function backdrop(ctx, W, H, t, o, L) {
      const amt = (c.vzBackAmt == null ? 70 : c.vzBackAmt) / 100, A = c.vzAccent, B2 = c.vzAccent2, D = Math.max(W, H), S = Math.min(W, H), kind = c.vzBack, P = palOf(c.vzBarPal, [A, B2]);
      ctx.globalAlpha = 1; ctx.fillStyle = c.vzBg; ctx.fillRect(0, 0, W, H); ctx.save();
      if (kind === 'blur' && o.drawArt) { // kept so older saved setups still look the same
        const q = lowRes('blur', W, H, 40), x = q.getContext('2d'); o.drawArt(x, q.width, q.height, true); ctx.globalAlpha = 0.6; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(q, -W * 0.06, -H * 0.06, W * 1.12, H * 1.12); ctx.globalAlpha = 1; ctx.fillStyle = rgba(c.vzBg, 0.45); ctx.fillRect(0, 0, W, H);
      } else if (kind === 'glow') {
        [[0.25, 0.3, B2, 0.55], [0.8, 0.65, A, 0.4], [0.55, 0.05, P[P.length - 1], 0.3]].forEach((q, i) => {
          const x = W * (q[0] + 0.1 * Math.sin(t * 0.13 + i * 2)), y = H * (q[1] + 0.1 * Math.cos(t * 0.11 + i)), g = ctx.createRadialGradient(x, y, 0, x, y, D * (0.5 + V.bass * 0.12)); g.addColorStop(0, rgba(q[2], q[3] * amt * (0.8 + V.bass * 0.6))); g.addColorStop(1, rgba(q[2], 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        });
      } else if (kind === 'aurora') {
        const q = lowRes('aur', W, H, 10), x = q.getContext('2d'), w = q.width, h = q.height; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) { const col = palAt([A, B2, P[0], P[P.length - 1]], k / 3);
          for (let i = 0; i < w; i += 2) { const u = i / w * 5 + k * 1.7, y = h * (0.32 + k * 0.1 + 0.13 * Math.sin(u + t * 0.22) + 0.07 * Math.sin(u * 2.3 - t * 0.31)), len = h * (0.34 + 0.16 * Math.sin(u * 1.4 + t * 0.4)) * (1 + V.bass * 0.35), al = (0.3 + 0.22 * Math.sin(u * 3.7 + t * 0.8 + k)) * amt; const g = x.createLinearGradient(0, y - len, 0, y + h * 0.05); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.75, rgba(col, al)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(i, y - len, 2, len + h * 0.05); } }
        const q2 = lowRes('aur2', W, H, 4), x2 = q2.getContext('2d'); x2.clearRect(0, 0, q2.width, q2.height); x2.imageSmoothingQuality = 'high'; x2.drawImage(q, 0, 0, q2.width, q2.height); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(q2, 0, 0, W, H);
      } else if (kind === 'stage') {
        ctx.globalCompositeOperation = 'lighter'; const n = W > H ? 7 : 5;
        for (let i = 0; i < n; i++) { const x = W * (i + 0.5) / n, a = Math.sin(t * (0.35 + (i % 3) * 0.12) + i * 1.9) * 0.55, len = D * 0.95, col = palAt(P, (i * 0.37) % 1), al = amt * (0.14 + 0.3 * V.beat * ((i + V.rings.length) % 2 ? 1 : 0.4) + 0.2 * V.bass);
          ctx.save(); ctx.translate(x, -S * 0.02); ctx.rotate(a); const g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, rgba(col, al * 1.6)); g.addColorStop(0.5, rgba(col, al * 0.5)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
          [1, 0.55].forEach((q) => { ctx.beginPath(); ctx.moveTo(-S * 0.008, 0); ctx.lineTo(S * 0.008, 0); ctx.lineTo(S * 0.17 * q, len); ctx.lineTo(-S * 0.17 * q, len); ctx.fill(); }); ctx.restore(); stamp(ctx, sprite('soft', 0, mixHex(col, '#ffffff', 0.5)), x, 0, S * 0.16, al * 2.4); }
      } else if (kind === 'bokeh') {
        ctx.globalCompositeOperation = 'lighter'; const cols = [A, B2].concat(P);
        for (let i = 0; i < 46; i++) { const d = SEEDS[i], x = ((d.x + t * 0.004 * (d.v - 0.5)) % 1 + 1) % 1, s = S * (0.05 + d.r * 0.15) * (1 + V.bass * 0.12); stamp(ctx, sprite('disc', 0, cols[d.k % cols.length]), x * W, (d.y + 0.01 * Math.sin(t * 0.3 + i)) * H, s, amt * (0.16 + 0.26 * d.a) * (0.7 + 0.3 * Math.sin(t * (0.4 + d.v) + i)) * (1 + V.beat * 0.5)); }
      } else if (kind === 'smoke') {
        for (let i = 0; i < 26; i++) { const d = SEEDS[i + 50], x = ((d.x + t * (0.006 + d.v * 0.012)) % 1.4 + 1.4) % 1.4 - 0.2; stamp(ctx, sprite('soft', 0, i % 3 ? B2 : A), x * W, H * (0.25 + d.y * 0.85) + S * 0.05 * Math.sin(t * 0.2 + i), S * (0.6 + d.r * 0.7), amt * (0.1 + d.a * 0.17) * (1 + V.bass * 0.7)); }
      } else if (kind === 'night') {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c.vzBg); g.addColorStop(0.75, mixHex(c.vzBg, B2, 0.75 * amt)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (let k = 0; k < 2; k++) for (let i = 0; i < 150; i++) { const d = SEEDS[i]; ctx.globalAlpha = (0.25 + 0.75 * d.a) * (0.6 + 0.4 * Math.sin(t * (0.8 + d.v * 2) + i)); ctx.fillStyle = '#fff'; const r = S * (0.0008 + 0.0016 * d.r * d.r); ctx.fillRect(W * (k ? d.y : d.x), H * 0.8 * (k ? d.x : d.y), r * 2, r * 2); }
        const sh = t % 11; if (sh < 0.9) { const d = SEEDS[Math.floor(t / 11) % 150], x = W * (0.2 + d.x * 0.7) - sh * W * 0.3, y = H * d.y * 0.3 + sh * H * 0.16, e = S * 0.16, g2 = ctx.createLinearGradient(x, y, x + e, y - e * 0.4); g2.addColorStop(0, 'rgba(255,255,255,0.95)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = Math.sin(sh / 0.9 * Math.PI); ctx.strokeStyle = g2; ctx.lineWidth = S * 0.003; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e, y - e * 0.4); ctx.stroke(); }
        ctx.globalAlpha = 1; hills(ctx, W, H, 0.82, mixHex(B2, c.vzBg, 0.4), '#000000', t);
      } else if (kind === 'sunset') {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c.vzBg); g.addColorStop(0.45, mixHex(c.vzBg, B2, 0.95 * amt)); g.addColorStop(0.84, mixHex(c.vzBg, A, amt)); g.addColorStop(1, c.vzBg); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const x = W * (W > H ? 0.56 : 0.5), y = H * 0.8; stamp(ctx, sprite('soft', 0, P[0]), x, y, S * (1.5 + V.bass * 0.25), 0.75 * amt); ctx.globalAlpha = 0.9 * amt + 0.1; ctx.fillStyle = mixHex(P[0], '#ffffff', 0.3); ctx.beginPath(); ctx.arc(x, y, S * 0.13, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1; hills(ctx, W, H, 0.83, mixHex(B2, c.vzBg, 0.3), '#000000', t);
      } else if (kind === 'grid') {
        const hz = H * 0.6, sr = S * 0.3, cx = W / 2; stamp(ctx, sprite('soft', 0, A), cx, hz, S * (1.7 + V.bass * 0.3), 0.55 * amt);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hz); ctx.clip(); ctx.globalAlpha = amt; ctx.fillStyle = palGrad(ctx, [P[P.length - 1], A], 0, hz - sr, 0, hz, 1); ctx.beginPath(); ctx.arc(cx, hz - sr * 0.15, sr, 0, TAU); ctx.fill(); ctx.fillStyle = c.vzBg; for (let i = 0; i < 6; i++) ctx.fillRect(cx - sr, hz - sr * (0.72 - i * 0.13), sr * 2, sr * (0.02 + i * 0.012)); ctx.restore();
        ctx.fillStyle = c.vzBg; ctx.fillRect(0, hz, W, H - hz); ctx.strokeStyle = B2; ctx.lineWidth = Math.max(1.5, S * 0.0018); ctx.globalAlpha = (0.55 + 0.45 * V.beat) * amt; ctx.beginPath();
        for (let i = -16; i <= 16; i++) { ctx.moveTo(cx + i * W * 0.035, hz); ctx.lineTo(cx + i * W * 0.24, H); } for (let i = 0; i < 14; i++) { const p = Math.pow((i + (t * 0.7) % 1) / 14, 2.6); ctx.moveTo(0, hz + p * (H - hz)); ctx.lineTo(W, hz + p * (H - hz)); } ctx.stroke();
      } else if (kind === 'rays') {
        const x = L.art.x + L.art.w / 2, y = L.art.y + L.art.h / 2; ctx.translate(x, y); ctx.rotate(t * 0.05); const g = ctx.createRadialGradient(0, 0, S * 0.1, 0, 0, D * 1.1); g.addColorStop(0, rgba(A, amt * (0.55 + 0.3 * V.beat))); g.addColorStop(0.6, rgba(B2, amt * 0.5)); g.addColorStop(1, rgba(B2, 0)); ctx.fillStyle = g;
        for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, D * 1.3, i * TAU / 18, (i + 0.5) * TAU / 18); ctx.fill(); }
      } else if (kind === 'pulse') {
        const x = L.art.x + L.art.w / 2, y = L.art.y + L.art.h / 2, now = performance.now() / 1000; stamp(ctx, sprite('soft', 0, B2), x, y, D * (1.3 + V.bass * 0.3), 0.6 * amt);
        const rs = V.rings.length && now - V.rings[V.rings.length - 1] < 3.2 ? V.rings : [0, 1, 2].map((i) => now - ((t * 0.4 + i) % 3));
        rs.forEach((r0, i) => { const p = (now - r0) / 3; if (p >= 1) return; ctx.globalAlpha = Math.pow(1 - p, 1.5) * amt; ctx.strokeStyle = P[i % P.length]; ctx.lineWidth = S * 0.012 * (1 - p) + 1; ctx.beginPath(); ctx.arc(x, y, L.art.w * 0.45 + p * D * 0.75, 0, TAU); ctx.stroke(); });
      }
      ctx.restore(); ctx.globalAlpha = 1;
      if (c.vzFloor > 0) { const n = V.bars.length, bw = W / n; ctx.save(); ctx.fillStyle = palGrad(ctx, P, 0, 0, W, 0, c.vzFloor / 100 * 0.45); ctx.beginPath(); for (let i = 0; i < n; i++) { const h = Math.max(3, V.bars[i] * H * 0.24); ctx.rect(bw * (i + 0.15), H - h, bw * 0.7, h); } ctx.fill(); ctx.restore(); }
    }
    function particles(ctx, W, H, t, second) { // second = the extra kind mixed in, at about half the crowd
      if (!second && PT[c.vzPart2]) particles(ctx, W, H, t, true);
      const kind = second ? c.vzPart2 : PT[c.vzPart] ? c.vzPart : 'dots', p = PT[kind], n = Math.min(second ? 75 : 150, Math.round(c.vzDots * (0.6 + 0.4 * energy()) * (second ? 0.55 : 1))), pal = palOf(c.vzPartPal, ['#ffffff']), S = Math.min(W, H), sp = (c.vzPartSpeed == null ? 100 : c.vzPartSpeed) / 100, sz = (c.vzPartSize || 100) / 100; if (!n) return;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; if (p.add) ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const d = SEEDS[second ? 149 - i : i], big = d.r * d.r, span = 1.12, y = ((d.y + p.vy * t * sp * (0.012 + 0.02 * d.v + 0.012 * big)) % span + span) % span - 0.06, x = d.x + p.sway * Math.sin(t * sp * (0.5 + d.v) + d.k), col = pal[d.k % pal.length];
        let a = 0.35 + 0.6 * d.a; if (p.flick) a *= clamp(0.5 + 0.6 * Math.sin(t * p.flick * (0.6 + d.v) + d.k), 0.04, 1); a = Math.min(1, a * (0.85 + V.bass * 0.5));
        const s = (p.s[0] + (p.s[1] - p.s[0]) * big) * S / 1080 * sz * (kind === 'rain' || kind === 'dots' ? 1 : 1.5) * (1 + V.beat * 0.18);
        if (kind === 'rain') { ctx.globalAlpha = a * 0.6; ctx.strokeStyle = col; ctx.lineWidth = s; const l = S * (0.03 + 0.05 * d.r); ctx.beginPath(); ctx.moveTo(x * W, y * H); ctx.lineTo(x * W - l * 0.12, y * H + l); ctx.stroke(); continue; }
        ctx.save(); ctx.translate(((x % 1) + 1) % 1 * W, y * H); ctx.globalAlpha = a;
        if (p.spin) ctx.rotate(d.k + t * sp * p.spin * (d.v - 0.5) * 2); if (p.tilt) ctx.rotate(p.tilt * Math.sin(t * sp * (0.6 + d.v) + d.k)); if (p.flap) { ctx.rotate(p.face * (0.6 + 0.8 * d.v)); ctx.scale(1, 0.42 + 0.58 * Math.abs(Math.sin(t * sp * p.flap * (0.7 + 0.6 * d.v) + d.k))); } if (p.flip) ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(t * sp * p.flip * (1 + d.v) * 1.6 + d.k)));
        ctx.drawImage(sprite(kind, d.k % p.n, col), -s / 2, -s / 2, s, s); ctx.restore();
      }
      ctx.restore();
    }

    // ---------- spectrum ----------
    function smooth(ctx, pts) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const e = pts[pts.length - 1]; ctx.lineTo(e[0], e[1]); }
    function gridLines(ctx, x, y, w, h, nx, ny) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i <= nx; i++) { ctx.moveTo(x + w * i / nx, y); ctx.lineTo(x + w * i / nx, y + h); } for (let i = 0; i <= ny; i++) { ctx.moveTo(x, y + h * i / ny); ctx.lineTo(x + w, y + h * i / ny); } ctx.stroke(); ctx.restore(); }
    function spectrum(ctx, r, t) {
      const n = V.bars.length; if (!n) return;
      const pal = palOf(c.vzBarPal, [c.vzAccent, c.vzAccent2]), pad = r.h * 0.14, x0 = r.x + pad * 1.3, w = r.w - pad * 2.6, y0 = r.y + pad, h = r.h - 2 * pad, yb = y0 + h, bw = w / n, st = c.vzSpec === 'line' ? 'scope' : c.vzSpec, G = palGrad(ctx, pal, x0, 0, x0 + w, 0, 1), v = (i) => Math.min(1, V.bars[i]);
      ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
      if (st === 'bars' || st === 'mirror') {
        const mir = st === 'mirror', cap = c.vzCaps !== false, ch = cap && !mir ? h * 0.04 : 0, H1 = h - ch * 2.2, path = () => { ctx.beginPath(); for (let i = 0; i < n; i++) { const q = Math.max(bw * 0.5, v(i) * H1); rr(ctx, x0 + bw * (i + 0.14), mir ? y0 + (h - q) / 2 : yb - q, bw * 0.72, q, bw * 0.24); } };
        path(); glow(ctx, c.vzGlow * (0.7 + V.beat), pal[0]); ctx.fillStyle = G; ctx.fill(); ctx.shadowBlur = 0; // color
        const s = ctx.createLinearGradient(0, y0, 0, yb); if (mir) { s.addColorStop(0, 'rgba(0,0,0,0.25)'); s.addColorStop(0.5, 'rgba(255,255,255,0.45)'); s.addColorStop(1, 'rgba(0,0,0,0.25)'); } else { s.addColorStop(0, 'rgba(255,255,255,0.65)'); s.addColorStop(0.5, 'rgba(255,255,255,0.12)'); s.addColorStop(1, 'rgba(0,0,0,0.35)'); } ctx.fillStyle = s; ctx.fill(); // hot tips
        if (cap) { ctx.fillStyle = palGrad(ctx, pal.map((q) => mixHex(q, '#ffffff', 0.6)), x0, 0, x0 + w, 0, 0.95); ctx.beginPath(); for (let i = 0; i < n; i++) { const q = Math.min(1, V.caps[i]) * H1, k = Math.max(2, h * 0.032); if (mir) { ctx.rect(x0 + bw * (i + 0.14), y0 + (h - q) / 2 - k, bw * 0.72, k * 0.7); ctx.rect(x0 + bw * (i + 0.14), y0 + (h + q) / 2 + k * 0.3, bw * 0.72, k * 0.7); } else ctx.rect(x0 + bw * (i + 0.14), Math.max(y0, yb - q - k * 2), bw * 0.72, k); } ctx.fill(); }
      } else if (st === 'led' || st === 'matrix') {
        const dot = st === 'matrix', m = Math.max(5, Math.round(dot ? h / bw : 12)), sh = h / m, off = ctx; off.fillStyle = 'rgba(255,255,255,0.07)'; off.beginPath();
        const cell = (i, j) => { if (dot) { const q = Math.min(bw, sh) * 0.36; ctx.moveTo(x0 + bw * (i + 0.5) + q, yb - sh * (j + 0.5)); ctx.arc(x0 + bw * (i + 0.5), yb - sh * (j + 0.5), q, 0, TAU); } else ctx.rect(x0 + bw * (i + 0.12), yb - sh * (j + 0.86), bw * 0.76, sh * 0.72); };
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (v(i) * m <= j) cell(i, j); off.fill();
        glow(ctx, c.vzGlow * 0.5, pal[0]);
        for (let j = 0; j < m; j++) { ctx.fillStyle = palAt(pal, j / (m - 1)); ctx.beginPath(); let any = 0; for (let i = 0; i < n; i++) if (v(i) * m > j || (c.vzCaps !== false && Math.floor(Math.min(0.999, V.caps[i]) * m) === j && V.caps[i] > 0.12)) { cell(i, j); any = 1; } if (any) ctx.fill(); }
      } else if (st === 'curve') {
        gridLines(ctx, x0, y0, w, h, 10, 4); const P = (a) => a.map((q, i) => [x0 + w * i / (n - 1), yb - Math.min(1, q) * h]);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '500 ' + (r.h * 0.085).toFixed(1) + 'px Inter, sans-serif'; ctx.textBaseline = 'bottom'; [100, 1000, 10000].forEach((f) => ctx.fillText(f < 1000 ? f : f / 1000 + 'k', x0 + w * Math.log(f / 45) / Math.log(290) + 4, yb));
        const p = P(V.bars); ctx.beginPath(); smooth(ctx, p); ctx.lineTo(x0 + w, yb); ctx.lineTo(x0, yb); ctx.fillStyle = palGrad(ctx, pal, x0, 0, x0 + w, 0, 0.4); ctx.fill();
        ctx.beginPath(); smooth(ctx, P(V.caps)); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, r.h * 0.009); ctx.stroke(); ctx.beginPath(); smooth(ctx, p); ctx.strokeStyle = G; ctx.lineWidth = Math.max(2, r.h * 0.026); glow(ctx, c.vzGlow, pal[0]); ctx.stroke();
      } else if (st === 'scope') {
        gridLines(ctx, x0, y0, w, h, 12, 4); let pk = 0.12; for (let i = 0; i < 128; i++) pk = Math.max(pk, Math.abs(V.wave[i])); const k = Math.min(3, 0.95 / pk) * h * 0.48, cy = y0 + h / 2, p = []; for (let i = 0; i < 128; i++) p.push([x0 + w * i / 127, cy - V.wave[i] * k * Math.sin(Math.PI * i / 127)]);
        ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); smooth(ctx, p); ctx.fillStyle = palGrad(ctx, pal, x0, 0, x0 + w, 0, 0.16); ctx.fill(); ctx.strokeStyle = G; [[0.13, 0.16], [0.06, 0.4], [0.022, 1]].forEach((q) => { ctx.lineWidth = Math.max(1.5, r.h * q[0]); ctx.globalAlpha = q[1]; ctx.stroke(); }); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, r.h * 0.009); ctx.stroke();
      } else if (st === 'ribbon') {
        ctx.globalCompositeOperation = 'lighter'; const cy = y0 + h / 2;
        for (let k = 0; k < 5; k++) { const p = []; for (let i = 0; i <= 40; i++) { const u = i / 40, b = v(Math.min(n - 1, Math.floor(Math.abs(u - 0.5) * 2 * n * 0.8))); p.push([x0 + w * u, cy + Math.sin(u * (7 + k * 1.3) + t * (1.6 + k * 0.35) + k) * h * 0.5 * (0.12 + b * 0.95) * Math.sin(Math.PI * u) * (1 - k * 0.11)]); } const col = palAt(pal, k / 4); ctx.beginPath(); smooth(ctx, p); ctx.strokeStyle = rgba(col, 0.2); ctx.lineWidth = r.h * 0.09; ctx.stroke(); ctx.strokeStyle = rgba(mixHex(col, '#ffffff', 0.25), 0.95); ctx.lineWidth = Math.max(1.5, r.h * 0.02); ctx.stroke(); }
      } else if (st === 'vu') {
        const gw = Math.min(w / 2 - pad, h * 3.4);
        ['BASS', 'LEVEL'].forEach((nm, k) => {
          const cx = x0 + w * (k ? 0.75 : 0.25), cy = yb + h * 0.42, R = h * 1.22, sp = 0.82; ctx.save(); RR(ctx, cx - gw / 2, y0 - pad * 0.4, gw, h + pad * 0.8, h * 0.08); const g = ctx.createRadialGradient(cx, yb, 0, cx, yb, gw * 0.7); g.addColorStop(0, mixHex(pal[0], '#fff6df', 0.75)); g.addColorStop(1, mixHex(pal[0], '#3a2a14', 0.45)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3; ctx.stroke(); ctx.clip();
          const at = (p, q) => { const a = -Math.PI / 2 - sp + p * 2 * sp; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
          ctx.lineWidth = h * 0.045; ctx.lineCap = 'butt'; [['#1c1510', 0, 0.72], ['#c6241c', 0.72, 1]].forEach((q) => { ctx.strokeStyle = q[0]; ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2 - sp + q[1] * 2 * sp, -Math.PI / 2 - sp + q[2] * 2 * sp); ctx.stroke(); });
          for (let i = 0; i <= 10; i++) { const a = at(i / 10, R), b = at(i / 10, R + h * (i % 2 ? 0.05 : 0.1)); ctx.strokeStyle = i > 7 ? '#c6241c' : '#1c1510'; ctx.lineWidth = h * 0.018; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
          ctx.fillStyle = 'rgba(28,21,16,0.8)'; ctx.font = '700 ' + (h * 0.14).toFixed(1) + 'px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nm, cx, yb - h * 0.2); const e = at(clamp(V.needles[k], 0, 1.06), R * 1.04); ctx.strokeStyle = '#120d09'; ctx.lineWidth = h * 0.028; ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 6 * V.k; ctx.shadowOffsetX = 4 * V.k; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(e[0], e[1]); ctx.stroke(); ctx.restore();
        });
      }
      ctx.restore();
    }

    // ---------- art, lyrics, title, progress ----------
    const ready = (im) => im && (im.naturalWidth || im.videoWidth || im.width);
    function cover(ctx, im, x, y, w, h) { const iw = im.naturalWidth || im.videoWidth || im.width, ih = im.naturalHeight || im.videoHeight || im.height, s = Math.max(w / iw, h / ih); ctx.drawImage(im, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s); }
    function art(ctx, r, t, o) {
      const vinyl = c.vzArt === 'vinyl', ax = r.x + r.w / 2, ay = r.y + r.h / 2, path = () => { if (vinyl) { ctx.beginPath(); ctx.arc(ax, ay, r.w / 2, 0, TAU); } else RR(ctx, r.x, r.y, r.w, r.h, c.vzRadius); };
      ctx.save(); path(); ctx.fillStyle = c.vzBg; ctx.fill(); ctx.clip(); ctx.translate(ax, ay); if (vinyl) ctx.rotate(t * 0.5); // the cover itself never moves with the music (Steve: distracting)
      ctx.translate(-r.w / 2, -r.h / 2);
      if (!(o.drawArt && o.drawArt(ctx, r.w, r.h, false))) { ctx.fillStyle = palGrad(ctx, [c.vzAccent, c.vzAccent2], 0, 0, r.w, r.h, 1); ctx.fillRect(0, 0, r.w, r.h); if (ready(o.logo)) { const s = r.w * 0.5, q = s * o.logo.naturalHeight / o.logo.naturalWidth; ctx.drawImage(o.logo, (r.w - s) / 2, (r.h - q) / 2, s, q); } }
      ctx.restore(); ctx.save();
      if (vinyl) { ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.5; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc(ax, ay, r.w * (0.2 + i * 0.0185), 0, TAU); ctx.stroke(); } ctx.fillStyle = c.vzBg; ctx.beginPath(); ctx.arc(ax, ay, r.w * 0.035, 0, TAU); ctx.fill(); }
      if (c.vzPanel !== 'none') { path(); glow(ctx, c.vzGlow); ctx.strokeStyle = rgba(c.vzAccent, 0.9); ctx.lineWidth = 3; ctx.stroke(); } ctx.restore();
    }
    // the sung line: biggest type that fits, on 1-3 evenly split rows (a " / " in the timestamps forces the split)
    const plans = {};
    function plan(ctx, str, r) {
      const up = (x) => (c.upper ? x.toUpperCase() : x), key = [c.font, V.wt, c.upper, c.vzSung, Math.round(r.w), Math.round(r.h), str].join('|'); ctx.font = F(100, V.wt);
      const ok = document.fonts.check(ctx.font); if (plans[key] && plans[key].ok === ok) return plans[key];
      const W1 = (x) => ctx.measureText(x).width / 100, cap = r.h * 0.3 * (c.vzSung || 100) / 100, bud = r.h * Math.min(0.86, 0.66 * Math.max(1, (c.vzSung || 100) / 100)), forced = str.split(/\s+[\/|]\s+/).map((x) => up(x.trim())).filter(Boolean), words = up(str.replace(/\s+[\/|]\s+/g, ' ')).split(' '); let best = null;
      const tryRows = (rows) => { const mw = Math.max.apply(null, rows.map(W1)), size = Math.min(cap, r.w * 0.93 / mw, bud / (rows.length * 1.1)), score = size * (1 - 0.05 * (rows.length - 1)); if (!best || score > best.score) best = { rows: rows, size: size, score: score }; };
      if (forced.length > 1) tryRows(forced);
      else for (let n = 1; n <= Math.min(4, words.length); n++) { // narrowest width that still fits n rows = the most even split
        const wrap = (mx) => { const out = []; let l = ''; words.forEach((w) => { const q = l ? l + ' ' + w : w; if (l && W1(q) > mx) { out.push(l); l = w; } else l = q; }); out.push(l); return out; };
        let lo = 0, hi = W1(words.join(' ')); for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (wrap(m).length <= n && Math.max.apply(null, words.map(W1)) <= m) hi = m; else lo = m; } tryRows(wrap(hi + 0.001));
      }
      best.ok = ok; best.h = best.rows.length * best.size * 1.1; best.one = words.join(' '); return (plans[key] = best);
    }
    function lyrics(ctx, r, t, o) {
      const ls = o.lines, hold = o.maxHold || 10; let ci = -1; for (let i = 0; i < ls.length; i++) { if (ls[i].start <= t) ci = i; else break; }
      const cur = Math.max(0, ci), p = ci < 0 ? 0 : easeOut((t - ls[ci].start) / 0.4), small = Math.min(r.h / 8.5, r.w / 15), lh = small * 1.6;
      const at = (i) => { // 0 = waiting in line, 1 = being sung right now
        if (i < 0 || i > ci) return 0; const L = ls[i], off = Math.min(L.end, L.start + hold, i + 1 < ls.length ? ls[i + 1].start : 1e9); return easeOut((t - L.start) / 0.35) * (1 - easeOut((t - off) / 0.35));
      };
      const hOf = (i) => { const q = plan(ctx, ls[i].text, r); return lh + (q.h + small * 0.7 - lh) * at(i); };
      ctx.save(); RR(ctx, r.x, r.y, r.w, r.h, c.vzRadius); ctx.clip(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const mx = r.x + r.w / 2;
      const one = (i, y) => {
        const e = at(i), q = plan(ctx, ls[i].text, r), d = Math.abs(i - (cur - 1 + (ci < 0 ? 1 : p))), a = Math.max(0, 1 - d * 0.25);
        if (e < 0.5) { glow(ctx, 0); fit(ctx, q.one, small, r.w * 0.92); ctx.globalAlpha = a * 0.62 * (1 - e * 2); ctx.fillStyle = mixHex(c.vzAccent, c.text, 0.55); ctx.fillText(q.one, mx, y); }
        if (e > 0.25) { const k = q.size * (0.7 + 0.3 * e); ctx.font = F(k, V.wt); ctx.globalAlpha = clamp((e - 0.25) / 0.6, 0, 1); glow(ctx, c.vzGlow); ctx.fillStyle = mixHex(c.vzAccent, '#ffffff', 0.68); q.rows.forEach((w, j) => ctx.fillText(w, mx, y + (j - (q.rows.length - 1) / 2) * k * 1.1)); }
      };
      let y0 = r.y + r.h / 2; if (cur > 0 && ci >= 0) y0 += (1 - p) * (hOf(cur - 1) + hOf(cur)) / 2;
      let y = y0; for (let i = cur; i < ls.length && y < r.y + r.h + lh * 2; i++) { one(i, y); if (i + 1 < ls.length) y += (hOf(i) + hOf(i + 1)) / 2; }
      y = y0; for (let i = cur; i > 0 && y > r.y - lh * 4; i--) { y -= (hOf(i) + hOf(i - 1)) / 2; one(i - 1, y); }
      ctx.restore();
    }
    function title(ctx, r, o) {
      const up = (s) => (c.upper ? String(s || '').toUpperCase() : String(s || '')), mx = r.x + r.w / 2; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.text; glow(ctx, c.vzGlow); let s = up(o.title); const keep = c.font; if (c.vzTitleFont) c.font = c.vzTitleFont; fit(ctx, s, r.h * 0.46, r.w * 0.92, 700); ctx.fillText(s, mx, r.y + r.h * 0.36); c.font = keep;
      ctx.fillStyle = mixHex(c.vzAccent, '#ffffff', 0.45); glow(ctx, c.vzGlow * 0.5); s = up(o.artist); fit(ctx, s, r.h * 0.3, r.w * 0.92); ctx.fillText(s, mx, r.y + r.h * 0.76); ctx.restore();
    }
    const fmt = (s) => { s = Math.floor(Math.max(0, s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    function transport(ctx, r, o) { // back / play / next at the left end of the progress strip
      const R = {}, cy = r.y + r.h / 2, big = r.h * 0.4, sm = big * 0.72, lum = (hexN(c.vzAccent) >> 16 & 255) * 0.3 + (hexN(c.vzAccent) >> 8 & 255) * 0.59 + (hexN(c.vzAccent) & 255) * 0.11; let x = r.x + r.h * 0.16; ctx.save();
      [['prev', -1, sm], ['play', 0, big], ['next', 1, sm]].forEach((b) => {
        const q = b[2], s = q * 0.52; x += q; R[b[0]] = { x: x - q - 4, y: r.y, w: q * 2 + 8, h: r.h };
        if (!b[1]) { ctx.save(); glow(ctx, c.vzGlow * 0.6 + V.beat * 12); ctx.beginPath(); ctx.arc(x, cy, q, 0, TAU); ctx.fillStyle = c.vzAccent; ctx.fill(); ctx.restore(); }
        ctx.fillStyle = b[1] ? c.text : lum > 140 ? '#111' : '#fff';
        if (b[1]) { tri(ctx, x - b[1] * s * 0.12, cy, s * 1.35, b[1]); ctx.fillRect(x + b[1] * s * 0.66 - s * 0.12, cy - s * 0.8, s * 0.24, s * 1.6); } else if (o.playing) { ctx.fillRect(x - s * 0.62, cy - s * 0.75, s * 0.44, s * 1.5); ctx.fillRect(x + s * 0.18, cy - s * 0.75, s * 0.44, s * 1.5); } else tri(ctx, x + s * 0.12, cy, s * 1.5, 1);
        x += q + r.h * 0.1;
      }); ctx.restore(); R.left = x - r.x; return R;
    }
    function progress(ctx, r, t, d, left) {
      const tc = clamp(t, 0, d || 0), p = d ? tc / d : 0, fs = Math.min(r.h * 0.38, 40), pad = Math.min(r.h * 0.4, 30), x0 = r.x + (left || pad); ctx.save(); ctx.font = '600 ' + fs.toFixed(1) + 'px Inter, "Barlow Condensed", sans-serif'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.text; ctx.textAlign = 'left'; ctx.fillText(fmt(tc), x0, r.y + r.h / 2); ctx.textAlign = 'right'; ctx.fillText(fmt(d), r.x + r.w - pad, r.y + r.h / 2);
      const tw = fs * 2.75, x = x0 + tw, w = r.x + r.w - pad - tw - x, y = r.y + r.h / 2, th = clamp(r.h * 0.13, 4, 12); RR(ctx, x, y - th / 2, w, th, th / 2); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill(); RR(ctx, x, y - th / 2, Math.max(th, w * p), th, th / 2); ctx.fillStyle = palGrad(ctx, palOf(c.vzBarPal, [c.vzAccent]), x, 0, x + w, 0, 1); ctx.fill(); ctx.beginPath(); ctx.arc(x + w * p, y, th * 1.5, 0, TAU); ctx.fillStyle = '#fff'; glow(ctx, c.vzGlow); ctx.fill(); ctx.restore(); return { x: x, y: r.y, w: w, h: r.h };
    }
    // bottom row: album cover, what it is, label logo. On the radio (o.links) the names are tappable, so they look like links.
    function slot(ctx, r, o) {
      const R = {}, a = r.h, alb = ready(o.albumArt), lg = ready(o.logo); ctx.save();
      let lw = 0; if (lg) { const q = o.logo.naturalWidth / o.logo.naturalHeight; lw = Math.min(a * 0.8 * q, r.w * (o.links ? 0.22 : 0.27)); const lh = lw / q; R.logo = { x: r.x + r.w - lw, y: r.y + (a - lh) / 2, w: lw, h: lh }; if (!alb && !o.links) R.logo.x = r.x + (r.w - lw) / 2; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10 * V.k; ctx.drawImage(o.logo, R.logo.x, R.logo.y, lw, lh); ctx.restore(); }
      if (alb) { R.album = { x: r.x, y: r.y, w: a, h: a }; ctx.save(); RR(ctx, r.x, r.y, a, a, Math.min(c.vzRadius, a * 0.14)); ctx.save(); ctx.clip(); cover(ctx, o.albumArt, r.x, r.y, a, a); ctx.restore(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      const x = r.x + (alb ? a * 1.13 : 0), w = r.x + r.w - x - (lw ? lw + a * 0.13 : 0), up = (q) => (c.upper ? String(q).toUpperCase() : String(q)); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const small = (q, y, px) => { ctx.fillStyle = rgba(c.text, 0.72); fit(ctx, up(q), px, w); ctx.fillText(up(q), x, y); };
      const big = (q, y, px, name) => { q = up(q); const link = !!o.links, z = fit(ctx, q, px, w * (link ? 0.92 : 1)), tw = ctx.measureText(q).width; ctx.fillStyle = c.text; ctx.fillText(q, x, y); if (link) { ctx.strokeStyle = mixHex(c.vzAccent, '#ffffff', 0.3); ctx.lineWidth = Math.max(2, z * 0.055); ctx.beginPath(); ctx.moveTo(x, y + z * 0.5); ctx.lineTo(x + tw, y + z * 0.5); ctx.stroke(); ctx.fillStyle = ctx.strokeStyle; tri(ctx, x + tw + z * 0.42, y, z * 0.42, 1); R[name] = { x: x - 6, y: y - z * 0.75, w: tw + z * 0.9 + 6, h: z * 1.5 }; } };
      if (o.links) {
        if (o.album) { small('From the album', r.y + a * 0.09, a * 0.16); big(o.album, r.y + a * 0.31, a * 0.27, 'albumName'); small('More from', r.y + a * 0.61, a * 0.16); big(o.artist, r.y + a * 0.83, a * 0.27, 'artistName'); }
        else { small('More from', r.y + a * 0.3, a * 0.17); big(o.artist, r.y + a * 0.58, a * 0.32, 'artistName'); }
      } else if (alb && o.album) { small('From the album', r.y + a * 0.3, a * 0.17); big(o.album, r.y + a * 0.6, a * 0.32); }
      ctx.restore(); return R;
    }

    // o: { W,H,scale,t (song time),bgT (always-moving clock),cfg,lines,lyrics,total,title,artist,album,albumArt,logo,drawArt(ctx,w,h,tiny),buttons,playing,maxHold,top }
    function draw(ctx, o) {
      c = o.cfg; const e = energy(), raw = o.bgT == null ? o.t : o.bgT; if (V.en == null) V.en = e; if (V.en !== e) { V.enOff = (V.enOff || 0) + raw * (V.en - e); V.en = e; } // the scenery's clock speeds up and slows down without jumping
      const bass = V.bass, beat = V.beat, gl = c.vzGlow; V.bass *= e; V.beat *= e; c.vzGlow = gl * (0.7 + 0.3 * e);
      try { return paint(ctx, Object.assign({}, o, { bgT: raw * e + (V.enOff || 0) })); } finally { V.bass = bass; V.beat = beat; c.vzGlow = gl; }
    }
    function paint(ctx, o) {
      c = o.cfg; V.k = o.scale; V.wt = o.weight || (c.bold ? 700 : 400); const W = o.W, H = o.H, bt = o.bgT == null ? o.t : o.bgT; ctx.setTransform(o.scale, 0, 0, o.scale, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      if (o.artOnly) { const s = Math.min(W, H) * 0.94, A = { art: { x: (W - s) / 2, y: (H - s) / 2, w: s, h: s } }; backdrop(ctx, W, H, bt, o, A); particles(ctx, W, H, bt); if (o.lyrBox && o.lines && o.lines.length) { panel(ctx, o.lyrBox); lyrics(ctx, o.lyrBox, o.t, o); } ctx.globalAlpha = 1; ctx.shadowBlur = 0; return A; } // just the scenery (and the words, when asked); the page lays the cover on top
      const L = layout(W, H, o); backdrop(ctx, W, H, bt, o, L); if (!c.vzPartFront) particles(ctx, W, H, bt); art(ctx, L.art, bt, o); if (L.lyr) { panel(ctx, L.lyr); lyrics(ctx, L.lyr, o.t + (o.offset || 0), o); }
      if (L.title) { panel(ctx, L.title); title(ctx, L.title, o); } if (L.wave) { panel(ctx, L.wave); spectrum(ctx, L.wave, bt); } if (L.prog) { panel(ctx, L.prog); let left = 0; if (o.buttons) { const q = transport(ctx, L.prog, o); left = q.left + L.prog.h * 0.12; delete q.left; Object.assign(L, q); } L.bar = progress(ctx, L.prog, o.t, o.total, left); } if (L.ctrl) Object.assign(L, slot(ctx, L.ctrl, o)); if (c.vzPartFront) particles(ctx, W, H, bt); ctx.globalAlpha = 1; ctx.shadowBlur = 0; return L;
    }
    return { tick: tick, draw: draw, state: V, cover: cover };
  }
  // looks file: { house: look, stations: {id: look}, start: {view, lyrics}, artists: {id: look}, albums: {"id|Album": look}, songs: {id: look} }. Song beats album. Album beats artist beats house default.
  const albumKey = (a, b) => a + '|' + String(b || '').trim();
  function lookFor(looks, artistId, album, station, songId) { looks = looks || {}; return Object.assign({}, looks.house, station && (looks.stations || {})[station], (looks.artists || {})[artistId], (looks.albums || {})[albumKey(artistId, album)], songId && (looks.songs || {})[songId]); }
  function pickLook(cfg) { const o = {}; LOOK_KEYS.forEach((k) => { if (cfg[k] !== undefined) o[k] = cfg[k]; }); return JSON.parse(JSON.stringify(o)); }
  // crop the empty padding off a logo file so it can be drawn at full size
  function trim(im) {
    try {
      const w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 400 / Math.max(w, h)), a = mk(w * k, h * k), x = a.getContext('2d'); x.drawImage(im, 0, 0, a.width, a.height);
      const d = x.getImageData(0, 0, a.width, a.height).data; let x0 = a.width, y0 = a.height, x1 = -1, y1 = -1; for (let j = 0; j < a.height; j++) for (let i = 0; i < a.width; i++) if (d[(j * a.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
      if (x1 < 0) return im; const X = x0 / k, Y = y0 / k, cw = (x1 - x0 + 1) / k, ch = (y1 - y0 + 1) / k, s = Math.min(1, 700 / Math.max(cw, ch)), o = mk(cw * s, ch * s), z = o.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(im, X, Y, cw, ch, 0, 0, o.width, o.height); o.naturalWidth = o.width; o.naturalHeight = o.height; o.complete = true; return o;
    } catch (e) { return im; }
  }
  // the Christmas album files every song as "Song by Artist" under "Hello Christmas" - show the real artist
  function credit(title, artist, artistId) { const m = artistId === 'hello-christmas' && /^(.+) by ([^()]+)$/i.exec(title || ''); return m ? { title: m[1], artist: m[2] } : { title: title, artist: artist }; }
  window.HTRViz = { trim: trim, credit: credit, DEF: DEF, LOOK_KEYS: LOOK_KEYS, PRESETS: PRESETS, PARTICLES: PARTICLES, SPECTRA: SPECTRA, BACKS: BACKS, create: create, cleanLine: cleanLine, parseLyrics: parseLyrics, albumKey: albumKey, lookFor: lookFor, pickLook: pickLook };
})();
