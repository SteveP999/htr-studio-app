/* HTR Studio - Make Video
   Lyric videos rendered right in the browser (Chrome / Edge, any computer - no FFmpeg, no render agent).
   Flow: Song -> (optional) folder -> backgrounds -> lyric look -> Make Video.
   Lyrics come from data/lyrics/{song}-timestamps.txt (the Lyric Timestamps tab).
   Per-song setup (look, backgrounds, end card) saves to data/video-projects/{song}.json. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const Z = window.HTRViz; // visualizer.js - the drawing engine shared with the radio player
  const B = () => window.HTRBridge || {};
  const toast = (m, e) => (B().toast ? B().toast(m, e) : alert(m));
  const P = (p) => '/repos/' + B().OWNER + '/' + B().REPO + '/contents/' + p;

  const FONTS = ['Bebas Neue', 'Anton', 'Archivo Black', 'Alfa Slab One', 'Fjalla One', 'Oswald', 'Montserrat', 'Poppins', 'Kanit', 'Teko', 'Barlow Condensed', 'Bungee', 'Luckiest Guy', 'Inter'];
  const HEAVY = ['Montserrat', 'Poppins', 'Inter', 'Oswald', 'Barlow Condensed', 'Teko', 'Kanit'];
  const TIGHT = ['Bebas Neue', 'Anton', 'Teko'];
  const ANIM_STYLES = [['pop', 'Pop'], ['floatup', 'Float up'], ['slidein', 'Slide in'], ['dissolve', 'Dissolve'], ['drift', 'Drift (cloud)']];
  const ANIM_FAMILIES = [['word', 'Word-appear'], ['line', 'Whole-line pop'], ['karaoke', 'Karaoke highlight']];
  function splitAnim(v) {
    if (!v) v = 'word:pop';
    if (v.indexOf(':') >= 0) { const p = v.split(':'); return { family: p[0], style: p[1] }; }
    const LEGACY = { appear: ['word', 'pop'], floatup: ['word', 'floatup'], slidein: ['word', 'slidein'], dissolve: ['word', 'dissolve'], drift: ['word', 'drift'], pop: ['line', 'pop'], karaoke: ['karaoke', 'pop'] };
    const m = LEGACY[v] || ['word', 'pop'];
    return { family: m[0], style: m[1] };
  }
  const SIZES = { '16': [1920, 1080], '9': [1080, 1920] };
  const PREVIEW_SCALE = 0.5;
  const MEDIA = /\.(mp3|wav|m4a|mp4|mov|webm|m4v|png|jpe?g|webp)$/i;
  const OUTPUT = /-(16x9|9x16)(-\d+m\d\d)?(-(FB|X|IG|YT|TT|TH|BSKY|PIN))*(-test)?(-v\d+)?(-web)?\.(mp4|webm)$/i; // our own renders - never offered as backgrounds
  const AUDIO_EXT = /\.(mp3|wav|m4a)$/i;
  const DEF = {
    anim: 'word:pop', font: 'Bebas Neue', text: '#ffffff', hi: '#e6bd52', out: '#101010', size: 5.5, stressSize: 1.5, ow: 6,
    upper: true, ori: 'h', vRows: 1, align: 'center', posX: 50, posY: 80, offset: 0, maxHold: 10,
    crossfade: 1, transition: 'dissolve', endFade: 4, endHold: 2, introHold: 0, kenburns: true, linePos: {}, lineSize: {}, stress: {}, lineStyle: {},
    tilt: 0, box: false, boxW: 60, boxH: 30, boxMax: 14, // slanted lyrics, and lyrics kept inside a box (a sign, a screen, a page) on the picture
    logoPos: 'br', logoSize: 10, logoOpacity: 100,
    cv: false, cvFit: 'fit', cvGone: null, cvBack: null, cvIn: 2.5, cvX: 2, cvLogo: true, cvLogoLen: 4, // album art opens and closes the video
    viz: false
  };
  Object.keys(Z.DEF).forEach((k) => { if (!(k in DEF)) DEF[k] = Z.DEF[k]; });
  const SLIDERS = {
    crossfade: ['Transition length', 0, 4, 0.1, (v) => v.toFixed(1) + 's'],
    endFade: ['End card fades in over the last', 1, 12, 0.5, (v) => v + 's'],
    cvIn: ['Album art fades in over', 0, 6, 0.5, (v) => (v ? v + 's' : 'already up')],
    cvX: ['Dissolve length', 0.5, 5, 0.5, (v) => v + 's'],
    cvLogoLen: ['HTR logo at the end', 2, 8, 0.5, (v) => v + 's'],
    endHold: ['Extra time after the song ends', 0, 10, 0.5, (v) => v + 's'],
    introHold: ['Time before the song starts', 0, 10, 0.5, (v) => v + 's'],
    size: ['Caption size', 2.5, 14, 0.1, (v) => v.toFixed(1)],
    stressSize: ['Stressed word size', 1, 2.6, 0.1, (v) => v.toFixed(1) + '\u00d7'],
    posX: ['Horizontal', 2, 98, 0.5, (v) => Math.round(v) + '%'],
    posY: ['Vertical', 2, 98, 0.5, (v) => Math.round(v) + '%'],
    tilt: ['Slant', -45, 45, 0.5, (v) => (v ? Math.abs(v) + '\u00b0, right side ' + (v < 0 ? 'up' : 'down') : 'level')],
    boxW: ['Box width', 8, 100, 0.5, (v) => Math.round(v) + '%'],
    boxH: ['Box height', 4, 100, 0.5, (v) => Math.round(v) + '%'],
    boxMax: ['Biggest the words get', 3, 40, 0.5, (v) => v.toFixed(1)],
    vRows: ['Words per row (vertical layout)', 1, 4, 1, (v) => String(v)],
    ow: ['Outline width', 0, 14, 1, (v) => v + 'px'],
    offset: ['Timing nudge (+ = lyrics earlier)', -1, 1.5, 0.02, (v) => (v > 0 ? '+' : '') + v.toFixed(2) + 's'],
    maxHold: ['Longest a line stays up', 3, 30, 0.5, (v) => v + 's'],
    logoSize: ['Logo size', 3, 25, 1, (v) => v + '%'],
    logoOpacity: ['Logo opacity', 10, 100, 5, (v) => v + '%'],
    vzBars: ['Spectrum bars', 16, 96, 1, (v) => String(v)],
    vzGlow: ['Glow', 0, 40, 1, (v) => String(v)],
    vzRadius: ['Corner roundness', 0, 48, 1, (v) => String(v)],
    vzDots: ['How many', 0, 150, 5, (v) => String(v)],
    vzPartSize: ['Size', 30, 300, 5, (v) => v + '%'],
    vzPartSpeed: ['Speed', 0, 300, 5, (v) => v + '%'],
    vzEnergy: ['Energy', 0, 200, 5, (v) => (v === 0 ? 'Almost still' : v < 60 ? 'Calm' : v < 90 ? 'Easy' : v <= 110 ? 'Normal' : v < 160 ? 'Lively' : 'Wild') + ' \u00b7 ' + v + '%'],
    vzSung: ['Size of the line being sung', 50, 150, 5, (v) => v + '%'],
    vzBounce: ['Bounce', 0, 100, 5, (v) => v + '%'],
    vzBackAmt: ['Backdrop strength', 10, 100, 5, (v) => v + '%'],
    vzFloor: ['Floor bars', 0, 100, 5, (v) => v + '%']
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const easeOut = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
  const easeBack = (p) => { const c = 1.7; p = clamp(p, 0, 1) - 1; return 1 + (c + 1) * p * p * p + c * p * p; };
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function fmtT(s) { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }
  function fmtS(s) { s = Math.floor(Math.max(0, s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function parseT(v) { v = String(v || '').trim(); if (!v) return null; if (v.indexOf(':') >= 0) { const a = v.split(':'); const n = (+a[0]) * 60 + parseFloat(a[1]); return isNaN(n) ? null : n; } const n = parseFloat(v); return isNaN(n) ? null : n; }
  // Dropbox share link -> direct, browser-readable file (dl.dropboxusercontent.com sends CORS headers; www.dropbox.com doesn't)
  function dbx(u) {
    u = (u || '').trim(); if (!u) return '';
    try {
      const x = new URL(u);
      if (/(^|\.)dropbox\.com$/i.test(x.hostname)) x.hostname = 'dl.dropboxusercontent.com';
      if (/dropboxusercontent\.com$/i.test(x.hostname)) { x.searchParams.delete('dl'); x.searchParams.set('raw', '1'); }
      return x.toString();
    } catch (e) { return u; }
  }
  function nameOf(u) { try { return decodeURIComponent(new URL(u).pathname.split('/').pop()) || u; } catch (e) { return u; } }
  function kindOf(n) { return /\.(mp4|mov|webm|m4v)$/i.test(n || '') ? 'video' : 'image'; }

  // ---------- state ----------
  const S = {
    songs: null, song: null, lines: [], total: 0, cfg: clone(DEF), bg: { '16': [], '9': [] }, end: { '16': null, '9': null }, logo: { '16': null, '9': null }, cover: { '16': null, '9': null }, flat: null, sheet: '', preOff: null, sq: null, lay: {}, auto: null,
    fmt: '16', move: 'all', pick: -1, shown: -1, dir: null, dirFiles: [], lyricsOn: true, out: '16', rec: null, dirty: false,
    hits: [], block: null, drag: null, seeking: false, audioName: '', ev: [], sel: null, tsDirty: false, tsHist: [], hooks: []
  };
  const audio = new Audio(); audio.crossOrigin = 'anonymous'; audio.preload = 'auto';
  let AC = null, monGain = null, mdest = null, ana = null, cv = null, cx = null, built = false;

  // ---------- timestamps -> lyric lines ----------
  // file format: "M:SS.s<TAB>text" per line; [brackets] are section markers / [gap]s that end the caption before them
  let _uid = 0;
  const isMarker = (tx) => /^\[.*\]$/.test(tx);
  function parseEvents(text) {
    const ev = [];
    text.split(/\r?\n/).forEach((ln) => {
      const m = ln.match(/^\s*(\d+):(\d{2}(?:\.\d+)?)\s+(.+)$/); if (!m) return;
      const tx = m[3].trim();
      ev.push({ id: ++_uid, t: +m[1] * 60 + parseFloat(m[2]), text: tx, marker: isMarker(tx) });
    });
    return ev.sort((a, b) => a.t - b.t);
  }
  function buildLines(text) { return deriveLines(parseEvents(text)); }
  // ---- when each word is really sung (data/lyrics/<song>-words.json, from the aligner), matched to the lines by the words
  // themselves, so splitting, merging, nudging or fixing a line keeps its real word times.
  const wkey = (w) => String(w || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}']/gu, '');
  function flatWords(js) { const f = []; ((js && js.lines) || []).forEach((L) => (L.words || []).forEach((w) => { const k = wkey(w[0]); if (k) f.push({ k: k, t: +w[1], e: +w[2], w: w, L: L }); })); return f.length ? f : null; }
  function wordRun(toks, t, flat) { // the stretch of timed words that is this line, or null
    const ks = toks.map(wkey), n = ks.length; if (!flat || !n) return null;
    let best = null;
    for (let i = 0; i + n <= flat.length; i++) {
      const away = Math.abs(flat[i].t - t); if (away > 6) continue;
      let hit = 0; for (let j = 0; j < n; j++) if (flat[i + j].k === ks[j] || !ks[j]) hit++;
      if (hit < Math.max(1, Math.ceil(n * 0.7))) continue;
      const sc = away + (n - hit) * 1.5; if (!best || sc < best.sc) best = { sc: sc, i: i };
    }
    return best ? flat.slice(best.i, best.i + n) : null;
  }
  function wordTimes(toks, t, flat) { // -> [{t,e}] for each word, or null when this line isn't in the aligner's list
    const run = wordRun(toks, t, flat); if (!run) return null; const off = t - run[0].t, sh = Math.abs(off) > 0.6 ? off : 0; // a big move is a re-time: the words come along
    return run.map((w, j) => ({ t: j ? Math.max(t, w.t + sh) : t, e: Math.max(t, w.e + sh) }));
  }
  function deriveLines(ev, flat) {
    flat = flat === undefined ? S.flat : flat;
    ev = ev.slice().sort((a, b) => a.t - b.t);
    const seen = {}, out = [];
    ev.forEach((e, i) => {
      if (e.marker) return;
      const text = Z.cleanLine(e.text); if (!text) return; // drop [performance notes] left inside a lyric line
      const nx = ev.slice(i + 1).find((x) => x.t > e.t);
      const end = nx ? nx.t : e.t + 6;
      seen[e.text] = (seen[e.text] || 0) + 1;
      const toks = text.split(/\s+/).filter(Boolean);
      const real = toks.filter((w) => w !== '/' && w !== '|').length || 1;
      const gap = Math.min(((end - e.t) * 0.7) / real, 0.32);
      const wt = wordTimes(toks.filter((w) => w !== '/' && w !== '|'), e.t, flat);
      let k = 0;
      const words = toks.map((w) => { if (w === '/' || w === '|') return { br: true }; const j = k++; return { w: w, at: wt ? Math.min(wt[j].t, Math.max(e.t, end - 0.1)) : e.t + j * gap }; });
      out.push({ key: e.text + '#' + seen[e.text], evId: e.id, start: e.t, end: end, text: text, words: words, sung: wt ? Math.min(end, wt[wt.length - 1].e) : null });
    });
    return out;
  }
  function lineAt(t) {
    let idx = -1;
    for (let i = 0; i < S.lines.length; i++) { if (S.lines[i].start <= t) idx = i; else break; }
    if (idx < 0) return -1;
    const L = S.lines[idx];
    return t < visEnd(L) ? idx : -1;
  }
  // a lyric cut into pieces that sit in different spots. It is still one line: linePos[key].p = [{ i: first word, x, y, r: slant, s: size }], kept per shape like every other position
  function piecesOf(L, c) { const q = L && ((c || S.cfg).linePos[L.key] || {}).p, a = q && q.filter((k) => k.i < L.words.length); return a && a.length > 1 ? a : null; }
  function visEnd(L) { const v = L.start + S.cfg.maxHold; return Math.min(L.end, piecesOf(L) && L.sung ? Math.max(v, L.sung + 0.4) : v); } // pieces wait for the last word, however long the line is

  // ---------- backgrounds ----------
  function snapThumb(el) {
    try {
      const iw = el.videoWidth || el.naturalWidth, ih = el.videoHeight || el.naturalHeight; if (!iw) return '';
      const c = document.createElement('canvas'); c.width = 88; c.height = 88;
      const s = Math.max(88 / iw, 88 / ih); c.getContext('2d').drawImage(el, (88 - iw * s) / 2, (88 - ih * s) / 2, iw * s, ih * s);
      return c.toDataURL('image/jpeg', 0.7);
    } catch (e) { return ''; }
  }
  function mount(it) {
    if (!it.url || (it.el && it.el._u === it.url)) return;
    it.ready = false; it.err = false;
    if (it.kind === 'video') {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
      v.onloadeddata = () => { it.ready = true; it.thumb = snapThumb(v); renderBg(); renderEnd(); };
      v.onerror = () => { it.err = true; renderBg(); renderEnd(); };
      v.src = it.url; v._u = it.url; it.el = v;
    } else {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { it.ready = true; it.thumb = snapThumb(im); renderBg(); renderEnd(); storyNote(); };
      im.onerror = () => { it.err = true; renderBg(); renderEnd(); storyNote(); };
      im.src = it.url; im._u = it.url; it.el = im;
    }
  }
  function itemFrom(x) {
    const it = { name: x.name || nameOf(x.src || ''), src: x.src || null, kind: x.kind || kindOf(x.name || nameOf(x.src || '')), start: x.start == null ? null : +x.start, trimIn: x.trimIn ? +x.trimIn : 0, url: x.src ? dbx(x.src) : null, sec: x.sec || null, orig: x.orig || null, file: x.file || null };
    if (!it.src && it.file) fetchKept(it);
    mount(it); return it;
  }
  // Files picked from this computer are kept with the saved video (branch "video-files", named by their own fingerprint, so
  // the same picture is only ever stored once). That's what lets a video be reopened months later, on any computer.
  const KEEP = 'video-files', KEEP_MAX = 40 * 1048576;
  const MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/mp4', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
  const extOf = (n) => (String(n).match(/\.([a-z0-9]+)$/i) || ['', 'jpg'])[1].toLowerCase();
  async function fetchKept(it) {
    it.getting = true;
    try {
      const f = await B().gh(P('git/blobs/' + it.file.sha).replace('/contents/', '/')); if (it.url) return;
      const blob = await (await fetch('data:' + (MIME[extOf(it.name)] || 'image/jpeg') + ';base64,' + f.content.replace(/\s/g, ''))).blob(); if (it.url) return;
      it.url = URL.createObjectURL(blob); mount(it);
    } catch (e) { /* shows as "re-pick" */ } finally { it.getting = false; renderBg(); renderEnd(); renderLogo(); storyNote(); }
  }
  async function keepFile(it) { // -> true when it's stored
    if (it.src || it.file || !it.url) return true;
    const blob = await (await fetch(it.url)).blob(); if (blob.size > KEEP_MAX) return false;
    const head = new TextEncoder().encode('blob ' + blob.size + '\0'), all = new Uint8Array(head.length + blob.size); all.set(head); all.set(new Uint8Array(await blob.arrayBuffer()), head.length);
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', all))).map((x) => x.toString(16).padStart(2, '0')).join('');
    const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = () => rej(new Error('could not read ' + it.name)); fr.readAsDataURL(blob); });
    for (let k = 0; ; k++) {
      try { await B().gh(P('files/' + sha + '.' + extOf(it.name)), { method: 'PUT', body: { message: 'Video file: ' + it.name, content: b64, branch: KEEP } }); break; }
      catch (e) { if (/sha/i.test(e.message) && /supplied|match/i.test(e.message)) break; if (k >= 2) throw e; await wait(1500 * (k + 1)); } // "sha wasn't supplied" = already stored
    }
    it.file = { sha: sha, size: blob.size }; return true;
  }
  const pickNote = (it) => (it.getting ? ' <span class="mv-dim">(loading\u2026)</span>' : ' <span class="mv-warn">(re-pick)</span>');

  // ---------- song sections, straight from the [Verse] / [Chorus] tags on the lyric sheet ----------
  // The tags have no times, so the sheet's words are lined up with the timed words and each section starts where its first word is sung.
  const SEC_WORD = /\b(pre[\s-]?chorus|post[\s-]?chorus|chorus|verse|bridge|intro|outro|hook|refrain|solo|instrumental|interlude|breakdown|break|drop|coda|ending|vamp)\b/i;
  function sheetSections(sheet, lines) {
    const A = [], secs = [];
    String(sheet || '').split(/\r?\n/).forEach((ln) => {
      const m = ln.match(/^\s*\[([^\]]+)\]/);
      if (m) { const nm = m[1].split(/[:|,(\u2013\u2014]|\s-\s/)[0].trim(); if (SEC_WORD.test(nm) && nm.length < 32) secs.push({ name: nm, a: A.length }); }
      ln.replace(/\[[^\]]*\]/g, ' ').split(/\s+/).forEach((w) => { const k = wkey(w); if (k) A.push(k); });
    });
    if (!secs.length || !lines.length) return [];
    const E = []; lines.forEach((L) => L.words.forEach((w) => { if (!w.br && wkey(w.w)) E.push({ k: wkey(w.w), t: w.at }); }));
    const n = A.length, m = E.length, at = new Array(n).fill(null); if (!m) return [];
    // best overall match; skipping a long stretch costs about the same as a short one, so a verse Suno left out stays one clean hole
    const W = m + 1, M = new Float32Array((n + 1) * W), X = new Float32Array((n + 1) * W), Y = new Float32Array((n + 1) * W), OPEN = -4, EXT = -0.02;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const c = i * W + j, d = c - W - 1; M[c] = Math.max(M[d], X[d], Y[d]) + (A[i - 1] === E[j - 1].k ? 2 : -1.5);
      X[c] = Math.max(M[c - W] + OPEN, X[c - W] + EXT, Y[c - W] + OPEN); Y[c] = Math.max(M[c - 1] + OPEN, Y[c - 1] + EXT, X[c - 1] + OPEN);
    }
    let bi = n, bj = m, top = -1e9; const best = (c) => Math.max(M[c], X[c], Y[c]);
    for (let j = 0; j <= m; j++) if (best(n * W + j) > top) { top = best(n * W + j); bi = n; bj = j; }
    for (let i = 0; i <= n; i++) if (best(i * W + m) > top) { top = best(i * W + m); bi = i; bj = m; }
    for (let i = bi, j = bj, st = null; i > 0 && j > 0;) {
      const c = i * W + j; if (!st) st = M[c] >= X[c] && M[c] >= Y[c] ? 'M' : X[c] >= Y[c] ? 'X' : 'Y';
      if (st === 'M') { if (A[i - 1] === E[j - 1].k) at[i - 1] = E[j - 1].t; i--; j--; st = null; }
      else if (st === 'X') { const v = X[c]; st = Math.abs(v - (X[c - W] + EXT)) < 1e-3 ? 'X' : Math.abs(v - (M[c - W] + OPEN)) < 1e-3 ? 'M' : 'Y'; i--; }
      else { const v = Y[c]; st = Math.abs(v - (Y[c - 1] + EXT)) < 1e-3 ? 'Y' : Math.abs(v - (M[c - 1] + OPEN)) < 1e-3 ? 'M' : 'X'; j--; }
    }
    const out = [], sungBy = (t) => { let e = t; lines.forEach((L) => { if (L.start <= t + 0.01) e = Math.max(t, L.sung != null ? L.sung : t); }); return e; };
    secs.forEach((q, k) => {
      const z = k + 1 < secs.length ? secs[k + 1].a : n; let prev = null, next = null, s;
      for (let i = q.a - 1; i >= 0; i--) if (at[i] != null) { prev = at[i]; break; }
      if (z > q.a) {
        let hit = 0, first = -1; for (let i = q.a; i < z; i++) if (at[i] != null) { hit++; if (first < 0) first = i; }
        if (hit < (z - q.a) * 0.4) return; // on the sheet, never sung
        s = at[first] - 0.3; if (prev != null) s = Math.max(s, prev + 0.2);
      } else { // nothing sung in it: an intro, a solo, an outro
        for (let i = z; i < n; i++) if (at[i] != null) { next = at[i]; break; }
        if (prev == null) s = 0; else { s = sungBy(prev) + 0.5; if (next != null && next - s < 2.5) return; }
      }
      s = Math.max(0, Math.round(s * 10) / 10); if (out.length && s <= out[out.length - 1].s + 0.3) out.pop(); out.push({ name: q.name, s: s });
    });
    return out;
  }
  let secC = {};
  function sectionsOf() { // tags typed into the lyric list win; the sheet fills in the rest
    if (secC.lines === S.lines && secC.sheet === S.sheet && secC.total === hkTotal() && secC.n === S.ev.length) return secC.out;
    const mk = S.ev.filter((e) => e.marker && !/^\[(gap|start|end)\]$/i.test(e.text)).map((e) => ({ name: e.text.replace(/^\[|\]$/g, '').trim(), s: e.t, own: true }));
    let sh = []; try { sh = sheetSections(S.sheet, S.lines); } catch (e) { console.warn('sections', e); }
    const all = mk.concat(sh.filter((x) => !mk.some((y) => Math.abs(y.s - x.s) < 2.5))).sort((a, b) => a.s - b.s), seen = {};
    all.forEach((x, i) => { x.e = i + 1 < all.length ? all[i + 1].s : hkTotal(); const k = x.name.toLowerCase(); seen[k] = (seen[k] || 0) + 1; x.id = k + '#' + seen[k]; x.kind = secKind(x.name); });
    secC = { lines: S.lines, sheet: S.sheet, total: hkTotal(), n: S.ev.length, out: all }; return all;
  }
  const KIND = { chorus: 'chorus', verse: 'verse', bridge: 'bridge', pre: 'pre-chorus', post: 'post-chorus', inst: 'solo / instrumental' };
  // when a background is tied to a section ("chorus#2") or to a kind ("k:chorus" = every chorus)
  const secSpans = (id) => sectionsOf().filter((x) => (id.slice(0, 2) === 'k:' ? x.kind === id.slice(2) : x.id === id));
  const secOff = () => (S.preOff != null ? S.preOff : S.rec ? (S.rec.intro || 0) - (S.rec.from || 0) : (S.cfg.introHold || 0));
  // backgrounds tied to sections play over the others: the rest fill in wherever no section claims the screen
  function segsFor(list, total) {
    const spans = [], off = secOff(); if (total) list.forEach((b) => { if (b.sec) secSpans(b.sec).forEach((x) => { const a = clamp(x.s + off, 0, total), z = clamp(x.e + off, 0, total); if (z > a) spans.push({ s: a, e: z, b: b }); }); });
    if (!spans.length) return baseSegs(list, total);
    const base = baseSegs(list.filter((b) => !b.sec), total), cuts = Array.from(new Set([0, total].concat.apply([0, total], spans.concat(base).map((g) => [g.s, g.e])))).sort((a, b) => a - b), out = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const mid = (cuts[i] + cuts[i + 1]) / 2, on = (g) => g.s <= mid && g.e > mid, sp = spans.filter(on), g = sp[sp.length - 1] || base.find(on), b = g ? g.b : null, z = out[out.length - 1];
      if (z && (!b || z.b === b)) z.e = cuts[i + 1]; else if (z && !z.b) { z.b = b; z.e = cuts[i + 1]; } else out.push({ s: cuts[i], e: cuts[i + 1], b: b });
    }
    return out.filter((g) => g.b);
  }
  function allItems() { return [].concat(S.bg['16'], S.bg['9'], [S.cover['16'], S.cover['9'], S.end['16'], S.end['9'], S.logo['16'], S.logo['9'], S.sq].filter(Boolean)); }
  // manual start times are pins; blanks spread evenly between them (same rule the old FFmpeg renderer used)
  function baseSegs(list, total) {
    const n = list.length; if (!n || !total) return [];
    const st = list.map((b) => (b.start == null ? null : +b.start));
    if (st.every((s) => s == null)) return list.map((b, i) => ({ s: i * total / n, e: (i + 1) * total / n, b: b }));
    if (st[0] == null) st[0] = 0;
    for (let i = 0; i < n;) {
      if (st[i] != null) { i++; continue; }
      let j = i; while (j < n && st[j] == null) j++;
      const a = st[i - 1], z = j < n ? st[j] : total, step = (z - a) / (j - i + 1);
      for (let k = i; k < j; k++) st[k] = a + step * (k - i + 1);
      i = j;
    }
    const segs = list.map((b, i) => ({ s: clamp(st[i], 0, total), b: b })).sort((a, b) => a.s - b.s);
    segs.forEach((g, i) => { g.e = i + 1 < segs.length ? segs[i + 1].s : total; });
    return segs;
  }
  function coverDraw(ctx, el, W, H, alpha, zoom) {
    const iw = el.videoWidth || el.naturalWidth, ih = el.videoHeight || el.naturalHeight;
    if (!iw || !ih || alpha <= 0) return;
    const sc = Math.max(W / iw, H / ih) * (zoom || 1), dw = iw * sc, dh = ih * sc;
    ctx.globalAlpha = alpha; ctx.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); ctx.globalAlpha = 1;
  }
  function drawSeg(ctx, g, W, H, alpha, t, idx) {
    const b = g.b; if (!b.el || !b.ready) return;
    let z = 1;
    if (b.kind === 'image' && S.cfg.kenburns && !layOf(W > H ? '16' : '9').box) { // lyrics in a box sit on something in the picture, so the picture has to hold still
      const p = clamp((t - g.s) / Math.max(1, g.e - g.s), 0, 1);
      z = idx % 2 === 0 ? 1 + 0.08 * p : 1.08 - 0.08 * p;
      const o = storyTimes(); // the art doesn't zoom, so the background starts and ends unzoomed too: then only the title dissolves, not the whole picture
      if (o) {
        const h = S.cfg.introHold || 0, a = (o.out1 != null ? o.out1 : o.t0) + h, e = o.back0 + h, head = g.s <= a && g.e > a, tail = g.s < e && g.e >= e, q = clamp((t - a) / Math.max(1, e - a), 0, 1);
        if (head && tail) z = 1 + 0.08 * Math.sin(Math.PI * q); else if (head) z = 1 + 0.08 * clamp((t - a) / Math.max(1, g.e - a), 0, 1); else if (tail) z = 1.08 - 0.08 * clamp((t - g.s) / Math.max(1, e - g.s), 0, 1);
      }
    }
    coverDraw(ctx, b.el, W, H, alpha, z);
  }
  function drawBackground(ctx, fmt, t, W, H, totalOverride) {
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const total = totalOverride != null ? totalOverride : S.total;
    const sg = segsFor(S.bg[fmt], total); if (!sg.length) return;
    const xf = S.cfg.crossfade;
    for (let k = 1; k < sg.length && xf > 0; k++) {
      const bk = sg[k].s;
      if (t >= bk - xf / 2 && t < bk + xf / 2) {
        const p = (t - (bk - xf / 2)) / xf;
        if (S.cfg.transition === 'fade') {
          if (p < 0.5) drawSeg(ctx, sg[k - 1], W, H, 1 - p * 2, t, k - 1); else drawSeg(ctx, sg[k], W, H, p * 2 - 1, t, k);
        } else { drawSeg(ctx, sg[k - 1], W, H, 1, t, k - 1); drawSeg(ctx, sg[k], W, H, p, t, k); }
        return;
      }
    }
    let i = 0; for (let k = 0; k < sg.length; k++) if (sg[k].s <= t) i = k;
    drawSeg(ctx, sg[i], W, H, 1, t, i);
  }
  function drawEnd(ctx, fmt, t, W, H) {
    if (S.rec && !S.rec.full) return; // hooks/clips are their own short video, not the song ending, so no end card
    const ec = S.end[fmt]; if (!ec || !ec.el || !ec.ready || !S.total) return;
    const f = S.cfg.endFade, a = clamp((t - (S.total - f)) / f, 0, 1);
    if (a > 0) coverDraw(ctx, ec.el, W, H, a, 1);
  }
  // ---------- album art first, background under the lyrics, album art back at the end, then the logo ----------
  // Everything is timed off the lyrics: the art is gone just before the first word and back as the last one ends.
  function storyTimes() {
    if (!S.cfg.cv || S.cfg.viz || !S.total || (S.rec && S.rec.names)) return null; // hooks are their own short clips
    const c = S.cfg, L = S.lines, t0 = -(c.introHold || 0), o = { t0: t0 };
    const first = L.length ? L[0].start - (c.offset || 0) : null, z = L.length ? L[L.length - 1] : null;
    if (c.cvGone != null && c.cvGone > t0 + 0.3) { o.out1 = c.cvGone; o.out0 = Math.max(t0, o.out1 - c.cvX); o.fade = Math.min(c.cvIn, (o.out0 - t0) * 0.6); }
    else if (first != null && first - t0 >= 1.2) { // sung right away = no room for an opening
      o.out1 = first - 0.2; o.out0 = Math.max(t0 + (o.out1 - t0) * 0.35, o.out1 - c.cvX);
      o.fade = first - t0 < 5 ? 0 : Math.min(c.cvIn, (o.out0 - t0) * 0.6);
    }
    let last = z ? (z.sung != null ? z.sung + 0.3 : Math.min(z.end, z.start + c.maxHold)) - (c.offset || 0) : S.total - c.cvX - 3;
    if (c.cvBack != null) last = c.cvBack; // set by hand
    last = clamp(last, 0, S.total); o.back0 = last; o.back1 = last + c.cvX;
    const lg = c.cvLogo && okImg2(AUTO.logo) ? c.cvLogoLen : 0;
    o.need = clamp(o.back1 + 2.5 + lg - S.total, 0, 12);                 // extra seconds after the song so the ending isn't rushed
    o.end = S.total + Math.max(c.endHold || 0, o.need); o.logo0 = lg ? o.end - lg : null; o.first = first; o.last = last;
    return o;
  }
  const holdLen = () => { const o = storyTimes(); return Math.max(S.cfg.endHold || 0, o ? o.need : 0); };
  const okImg2 = (i) => (i && (i.naturalWidth || i.width) ? i : null); // the trimmed logo is a canvas, not a picture
  const sqImg = () => elOk(S.sq) || okImg(AUTO.cover); // the 1x1: the catalog's cover unless you put another one in
  const elOk = (it) => (it && it.el && it.ready ? it.el : null);
  const soft = {}; // a blurred, darker copy of the album art: the background when there isn't one
  function softArt(el, W, H) {
    const k = W + 'x' + H + (el.currentSrc || el.src); if (soft[W] && soft[W].k === k) return soft[W].c;
    const c = document.createElement('canvas'); c.width = W / 4; c.height = H / 4; const x = c.getContext('2d');
    x.filter = 'blur(' + Math.round(H / 60) + 'px)'; const m = 1.15, iw = el.naturalWidth || el.videoWidth, ih = el.naturalHeight || el.videoHeight, sc = Math.max(c.width / iw, c.height / ih) * m;
    x.drawImage(el, (c.width - iw * sc) / 2, (c.height - ih * sc) / 2, iw * sc, ih * sc); x.filter = 'none'; x.fillStyle = 'rgba(0,0,0,0.38)'; x.fillRect(0, 0, c.width, c.height);
    soft[W] = { k: k, c: c }; return c;
  }
  function drawCoverArt(ctx, fmt, W, H, a) {
    const own = elOk(S.cover[fmt]); if (a <= 0) return;
    if (own) { // album art is never zoomed or cropped: the title runs right up to the edges
      const iw = own.videoWidth || own.naturalWidth, ih = own.videoHeight || own.naturalHeight, off = (iw / ih) / (W / H);
      if (S.cfg.cvFit === 'fill') return coverDraw(ctx, own, W, H, a, 1);
      ctx.globalAlpha = a; if (Math.abs(off - 1) < 0.04) ctx.drawImage(own, 0, 0, W, H); // a hair off the exact shape: nobody can see it, and nothing is cut
      else { const k = Math.min(W / iw, H / ih); ctx.drawImage(softArt(own, W, H), 0, 0, W, H); ctx.drawImage(own, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k); }
      ctx.globalAlpha = 1; return;
    }
    const sq = sqImg(); if (!sq) return; // no wide or tall version: the square cover, over a soft copy of itself
    ctx.globalAlpha = a; ctx.drawImage(softArt(sq, W, H), 0, 0, W, H);
    const s = Math.min(W, H) * 0.84; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = s * 0.06; ctx.drawImage(sq, (W - s) / 2, (H - s) / 2, s, s); ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawStoryBack(ctx, fmt, W, H) { // nothing under the lyrics yet? use the soft copy
    if (!S.cfg.cv || S.cfg.viz || S.bg[fmt].length) return;
    const el = elOk(S.cover[fmt]) || sqImg(); if (el) { ctx.globalAlpha = 1; ctx.drawImage(softArt(el, W, H), 0, 0, W, H); }
  }
  function drawStory(ctx, fmt, t, bgT, W, H, total) {
    const o = storyTimes(); if (!o) return;
    if (o.out1 != null && t < o.out1) {
      drawCoverArt(ctx, fmt, W, H, clamp((o.out1 - t) / (o.out1 - o.out0), 0, 1));
      if (o.fade > 0 && t < o.t0 + o.fade) { ctx.globalAlpha = 1 - clamp((t - o.t0) / o.fade, 0, 1); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    }
    if (t > o.back0) drawCoverArt(ctx, fmt, W, H, clamp((t - o.back0) / (o.back1 - o.back0), 0, 1));
    if (o.logo0 != null && t > o.logo0) {
      const im = AUTO.logo, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, sc = Math.min(W * (W < H ? 0.75 : 0.42) / iw, H * 0.45 / ih);
      ctx.globalAlpha = clamp(t - o.logo0, 0, 1); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = clamp((t - o.logo0 - 0.6) / 1.2, 0, 1); ctx.drawImage(im, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc); ctx.globalAlpha = 1;
    }
  }
  function storyNote() {
    renderBasics(); const e = $('mvCvNote'); if (!e) return; const o = storyTimes();
    [['mvCvGone', 'cvGone', 'out1'], ['mvCvBack', 'cvBack', 'back0']].forEach(([id, k, t]) => { const i = $(id); if (document.activeElement !== i) i.value = S.cfg[k] != null ? fmtT(S.cfg[k]) : ''; i.placeholder = o && o[t] != null ? fmtT(o[t]) : 'auto'; });
    $('mvCvBox').classList.toggle('hidden', !S.cfg.cv); $('mvCv').checked = !!S.cfg.cv; $('mvCvLogo').checked = !!S.cfg.cvLogo;
    e.textContent = !o ? '' : !S.lines.length ? 'Time the lyrics first and this lines itself up.' : (o.out1 != null ? 'Album art until ' + fmtT(o.out1) : 'Sung right away, so no opening art') + ' \u00b7 lyrics \u00b7 album art back at ' + fmtT(o.back0) + (o.logo0 != null ? ' \u00b7 logo at ' + fmtT(o.logo0) : '') + (o.need > (S.cfg.endHold || 0) ? ' \u00b7 runs ' + o.need.toFixed(1) + 's past the song so the ending has room' : '');
  }
  // ---------- the basics: five files that do 90% of the work ----------
  const SLOTS = [['sq', '1x1 album art'], ['16a', '16x9 album art'], ['9a', '9x16 album art'], ['16b', '16x9 background'], ['9b', '9x16 background']];
  const slotGet = (k) => (k === 'sq' ? S.sq : k.slice(-1) === 'a' ? S.cover[k.slice(0, -1)] : S.bg[k.slice(0, -1)][0] || null);
  const STD = { sq: '1x1-album-art', '16a': '16x9-album-art', '9a': '9x16-album-art', '16b': '16x9-background', '9b': '9x16-background' };
  function slotSet(k, it) {
    if (it) { it.orig = it.orig || it.name; it.name = S.song.id + '-' + STD[k] + '.' + extOf(it.orig); } // everything ends up with the same clean names
    if (k === 'sq') S.sq = it;
    else { const f = k.slice(0, -1); if (k.slice(-1) === 'a') S.cover[f] = it; else if (it) S.bg[f][0] = it; else S.bg[f].shift(); }
    S.dirty = true;
  }
  function offShape(k, it) { // says so when a picture isn't really the shape of its slot
    const e = it.el, q = e.naturalWidth / e.naturalHeight, w = k === 'sq' ? 1 : k.slice(0, -1) === '16' ? 16 / 9 : 9 / 16; if (Math.abs(q / w - 1) < 0.04) return '';
    const n = [[3, 4], [2, 3], [4, 5], [4, 3], [3, 2], [5, 4], [1, 1], [16, 9], [9, 16]].find((x) => Math.abs(x[0] / x[1] / q - 1) < 0.02); return 'really ' + (n ? n.join('x') : e.naturalWidth + ' x ' + e.naturalHeight);
  }
  let basHtml = '';
  function renderBasics() {
    const box = $('mvBasics'); if (!box) return;
    const h = !S.song ? '<div class="mv-dim">Pick a song, then drop its pictures here.</div>' : SLOTS.map(([k, n]) => {
      const it = slotGet(k), f = k.slice(0, -1), auto = k === 'sq' && !it && okImg(AUTO.cover), src = it ? (it.kind === 'video' ? it.thumb : it.url) : auto ? auto.src : '';
      const note = it ? (!it.url && !it.getting ? 'pick it again' : it.err ? 'won\u2019t load' : !it.ready ? 'loading\u2026' : it.kind === 'video' ? 'video' : offShape(k, it)) : auto ? 'from the catalog' : k === 'sq' ? 'none in the catalog' : k.slice(-1) === 'a' ? 'uses the 1x1' : 'uses soft album art';
      return '<div class="mv-slot s' + (k === 'sq' ? '1' : f) + (it || auto ? ' has' : '') + '" data-slot="' + k + '" title="' + esc(it ? it.name + (it.orig && it.orig !== it.name ? ' (was ' + it.orig + ')' : '') + ' \u2014 click to change it' : 'Click to pick, or drop a file here') + '"><div class="mv-spic">' + (src ? '<img src="' + esc(src) + '">' : '<span>+</span>')
        + (it ? '<button class="mv-ib" data-slotx="' + k + '" title="Take it out">&#10005;</button>' : '') + '</div><b>' + n + '</b><i class="' + (/again|won/.test(note) ? 'mv-warn' : '') + '">' + (note || '&#10003;')
        + (k.slice(-1) === 'b' && it && S.cover[f] ? ' <a data-slotswap="' + f + '" title="Got them backwards? Trade the art and the background">swap</a>' : '') + '</i></div>';
    }).join('');
    if (h !== basHtml) { basHtml = h; box.innerHTML = h; }
  }
  const PLAIN = /back\s?ground|[-_ ]bg[-_. ]|no.?text|no.?title|no.?logo|plain|blank|clean|cinemagraph/i, ARTY = /cover|art/i;
  const fromFile = (f) => { const it = { name: f.name, src: null, kind: kindOf(f.name) === 'video' || /^video\//.test(f.type) ? 'video' : 'image', start: null, url: URL.createObjectURL(f) }; mount(it); return it; };
  // how much fine detail a picture has. Same picture with and without a title? The one with the lettering has more.
  function busy(it) {
    try {
      const e = it.el, w = 480, h = Math.max(1, Math.round(w * e.naturalHeight / e.naturalWidth)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(e, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data; let n = 0; for (let i = 4; i < d.length; i += 4) if (i % (w * 4) && Math.abs(d[i] + d[i + 1] + d[i + 2] - d[i - 4] - d[i - 3] - d[i - 2]) > 110) n++; return n;
    } catch (z) { return 0; }
  }
  // sort a pile of pictures into the slots: the shape comes from the picture itself, art or background from the file name
  async function sortIn(items, fillOnly) {
    const song = S.song, put = []; if (!song) { toast('Pick a song first', true); return put; }
    for (let i = 0; i < 100 && items.some((it) => !it.ready && !it.err); i++) await wait(150);
    if (S.song !== song) return put;
    const fresh = {}, isBg = (it) => it.kind === 'video' || PLAIN.test(it.name), rank = (it) => (isBg(it) ? 0 : ARTY.test(it.name) ? 0 : 1);
    items.forEach((it) => { it.busy = it.ready && rank(it) ? busy(it) : 0; });
    items.filter((it) => it.ready).sort((a, b) => rank(a) - rank(b) || b.busy - a.busy).forEach((it) => { // files that say what they are go first, the rest take what's left
      const e = it.el, q = (e.videoWidth || e.naturalWidth) / (e.videoHeight || e.naturalHeight), f = q > 1.15 ? '16' : q < 0.87 ? '9' : null;
      let k = !f ? (it.kind === 'video' ? null : 'sq') : f + (isBg(it) ? 'b' : 'a'); if (!k) return;
      if (f && !isBg(it) && !ARTY.test(it.name) && fresh[k]) k = f + 'b';
      if (fillOnly && (slotGet(k) || k === 'sq')) return;
      if (fresh[k]) { if (k.slice(-1) !== 'b') return; S.bg[f].push(it); } else slotSet(k, it);
      fresh[k] = 1; put.push(it.name);
    });
    items.filter((it) => it.err).forEach((it) => toast('Couldn\u2019t open ' + it.name, true));
    if (put.length) { S.dirty = true; renderBg(); storyNote(); syncControls(); }
    return put;
  }
  async function basicsDrop(files, slot) {
    const list = Array.from(files).filter((f) => /^(image|video)\//.test(f.type) || /\.(png|jpe?g|webp|gif|mp4|mov|webm|m4v)$/i.test(f.name)); if (!list.length) return;
    if (!S.song) return toast('Pick a song first', true);
    if (slot && list.length === 1) { slotSet(slot, fromFile(list[0])); renderBg(); storyNote(); return; }
    const n = await sortIn(list.map(fromFile)); toast(n.length + ' of ' + list.length + ' files in place' + (n.length < list.length ? '' : '. If an art and background are backwards, click swap'));
  }
  function wireBasics() {
    const box = $('mvBasics'), card = $('mvBasCard'), inp = $('mvBasFile'); let slot = null;
    box.onclick = (e) => {
      const x = e.target.closest('[data-slotx]'); if (x) { slotSet(x.dataset.slotx, null); renderBg(); storyNote(); return; }
      const w = e.target.closest('[data-slotswap]'); if (w) { const f = w.dataset.slotswap, a = S.cover[f], b = S.bg[f][0]; b.start = null; b.sec = null; slotSet(f + 'a', b); slotSet(f + 'b', a); renderBg(); storyNote(); return; }
      const t = e.target.closest('[data-slot]'); if (t) { slot = t.dataset.slot; inp.multiple = false; inp.click(); }
    };
    $('mvBasCopy').onclick = async () => {
      const L = S.song ? SLOTS.map((x) => slotGet(x[0])).filter((it) => it && it.url) : []; if (!L.length) return toast('No pictures in the slots yet', true);
      try { for (const it of L) { await saveBlob(await (await fetch(it.url)).blob(), it.name); await wait(250); } toast(L.length + ' named copies saved to ' + (S.dir ? 'the song folder' : 'Downloads')); } catch (e) { toast('Couldn\u2019t save copies: ' + e.message, true); }
    };
    $('mvBasAll').onclick = () => { slot = null; inp.multiple = true; inp.click(); };
    inp.onchange = () => { const f = Array.from(inp.files); inp.value = ''; basicsDrop(f, slot); };
    $('mvBasLink').onchange = async function () {
      const v = this.value.trim(); if (!v) return; this.value = ''; if (/dropbox\.com\/scl\/fo\//i.test(v)) return toast('That\u2019s a Dropbox FOLDER link \u2014 right-click the file itself and copy its link', true);
      const n = await sortIn([itemFrom({ src: v })]); if (n.length) toast('In place: ' + n[0]);
    };
    card.ondragover = (e) => { e.preventDefault(); card.classList.add('drag'); }; card.ondragleave = (e) => { if (!card.contains(e.relatedTarget)) card.classList.remove('drag'); };
    card.ondrop = (e) => { e.preventDefault(); card.classList.remove('drag'); const t = e.target.closest('[data-slot]'); basicsDrop(e.dataTransfer.files, t && t.dataset.slot); };
  }
  // pick the song's folder and the pictures land where they belong, going by their file names
  async function folderFill() {
    if (!S.song || S.looksMode) return;
    const all = S.dirFiles.filter((x) => !AUDIO_EXT.test(x.name)), shaped = all.filter((x) => /(16|9)\s?[x-]\s?(16|9)|3\s?x\s?4|2\s?x\s?3|wide|landscape|tall|portrait|vertical/i.test(x.name)), pick = shaped.length ? shaped : all.length <= 8 ? all : [];
    const have = new Set([].concat.apply([], allItems().map((x) => [x.name, x.orig]))), items = []; for (const x of pick.slice(0, 12)) if (!have.has(x.name)) items.push(fromFile(await x.get()));
    if (!items.length) return; const got = await sortIn(items, true); if (got.length) toast('Put in place from the folder: ' + got.join(', '));
  }
  // covers a corner watermark (e.g. Gemini) with the artist's own logo, drawn on every frame, same spot throughout
  function drawLogo(ctx, fmt, W, H) {
    const lg = S.logo[fmt]; if (!lg || !lg.el || !lg.ready) return;
    const iw = lg.el.naturalWidth || lg.el.videoWidth, ih = lg.el.naturalHeight || lg.el.videoHeight;
    if (!iw || !ih) return;
    const margin = 0.03 * W, dw = (S.cfg.logoSize / 100) * W, dh = dw * (ih / iw);
    const pos = S.cfg.logoPos || 'br';
    const x = pos.indexOf('l') >= 0 ? margin : W - margin - dw;
    const y = pos.indexOf('t') >= 0 ? margin : H - margin - dh;
    ctx.globalAlpha = (S.cfg.logoOpacity != null ? S.cfg.logoOpacity : 100) / 100;
    ctx.drawImage(lg.el, x, y, dw, dh);
    ctx.globalAlpha = 1;
  }
  // keep every video layer playing at the right spot (loops if the clip is shorter than its slot)
  function syncVideos(fmts, t, playing, totalOverride) {
    const want = new Map(), xf = S.cfg.crossfade, total = totalOverride != null ? totalOverride : S.total;
    const seeking = [];
    fmts.forEach((f) => {
      const singleSpan = S.bg[f].length === 1; // one video covering the whole song: hold its last frame instead of looping
      segsFor(S.bg[f], total).forEach((g) => { if (g.b.kind === 'video' && t >= g.s - xf && t < g.e + xf) want.set(g.b, Object.assign({ single: singleSpan }, g)); });
      const ec = S.end[f];
      if (ec && ec.kind === 'video' && S.total && t >= S.total - S.cfg.endFade - 1) want.set(ec, { s: S.total - S.cfg.endFade, single: false });
    });
    allItems().forEach((b) => {
      if (b.kind !== 'video' || !b.el || !b.ready) return;
      const v = b.el, g = want.get(b);
      if (!g) { if (!v.paused) v.pause(); return; }
      const d = v.duration || 0; if (!d) return;
      v.loop = !g.single;
      const trimIn = g.single ? (b.trimIn || 0) : 0;
      const raw = trimIn + Math.max(0, t - g.s);
      const holdEnd = Math.max(0, d - 1 / 30);
      const atHoldEnd = g.single && raw >= holdEnd;
      const lt = g.single ? Math.min(raw, holdEnd) : (raw % d);
      const diff = Math.abs(v.currentTime - lt);
      if (playing) {
        if (v.paused && !atHoldEnd) v.play().catch(() => { });
        if (atHoldEnd) { if (diff > 0.05) { v.currentTime = lt; seeking.push(v); } }
        else if (diff > 0.35 && diff < d - 0.35) { v.currentTime = lt; seeking.push(v); }
      } else {
        if (!v.paused) v.pause();
        if (diff > 0.04) { v.currentTime = lt; seeking.push(v); }
      }
    });
    return seeking;
  }

  // ---------- lyrics ----------
  function fontStr(px, font, weight) { return (weight || fontWeight()) + ' ' + px.toFixed(1) + 'px "' + (font || S.cfg.font) + '", sans-serif'; }
  function setSpacing(ctx, px, font) { if ('letterSpacing' in ctx) ctx.letterSpacing = (TIGHT.indexOf(font || S.cfg.font) >= 0 ? px * 0.02 : 0).toFixed(1) + 'px'; }
  function drawLyrics(ctx, t, W, H, record) {
    const idx = lineAt(t);
    if (record) { S.hits = []; S.block = null; S.blocks = []; S.shown = idx; }
    if (idx < 0) return;
    const c = S.cfg, L = S.lines[idx], vis = visEnd(L), pcs = piecesOf(L);
    const ov = c.lineStyle[L.key] || {};
    const { family: lFamily, style: lStyle } = splitAnim(ov.anim != null ? ov.anim : c.anim);
    const lFont = ov.font != null ? ov.font : c.font;
    const lBold = ov.bold != null ? ov.bold : c.bold;
    const lUpper = ov.upper != null ? ov.upper : c.upper;
    const lText = ov.text != null ? ov.text : c.text;
    const lHi = ov.hi != null ? ov.hi : c.hi;
    const lOut = ov.out != null ? ov.out : c.out;
    const lOw = ov.ow != null ? ov.ow : c.ow;
    const lWeight = lBold == null ? (HEAVY.indexOf(lFont) >= 0 ? 800 : 400) : (lBold ? 700 : 400);
    const la = clamp((t - L.start) / 0.12, 0, 1) * clamp((vis - t) / 0.12, 0, 1);
    if (pcs) pcs.forEach((q, n) => part(q, n, q.i, n + 1 < pcs.length ? pcs[n + 1].i : L.words.length)); else part(null, 0, 0, L.words.length);
    setSpacing(ctx, 0);
    function part(pc, pn, w0, w1) {
    const boxed = c.box && !pc, pct = pc && pc.s != null ? pc.s : c.lineSize[L.key] != null ? c.lineSize[L.key] : boxed ? c.boxMax : c.size, u = H / 1080;
    const from = pc && pn ? (L.words.slice(w0, w1).find((w) => !w.br) || { at: L.start }).at : L.start; // a later piece shows up when it is sung
    const BW = c.boxW / 100 * W, BH = c.boxH / 100 * H, maxW = boxed ? BW : W * 0.94;
    let gapX, items, rows, bw, bh;
    const setRows = (fs) => {
    gapX = fs * 0.24; items = []; rows = [];
    L.words.forEach((w, i) => {
      if (i < w0 || i >= w1) return;
      if (w.br) { items.push({ br: true }); return; }
      const st = !!c.stress[L.key + ':' + i], wfs = st ? fs * c.stressSize : fs, txt = lUpper ? w.w.toUpperCase() : w.w;
      ctx.font = fontStr(wfs, lFont, lWeight); setSpacing(ctx, wfs, lFont);
      items.push({ i: i, txt: txt, at: w.at, st: st, fs: wfs, w: ctx.measureText(txt).width });
    });
    let row = [], rw = 0;
    const push = () => { if (row.length) rows.push({ it: row, w: rw }); row = []; rw = 0; };
    items.forEach((it) => {
      if (it.br) { push(); return; }
      if (c.ori === 'v') { if (row.length >= c.vRows) push(); }
      else if (row.length && rw + gapX + it.w > maxW) push();
      rw += (row.length ? gapX : 0) + it.w; row.push(it);
    });
    push();
    if (!rows.length) return;
    rows.forEach((r) => { r.h = Math.max.apply(null, r.it.map((x) => x.fs)) * 1.08; });
    bw = Math.max.apply(null, rows.map((r) => r.w)); bh = rows.reduce((a, r) => a + r.h, 0);
    };
    let fs = pct / 100 * H; setRows(fs);
    if (!rows.length) return;
    if (boxed) for (let k = 0; k < 60 && (bw > BW || bh > BH); k++) { fs *= 0.95; setRows(fs); } // biggest size that fits, wrapping as it goes
    const p = pc || c.linePos[L.key] || { x: c.posX, y: c.posY }, tilt = (p.r != null ? p.r : c.tilt) || 0, edge = Math.min(W * 0.03, (W - bw) / 2);
    const px = pc ? clamp(p.x / 100 * W, edge + bw / 2, W - edge - bw / 2) : p.x / 100 * W, ay = pc ? clamp(p.y / 100 * H, bh / 2 + H * 0.02, H * 0.98 - bh / 2) : p.y / 100 * H, ax = pc ? px : !c.box || c.align === 'center' ? px : px + (c.align === 'left' ? -BW / 2 : BW / 2);
    ctx.save(); if (tilt) { ctx.translate(px, ay); ctx.rotate(tilt * Math.PI / 180); ctx.translate(-px, -ay); }
    const bx = pc ? px - bw / 2 : c.align === 'left' ? ax : c.align === 'right' ? ax - bw : ax - bw / 2, by = ay - bh / 2;
    if (record) { const bk = { x: bx, y: by, w: bw, h: bh, key: L.key, idx: idx, pn: pc ? pn : null, cx: px, cy: ay, a: tilt * Math.PI / 180 }; S.blocks.push(bk); if (!S.block) S.block = bk; }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    let y = by;
    rows.forEach((r) => {
      let x = c.align === 'left' ? bx : c.align === 'right' ? bx + bw - r.w : bx + (bw - r.w) / 2;
      const cy = y + r.h / 2;
      r.it.forEach((it) => {
        const e = lFamily === 'word' ? (t - it.at) : (t - from);
        let op = 1, sc = 1, dx = 0, dy = 0, blur = 0;
        let col = it.st ? lHi : lText;
        if (lFamily === 'karaoke') col = (t >= it.at) ? lHi : lText;
        if (lStyle === 'pop') { op = clamp(e / 0.15, 0, 1); const q = easeBack(e / 0.22); dy = 14 * u * (1 - q); sc = 0.6 + 0.4 * q; }
        else if (lStyle === 'floatup') { op = clamp(e / 0.3, 0, 1); const q = easeOut(e / 0.55); dy = 36 * u * (1 - q); sc = 0.94 + 0.06 * q; }
        else if (lStyle === 'slidein') { op = clamp(e / 0.2, 0, 1); dx = -42 * u * (1 - easeOut(e / 0.34)); }
        else if (lStyle === 'dissolve') { const q = clamp(e / 0.4, 0, 1); op = q; blur = 14 * u * (1 - q); }
        else if (lStyle === 'drift') { const q = easeOut(clamp(e / 0.9, 0, 1)); op = clamp(e / 0.55, 0, 1); dy = 50 * u * (1 - q); blur = 8 * u * (1 - q); }
        if (lFamily === 'word' && it.st && e >= 0 && e < 0.4) sc *= 1.35 - 0.35 * easeOut(e / 0.4);
        if (record) S.hits.push({ x: x, y: cy - r.h / 2, w: it.w, h: r.h, key: L.key + ':' + it.i, pn: pc ? pn : null });
        const a = op * la;
        if (a > 0.001) {
          ctx.save();
          ctx.translate(x + it.w / 2 + dx, cy + dy); ctx.scale(sc, sc);
          ctx.globalAlpha = a; ctx.font = fontStr(it.fs, lFont, lWeight); setSpacing(ctx, it.fs, lFont);
          if (blur > 0.1) ctx.filter = 'blur(' + blur.toFixed(1) + 'px)';
          if (lOw > 0) {
            ctx.lineWidth = it.fs * 0.09 * (lOw / 6) * 2; ctx.strokeStyle = lOut;
            ctx.shadowColor = lOut; ctx.shadowBlur = it.fs * 0.06 * (lOw / 6);
            ctx.strokeText(it.txt, -it.w / 2, 0); ctx.shadowBlur = 0;
          }
          ctx.fillStyle = col; ctx.fillText(it.txt, -it.w / 2, 0);
          ctx.restore();
        }
        x += it.w + gapX;
      });
      y += r.h;
    });
    ctx.restore();
    }
  }
  // ---- the box you drag around on the preview ----
  function boxGeo() { // center, slant and half sizes in full-size pixels; the box only exists on the lyric video, not the visualizer
    const c = S.cfg, [W, Q] = SIZES[S.fmt], k = S.shown >= 0 && S.lines[S.shown] ? S.lines[S.shown].key : null, p = (k && c.linePos[k]) || { x: c.posX, y: c.posY };
    return { on: c.box && !(k && piecesOf(S.lines[S.shown])) && !c.viz && S.lyricsOn && !S.rec && !S.looksMode && H.mode !== 'hooks', key: k, x: p.x / 100 * W, y: p.y / 100 * Q, a: ((p.r != null ? p.r : c.tilt) || 0) * Math.PI / 180, w: c.boxW / 200 * W, h: c.boxH / 200 * Q };
  }
  const unTurn = (g, p) => { const dx = p.x - g.x, dy = p.y - g.y, c = Math.cos(-g.a), s = Math.sin(-g.a); return { x: g.x + dx * c - dy * s, y: g.y + dx * s + dy * c }; }; // where a point would be if nothing was slanted
  const KNOB = 70;
  function boxGrab(g, p) { // what is under the pointer: the slant knob, a corner, a side, or the box itself
    if (!g.on) return null; const q = unTurn(g, p), dx = q.x - g.x, dy = q.y - g.y, near = (x, y) => Math.hypot(dx - x, dy - y) < 34;
    if (near(0, g.ky)) return 'turn';
    const ex = Math.abs(Math.abs(dx) - g.w) < 26, ey = Math.abs(Math.abs(dy) - g.h) < 26, inx = Math.abs(dx) < g.w + 26, iny = Math.abs(dy) < g.h + 26;
    if (ex && ey) return 'both'; if (ex && iny) return 'w'; if (ey && inx) return 'h'; return inx && iny ? 'move' : null;
  }
  function boxNow() { const g = boxGeo(), [, H] = SIZES[S.fmt], up = g.y - Math.cos(g.a) * (g.h + KNOB); g.ky = up < 24 && g.y + Math.cos(g.a) * (g.h + KNOB) < H ? g.h + KNOB : up < 24 ? -g.h + KNOB : -g.h - KNOB; return g; } // the knob sits above the box, or below it when there is no room
  function drawPieces(ctx) { // paused: show that each piece can be grabbed on its own
    if (S.rec || S.cfg.viz || !S.lyricsOn || S.looksMode || H.mode === 'hooks') return;
    (S.blocks || []).forEach((b) => { if (b.pn == null) return; const m = 14, on = S.piece && S.piece.key === b.key && S.piece.n === b.pn;
      ctx.save(); ctx.setTransform(PREVIEW_SCALE, 0, 0, PREVIEW_SCALE, 0, 0); ctx.translate(b.cx, b.cy); ctx.rotate(b.a); ctx.beginPath(); ctx.rect(b.x - b.cx - m, b.y - b.cy - m, b.w + 2 * m, b.h + 2 * m);
      ctx.lineWidth = on ? 9 : 7; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.stroke(); ctx.setLineDash(on ? [] : [16, 10]); ctx.lineWidth = on ? 4 : 3; ctx.strokeStyle = on ? '#ffd23f' : '#4fd8ff'; ctx.stroke(); ctx.restore(); });
  }
  function drawBox(ctx) {
    drawPieces(ctx);
    const g = boxNow(); if (!g.on) return; const s = PREVIEW_SCALE;
    ctx.save(); ctx.setTransform(s, 0, 0, s, 0, 0); ctx.translate(g.x, g.y); ctx.rotate(g.a);
    const line = (w, col) => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.rect(-g.w, -g.h, g.w * 2, g.h * 2); ctx.moveTo(0, Math.sign(g.ky) * Math.min(g.h, Math.abs(g.ky))); ctx.lineTo(0, g.ky); ctx.stroke(); };
    line(8, 'rgba(0,0,0,.6)'); line(3, '#4fd8ff');
    const dot = (x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#101010'; ctx.stroke(); };
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((k) => dot(k[0] * g.w, k[1] * g.h, 13, '#4fd8ff')); dot(0, g.ky, 17, '#ffd23f');
    ctx.restore();
  }
  // ---------- visualizer look (drawn by visualizer.js, the same engine the radio player uses) ----------
  const VZP = Z.create();
  const AUTO = { cover: null, album: null, logo: null, looks: null, sha: null }; // art pulled straight from the catalog - nothing to pick
  const LOOKS = '/repos/SteveP999/htr-radio/contents/visualizer-looks.json'; // lives with the radio so both read the same looks
  const okImg = (i) => (i && i.complete && i.naturalWidth ? i : null);
  function firstImg(urls, done) {
    urls = Array.from(new Set(urls.filter((u) => /^https?:/.test(u || '')))); let k = 0;
    (function next() { if (k >= urls.length) return done(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => done(im); im.onerror = next; im.src = dbx(urls[k++]); })();
  }
  function loadAuto(song) {
    setTimeout(playerCard, 0);
    AUTO.cover = AUTO.album = null; const same = (S.songs || []).filter((x) => song.album && x.artistId === song.artistId && x.album === song.album).map((x) => x.albumCover);
    const put = (k) => (im) => { if (S.song === song) { AUTO[k] = im; if (k === 'cover' && im) renderBg(); } };
    firstImg([song.albumCover].concat(same), put('album'));
    firstImg([song.coverImage, song.cover, song.albumCover].concat(same), put('cover'));
    if (!AUTO.logo) firstImg(['https://raw.githubusercontent.com/SteveP999/hello-texas-records/main/htr-logo.png'], (im) => { AUTO.logo = im && Z.trim(im); });
  }
  async function loadLooks() {
    try { const f = await B().gh(LOOKS + '?ref=main&cb=' + Date.now()); AUTO.looks = JSON.parse(B().b64decode(f.content)); AUTO.sha = f.sha; }
    catch (e) { if (!/404|not found/i.test(String(e && e.message))) throw e; AUTO.looks = { artists: {}, albums: {} }; AUTO.sha = null; }
    return AUTO.looks;
  }
  // Change one of the player's small settings files. Always re-reads first so nothing saved elsewhere gets lost.
  async function editFile(path, message, change) {
    let d = {}, sha = null; try { const f = await B().gh(path + '?ref=main&cb=' + Date.now()); d = JSON.parse(B().b64decode(f.content)); sha = f.sha; } catch (e) { if (!/404|not found/i.test(String(e && e.message))) throw e; }
    change(d); const body = { message: message, content: B().b64encode(JSON.stringify(d, null, 1) + '\n') }; if (sha) body.sha = sha; await B().gh(path, { method: 'PUT', body: body }); return d;
  }
  async function saveLook(scope) {
    const s = S.song, stn = $('mvLookStation');
    if ((scope === 'artist' || scope === 'album' || scope === 'song') && !s) return toast('Pick a song first', true);
    if (scope === 'album' && !s.album) return toast('This song isn\u2019t on an album', true);
    if (scope === 'station' && !stn.value) return toast('Pick a station first', true);
    const who = scope === 'song' ? '\u201c' + s.title + '\u201d' : scope === 'album' ? s.album : scope === 'artist' ? vzArtistName() : scope === 'station' ? stn.selectedOptions[0].textContent : 'the house look';
    try {
      AUTO.looks = await editFile(LOOKS, 'Visualizer look: ' + who, (L) => {
        ['artists', 'albums', 'stations', 'songs'].forEach((k) => { L[k] = L[k] || {}; }); const q = Z.pickLook(S.cfg);
        if (scope === 'song') L.songs[s.id] = q; else if (scope === 'album') L.albums[Z.albumKey(s.artistId, s.album)] = q; else if (scope === 'artist') L.artists[s.artistId] = q; else if (scope === 'station') L.stations[stn.value] = q; else L.house = q;
      });
      if (S.looksMode) S.dirty = false; lookNow(); playerCard(); toast(scope === 'house' ? 'Saved. That\u2019s the house look now.' : 'Saved. ' + who + ' uses this look now.');
    } catch (e) { toast('Couldn\u2019t save the look: ' + e.message, true); }
  }
  function lookNow() { // which saved look the picked song is showing
    const b = $('mvLookNow'), s = S.song; if (!b) return; if (!s) { b.textContent = 'Pick a song to start.'; return; }
    const L = AUTO.looks || {}, has = (g, k) => (L[g] || {})[k];
    b.textContent = has('songs', s.id) ? 'This song has its own look.' : has('albums', Z.albumKey(s.artistId, s.album)) ? 'No look of its own yet, so it uses the album\u2019s.' : has('artists', s.artistId) ? 'No look of its own yet, so it uses the one for ' + vzArtistName() + '.' : 'Nothing saved for this song or ' + vzArtistName() + ' yet, so it gets the house look.';
    $('mvLookOpen').href = s.shareUrl || 'https://hellotexasrecords.com/radio/?artist=' + encodeURIComponent(s.siteArtistId || s.artistId) + '&song=' + encodeURIComponent(s.id);
  }
  // ---- Radio and TV player card: what people see first, saved looks, full screen pictures ----
  const ARTS = '/repos/SteveP999/htr-radio/contents/visualizer-art.json'; let artFile = null, stationsIn = false;
  const artKey = (scope) => { const s = S.song; return !s ? '' : scope === 'songs' ? s.id : scope === 'artists' ? s.artistId : s.album && !/^singles?$/i.test(s.album) ? Z.albumKey(s.artistId, s.album) : ''; };
  async function playerCard() {
    try {
      if (!AUTO.looks) await loadLooks(); const L = AUTO.looks || {}, c = $('mvLookClear'), names = {}; ((B().getArtists && B().getArtists()) || []).forEach((a) => { names[a.id] = a.name || a.id; });
      if (!stationsIn) { stationsIn = true; try { const r = await (await fetch('https://htr-radio.hellotexasrecords.com/radio-data.json')).json(); r.stations.forEach((q) => $('mvLookStation').add(new Option(q.name, q.id))); } catch (e) { stationsIn = false; } }
      while (c.options.length > 1) c.remove(1); if (L.house) c.add(new Option('House look', 'house'));
      ['stations', 'artists', 'albums'].forEach((k) => Object.keys(L[k] || {}).forEach((id) => { const st = Array.from($('mvLookStation').options).find((o) => o.value === id); c.add(new Option(k === 'stations' ? 'Station: ' + (st ? st.textContent : id) : k === 'artists' ? 'Artist: ' + (names[id] || id) : 'Album: ' + id.split('|').slice(1).join('|'), k + ':' + id)); }));
      Object.keys(L.songs || {}).forEach((id) => { const q = (S.songs || []).find((x) => x.id === id); c.add(new Option('Song: ' + (q ? q.title : id), 'songs:' + id)); });
      $('mvStartView').value = { square: 'art' }[L.start && L.start.view] || (L.start && L.start.view) || 'viz'; $('mvStartLyr').value = L.start && L.start.lyrics === false ? 'off' : 'on';
    } catch (e) { /* offline: the card just stays as it is */ }
    if (!artFile) { try { artFile = JSON.parse(B().b64decode((await B().gh(ARTS + '?ref=main&cb=' + Date.now())).content)); } catch (e) { if (/404|not found/i.test(String(e && e.message))) artFile = {}; } }
    const sc = $('mvArtScope').value, a = ((artFile || {})[sc] || {})[artKey(sc)] || {}; [['W', a.w], ['T', a.t]].forEach((q) => { const i = $('mvArt' + q[0]); i.style.display = $('mvArt' + q[0] + 'x').style.display = q[1] ? '' : 'none'; if (q[1]) i.src = q[1]; else i.removeAttribute('src'); });
  }
  async function saveArt(file, k) { // k: 'w' = 16:9, 't' = 9:16. No file = take it off.
    const sc = $('mvArtScope').value, key = artKey(sc); if (!key) return toast(S.song ? 'This song isn\u2019t on an album' : 'Pick a song first', true);
    try {
      let url = '';
      if (file) {
        toast('Uploading\u2026'); const im = await createImageBitmap(file), W = k === 'w' ? 1920 : 1080, H = k === 'w' ? 1080 : 1920, r = im.width / im.height;
        if (k === 'w' ? r < 1.2 : r > 0.85) return toast(k === 'w' ? 'That one isn\u2019t wide enough for 16:9' : 'That one isn\u2019t tall enough for 9:16', true);
        const z = Math.min(1, Math.max(im.width / W, im.height / H)), cv = document.createElement('canvas'); cv.width = Math.round(W * z); cv.height = Math.round(H * z); const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; const q = Math.max(cv.width / im.width, cv.height / im.height); x.drawImage(im, (cv.width - im.width * q) / 2, (cv.height - im.height * q) / 2, im.width * q, im.height * q);
        const name = 'art/' + key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '-' + sc.slice(0, -1) + (k === 'w' ? '-16x9-' : '-9x16-') + Date.now().toString(36) + '.jpg';
        await B().gh('/repos/SteveP999/htr-radio/contents/' + name, { method: 'PUT', body: { message: 'Full screen picture: ' + key, content: cv.toDataURL('image/jpeg', 0.88).split(',')[1] } }); url = 'https://raw.githubusercontent.com/SteveP999/htr-radio/main/' + name;
      }
      artFile = await editFile(ARTS, (url ? 'Full screen picture: ' : 'Remove full screen picture: ') + key, (d) => { const g = d[sc] = d[sc] || {}, e = g[key] = g[key] || {}; if (url) e[k] = url; else delete e[k]; if (!Object.keys(e).length) delete g[key]; });
      playerCard(); toast(url ? 'Saved. It shows up in the player in a few minutes.' : 'Taken off.');
    } catch (e) { toast('That didn\u2019t save: ' + e.message, true); }
  }
  function wirePlayerCard() {
    $('mvLookSong').onclick = $('mvLookSong2').onclick = () => saveLook('song'); $('mvLookArtist2').onclick = () => saveLook('artist');
    $('mvLookHouse').onclick = () => saveLook('house'); $('mvLookStationGo').onclick = () => saveLook('station');
    $('mvLookClear').onchange = async function () { const v = this.value, n = this.selectedOptions[0].textContent; this.value = ''; if (!v) return; try { AUTO.looks = await editFile(LOOKS, 'Remove visualizer look: ' + n, (L) => { if (v === 'house') delete L.house; else { const i = v.indexOf(':'); delete (L[v.slice(0, i)] || {})[v.slice(i + 1)]; } }); lookNow(); playerCard(); toast('Removed: ' + n); } catch (e) { toast('Couldn\u2019t remove it: ' + e.message, true); } };
    $('mvStartSave').onclick = async () => { try { AUTO.looks = await editFile(LOOKS, 'Player start settings', (L) => { L.start = { view: $('mvStartView').value, lyrics: $('mvStartLyr').value === 'on' }; }); toast('Saved. That\u2019s what new listeners see first.'); } catch (e) { toast('Couldn\u2019t save it: ' + e.message, true); } };
    $('mvArtScope').onchange = playerCard;
    [['W', 'w'], ['T', 't']].forEach((q) => { $('mvArt' + q[0] + 'f').onchange = async function () { const f = this.files[0]; this.value = ''; if (f) await saveArt(f, q[1]); }; $('mvArt' + q[0] + 'x').onclick = () => saveArt(null, q[1]); });
    playerCard();
  }
  function vzArtistName(song) {
    const s = song || S.song; if (!s) return '';
    if (s.artistId === 'random-songs') return s.artist || '';
    const a = ((B().getArtists && B().getArtists()) || []).find((x) => x.id === s.artistId);
    return (a && (a.name || a.displayName || a.artistName)) || s.artist || s.artistId || '';
  }
  const VZB = { f: null, t: null };
  function vzTick(live) {
    if (!S.cfg.viz) return;
    if (!live || !ana) return VZP.tick(S.cfg, null);
    if (!VZB.f) { VZB.f = new Uint8Array(ana.frequencyBinCount); VZB.t = new Uint8Array(ana.fftSize); }
    ana.getByteFrequencyData(VZB.f); ana.getByteTimeDomainData(VZB.t); VZP.tick(S.cfg, { freq: VZB.f, time: VZB.t, hz: AC.sampleRate / ana.fftSize });
  }
  function vzDraw(ctx, fmt, t, bgT, W, H, scale, total, lyrics) {
    const s = S.song, nm = s ? Z.credit(s.title, vzArtistName(), s.artistId) : { title: 'Pick a song', artist: '' };
    VZP.draw(ctx, { W: W, H: H, scale: scale, t: t, bgT: bgT, cfg: S.cfg, lines: S.lines, lyrics: !!lyrics && S.lines.length > 0, weight: fontWeight(), offset: S.cfg.offset, maxHold: S.cfg.maxHold, total: S.total,
      title: nm.title, artist: nm.artist, album: s && !/^singles?$/i.test(s.album || '') ? s.album : '', albumArt: okImg(AUTO.album), logo: okImg(AUTO.logo),
      drawArt: (c, w, h) => { // always the album art (Steve); a background only shows here when the song has no cover at all
        const im = sqImg(); if (im) { VZP.cover(c, im, 0, 0, w, h); return true; }
        if (S.bg[fmt].some((b) => b.ready)) { drawBackground(c, fmt, bgT, w, h, total); return true; } return false;
      } });
  }

  function drawFrame(ctx, fmt, t, scale, record, lyrics, bgT, totalOverride) {
    const [W, H] = SIZES[fmt];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (S.cfg.viz) {
      vzDraw(ctx, fmt, t, bgT != null ? bgT : t, W, H, scale, totalOverride, lyrics);
      drawEnd(ctx, fmt, t, W, H);
      if (record) { S.hits = []; S.block = null; S.blocks = []; S.shown = lineAt(t + S.cfg.offset); }
      return;
    }
    drawBackground(ctx, fmt, bgT != null ? bgT : t, W, H, totalOverride);
    drawStoryBack(ctx, fmt, W, H);
    drawEnd(ctx, fmt, t, W, H);
    drawStory(ctx, fmt, t, bgT != null ? bgT : t, W, H, totalOverride);
    { const o = storyTimes(); if (!o || o.logo0 == null || t < o.logo0) drawLogo(ctx, fmt, W, H); }
    if (lyrics) layDraw(fmt, () => drawLyrics(ctx, t + S.cfg.offset, W, H, record));
    else if (record) { S.hits = []; S.block = null; S.blocks = []; S.shown = lineAt(t + S.cfg.offset); }
  }

  // ---------- main loop ----------
  // Recording is clocked by a Web Worker: Chrome throttles requestAnimationFrame (down to ~1fps)
  // whenever the window is covered, unfocused or minimized - a worker timer keeps firing at 30fps.
  let clock = null;
  function startClock() {
    if (clock) return;
    const src = 'let h=setInterval(function(){postMessage(0)},1000/30);onmessage=function(){clearInterval(h)}';
    clock = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    clock.onmessage = frame;
  }
  function stopClock() { if (clock) { clock.terminate(); clock = null; } }
  function tick() { requestAnimationFrame(tick); if (!clock) frame(); }
  function frame() {
    if (!built) return; if (S.sqShown !== AUTO.cover) { S.sqShown = AUTO.cover; renderBasics(); } wordsTick();
    { const need = !!(S.song && (S.dirty || S.tsDirty)), b = $('mvSave'); if (b && S.needShown !== need) { S.needShown = need; b.classList.toggle('need', need); b.textContent = need ? '\u25cf Save my work' : 'Save my work'; } }
    const visible = !$('view-mkvideo').classList.contains('hidden');
    if (!visible && !S.rec) { if (!audio.paused) audio.pause(); return; }
    const R = S.rec;
    const intro = R ? (R.intro || 0) : (S.cfg.introHold || 0), from = R ? (R.from || 0) : 0;
    let vt, t;
    if (R) { vt = recVideoElapsed(); t = vt - intro + from; }
    else if (S.previewT != null) { vt = clamp(S.previewT, 0, finalLen()); t = vt - intro; }
    else { t = (audio.currentTime || 0); vt = t + intro; }
    const bgT = vt;
    const playing = R ? true : (S.previewT != null ? false : !audio.paused);
    const set = new Set([S.fmt]); if (R) R.list.forEach((r) => set.add(r.fmt));
    const bgTotal = R ? (intro + (R.limit || (S.total - from)) + (R.hold || 0)) : finalLen();
    syncVideos(Array.from(set), bgT, playing, bgTotal);
    vzTick(playing);
    if (R) {
      const lim = bgTotal;
      R.list.forEach((r) => { drawFrame(r.ctx, r.fmt, t, 1, false, R.lyrics, bgT, bgTotal); if (R.fade) fadeBlack(r.ctx, r.fmt, vt, lim); });
      const pct = clamp(vt / lim * 100, 0, 100) + '%';
      $('mvProg').firstChild.style.width = pct; if ($('hkProg')) $('hkProg').firstChild.style.width = pct;
      const msg = (R.label ? R.label + ' \u2014 ' : '') + 'Recording ' + fmtS(vt) + ' / ' + fmtS(lim) + ' \u2014 you can switch windows, just don\u2019t close this tab.';
      $('mvRenderMsg').textContent = msg;
      if (R.label && $('hkNow')) $('hkNow').textContent = msg;
      const dead = !R.finishing && R.t0 != null && R.list.find((r) => r.rec.state === 'inactive' || Date.now() - r.last > 20000); if (dead) { R.fail = (dead.why || 'the browser\u2019s recorder quit') + ' at ' + fmtS(vt); console.warn('render stopped', R.fail); finishRender(); }
      else if (vt >= lim - 0.02) finishRender();
    } else if (H.play && (audio.paused || audio.currentTime >= H.play.end - 0.03)) {
      if (!audio.paused) audio.pause();
      H.play = null; hkRenderList();
    }
    drawFrame(cx, S.fmt, t, PREVIEW_SCALE, true, S.lyricsOn, bgT, bgTotal); if (!playing || S.drag) drawBox(cx);
    if (S.total) {
      const fl = finalLen();
      const vtc = clamp(vt, 0, fl);
      if (!S.seeking) $('mvSeek').value = Math.round(vtc / fl * 1000);
      $('mvTime').textContent = fmtS(vtc) + ' / ' + fmtS(fl);
    }
    markLine();
    if (H.mode === 'hooks') hkDraw();
  }
  // hooks end on a short fade to black (the audio fades with it)
  function fadeBlack(ctx, fmt, el, lim) {
    const a = clamp((el - (lim - 0.6)) / 0.6, 0, 1); if (a <= 0) return;
    const [W, H2] = SIZES[fmt]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H2); ctx.globalAlpha = 1;
  }


  // ---------- fonts: big catalog, favorites (synced via repo), live-preview drawer ----------
  // fonts.json = [{n:name, c:category, w:[weights available]}], all verified against Google Fonts.
  const FT = { cat: FONTS.map((f) => ({ n: f, c: 'Classic', w: [400, 700] })), fav: ['Poppins', 'Fjalla One'], custom: [], loaded: {}, sha: null, open: false, q: '', tab: 'fav', sample: '' };
  const FAV_PATH = 'data/video-fonts.json';
  function fontWeight() {
    if (S.cfg.bold == null) return HEAVY.indexOf(S.cfg.font) >= 0 ? 800 : 400; // setups saved before the Bold switch existed
    return S.cfg.bold ? 700 : 400;
  }
  function fontInfo(n) { return FT.custom.find((f) => f.n === n) || FT.cat.find((f) => f.n === n) || { n: n, c: 'Custom', w: [400, 700] }; }
  function ensureFont(n, w) {
    const info = fontInfo(n), want = w || 400;
    const avail = info.w && info.w.length ? info.w : [400];
    const pick = avail.indexOf(want) >= 0 ? want : avail.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), avail[0]);
    const key = n + '@' + pick;
    if (!FT.loaded[key]) {
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(n).replace(/%20/g, '+') + ':wght@' + pick + '&display=swap';
      document.head.appendChild(l);
      FT.loaded[key] = new Promise((res) => { l.onload = () => res(document.fonts.load(pick + ' 40px "' + n + '"').catch(() => { })); l.onerror = () => res(); });
    }
    return FT.loaded[key];
  }
  function ensureCurrentFont() { const f = getVal('font'); return Promise.all([ensureFont(f, fontWeight()), ensureFont(f, 400)]); }
  async function loadFontData() {
    try { const r = await fetch('fonts.json?v=' + (window.MV_FONTS_V || '1')); if (r.ok) FT.cat = await r.json(); } catch (e) { }
    try {
      const f = await B().gh(P(FAV_PATH + '?ref=main')); FT.sha = f.sha;
      const d = JSON.parse(B().b64decode(f.content)); if (Array.isArray(d.favorites)) FT.fav = d.favorites; if (Array.isArray(d.custom)) FT.custom = d.custom;
    } catch (e) { /* first run: defaults */ }
  }
  let favT = null;
  function saveFontData() {
    clearTimeout(favT);
    favT = setTimeout(async () => {
      try { await B().commitFile(FAV_PATH, JSON.stringify({ favorites: FT.fav, custom: FT.custom }, null, 2) + '\n', 'Video font favorites'); }
      catch (e) { toast('Couldn’t save font favorites: ' + e.message, true); }
    }, 1500);
  }
  function toggleFav(n) { const i = FT.fav.indexOf(n); if (i >= 0) FT.fav.splice(i, 1); else FT.fav.push(n); saveFontData(); renderFontBtn(); renderDrawer(); }
  function applyFont(n) {
    if (FT.target === 'vzTitleFont') { S.cfg.vzTitleFont = n; S.dirty = true; ensureFont(n, 400); renderFontBtn(); return; }
    setVal('font', n);
    ensureCurrentFont(); renderFontBtn(); renderDrawer();
  }
  function renderFontBtn() {
    document.querySelectorAll('#view-mkvideo [data-fontfor]').forEach((b) => { const k = b.dataset.fontfor, n = S.cfg[k] || S.cfg.font; ensureFont(n, 400); b.innerHTML = '<span style="font-family:\'' + esc(n) + '\',sans-serif;font-size:22px;line-height:1">' + esc(n) + '</span><span class="mv-dim">' + (k === 'font' ? 'lyrics' : S.cfg[k] ? 'song title' : 'song title, same as lyrics') + ' \u25b8</span>'; });
    const b = $('mvFontBtn'); if (!b) return;
    const cur = getVal('font');
    ensureFont(cur, 400);
    b.innerHTML = '<span style="font-family:\'' + esc(cur) + '\',sans-serif;font-size:22px;line-height:1">' + esc(cur) + '</span><span class="mv-dim">change ▸</span>';
    const q = $('mvFavChips');
    if (q) q.innerHTML = FT.fav.length ? FT.fav.map((n) => { ensureFont(n, 400); return '<span class="mv-fchip' + (n === cur ? ' on' : '') + '" data-font="' + esc(n) + '" style="font-family:\'' + esc(n) + '\',sans-serif">' + esc(n) + '</span>'; }).join('')
      : '<span class="mv-dim">Star fonts in the browser to keep them here.</span>';
  }
  function sampleText() {
    let t = FT.sample;
    if (!t) { const L = S.lines[S.shown >= 0 ? S.shown : (S.pick >= 0 ? S.pick : 0)]; t = L ? L.text.replace(/\s*[\/|]\s*/g, ' ') : 'The quick brown fox'; }
    return S.cfg.upper ? t.toUpperCase() : t;
  }
  let fontObs = null;
  function renderDrawer() {
    const d = $('mvFontDrawer'); if (!d || !FT.open) return;
    const all = FT.custom.concat(FT.cat.filter((f) => !FT.custom.some((c) => c.n === f.n)));
    const cats = ['fav', 'all'].concat(Array.from(new Set(all.map((f) => f.c))));
    const q = FT.q.trim().toLowerCase();
    let list = FT.tab === 'fav' ? FT.fav.map(fontInfo) : FT.tab === 'all' ? all : all.filter((f) => f.c === FT.tab);
    if (q) list = all.filter((f) => f.n.toLowerCase().indexOf(q) >= 0);
    $('mvFtTabs').innerHTML = cats.map((c) => '<span class="mv-ftab' + (c === FT.tab ? ' on' : '') + '" data-ftab="' + esc(c) + '">' + (c === 'fav' ? '★ Favorites (' + FT.fav.length + ')' : c === 'all' ? 'All (' + all.length + ')' : esc(c)) + '</span>').join('');
    const sample = esc(sampleText()), w = fontWeight();
    $('mvFtList').innerHTML = list.length ? list.map((f) => '<div class="mv-fcard' + (f.n === getVal('font') ? ' on' : '') + '" data-font="' + esc(f.n) + '">'
      + '<div class="mv-fhead"><span>' + esc(f.n) + ' <span class="mv-dim">' + esc(f.c) + (f.w && f.w.indexOf(700) < 0 && f.w.indexOf(800) < 0 ? ' · no true bold' : '') + '</span></span>'
      + '<span class="mv-fstar' + (FT.fav.indexOf(f.n) >= 0 ? ' on' : '') + '" data-star="' + esc(f.n) + '" title="Favorite">' + (FT.fav.indexOf(f.n) >= 0 ? '★' : '☆') + '</span></div>'
      + '<div class="mv-fsample" data-lazy="' + esc(f.n) + '" style="font-weight:' + w + '">' + sample + '</div></div>').join('')
      : '<div class="mv-dim" style="padding:14px">' + (FT.tab === 'fav' && !q ? 'No favorites yet — open <b>All</b> and tap ☆ on the ones you like.' : 'Nothing matches “' + esc(FT.q) + '”. If it’s a Google Font, add it by name below.') + '</div>';
    if (fontObs) fontObs.disconnect();
    fontObs = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (!e.isIntersecting) return; const el = e.target, n = el.dataset.lazy; fontObs.unobserve(el);
      ensureFont(n, w).then(() => { el.style.fontFamily = '\'' + n + '\', sans-serif'; el.classList.add('ld'); });
    }), { root: $('mvFtList'), rootMargin: '300px' });
    $('mvFtList').querySelectorAll('[data-lazy]').forEach((el) => fontObs.observe(el));
  }
  function openDrawer(on) {
    FT.open = on; if (!on) FT.target = 'font'; $('mvFtFor').textContent = FT.target === 'vzTitleFont' ? 'Song title font' : 'Fonts'; $('mvFontDrawer').classList.toggle('hidden', !on);
    if (on) { FT.tab = FT.fav.length ? 'fav' : 'all'; $('mvFtSearch').value = FT.q = ''; renderDrawer(); setTimeout(() => $('mvFtSearch').focus(), 50); }
  }
  async function addGoogleFont() {
    const n = $('mvFtAdd').value.trim().replace(/\s+/g, ' '); if (!n) return;
    if (fontInfo(n).c !== 'Custom' || FT.custom.some((f) => f.n.toLowerCase() === n.toLowerCase())) { FT.q = n; $('mvFtSearch').value = n; FT.tab = 'all'; renderDrawer(); return toast(n + ' is already in the list'); }
    const w = [];
    for (const wt of [400, 700]) {
      try { const r = await fetch('https://fonts.googleapis.com/css2?family=' + encodeURIComponent(n).replace(/%20/g, '+') + ':wght@' + wt); if (r.ok) w.push(wt); } catch (e) { }
    }
    if (!w.length) return toast('Google Fonts doesn’t have “' + n + '” — check the spelling (it’s case-sensitive, e.g. “Playfair Display”)', true);
    FT.custom.unshift({ n: n, c: 'My Fonts', w: w }); if (FT.fav.indexOf(n) < 0) FT.fav.push(n);
    $('mvFtAdd').value = ''; saveFontData(); FT.tab = 'fav'; applyFont(n); toast('Added ' + n + ' and starred it');
  }

  // ---------- UI ----------
  const CSS = `
  .mv-main{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:18px;margin-top:18px;align-items:start}
  @media(max-width:1150px){.mv-main{grid-template-columns:1fr}}
  @media(min-width:1151px){.mv-left{position:sticky;top:var(--mvTop,10px)}}
  .mv-stagewrap{background:#000;border:1px solid var(--line);border-radius:12px;overflow:hidden}
  #mvCanvas{display:block;width:min(100%, calc((100vh - var(--mvTop,10px) - 72px) * 1.7778));height:auto;margin:0 auto;touch-action:none;background:#000}
  #mvCanvas.v{width:auto;height:min(calc(100vh - var(--mvTop,10px) - 72px),760px)}
  .mv-fontbtn{width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;background:var(--panel2);border:1px solid var(--line);color:var(--cream);padding:10px 12px;border-radius:8px;margin-top:6px;text-align:left}
  .mv-fontbtn:hover{border-color:var(--warn)}
  .mv-fchips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
  .mv-fchip{background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:4px 11px;font-size:16px;cursor:pointer}
  .mv-fchip:hover,.mv-fchip.on{border-color:var(--red);color:#fff}.mv-fchip.on{background:var(--red)}
  .mv-drawer{position:fixed;right:0;top:var(--mvTop,0px);bottom:0;width:min(470px,100vw);z-index:60;background:var(--panel);border-left:1px solid var(--line);box-shadow:-12px 0 30px rgba(0,0,0,.5);padding:14px;display:flex;flex-direction:column;gap:8px}
  .mv-drawer.hidden{display:none}
  .mv-drhead{display:flex;align-items:center;gap:10px}.mv-drhead b{font-family:'Bebas Neue';font-size:22px;font-weight:400}.mv-drhead .mv-dim{flex:1}
  .mv-drawer input{padding:8px 10px;font-size:14px}
  .mv-ftabs{display:flex;flex-wrap:wrap;gap:5px}
  .mv-ftab{font-size:12.5px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);cursor:pointer;color:var(--muted)}
  .mv-ftab.on{background:var(--red);border-color:var(--red);color:#fff}
  .mv-ftlist{flex:1;overflow:auto;border:1px solid var(--line);border-radius:8px;background:#0b0907}
  .mv-fcard{padding:9px 12px;border-bottom:1px solid var(--line);cursor:pointer}
  .mv-fcard:hover{background:var(--panel2)} .mv-fcard.on{background:#3a1717}
  .mv-fhead{display:flex;justify-content:space-between;font-size:12.5px}
  .mv-fstar{font-size:20px;color:var(--muted);padding:0 4px;line-height:1}.mv-fstar.on{color:#e6bd52}.mv-fstar:hover{color:#e6bd52}
  .mv-fsample{font-size:30px;line-height:1.15;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.35;transition:opacity .2s}
  .mv-fsample.ld{opacity:1}
  .mv-transport{display:flex;gap:10px;align-items:center;padding:8px 12px;background:var(--panel)}
  .mv-pp{background:var(--red);color:#fff;width:40px;height:40px;border-radius:50%;font-size:15px;flex:none}
  .mv-transport input[type=range]{flex:1;padding:0;accent-color:var(--red);background:none;border:none}
  .mv-time{font-family:monospace;color:var(--muted);min-width:96px;text-align:right}
  .mv-lines{margin-top:10px;max-height:250px;overflow:auto;border:1px solid var(--line);border-radius:10px;background:var(--panel);position:relative}
  .mv-line{display:flex;gap:10px;padding:6px 10px;border-bottom:1px solid var(--line);cursor:pointer;font-size:14px}
  .mv-line:hover{background:var(--panel2)} .mv-line.cur{background:#3a1717} .mv-line.pick{outline:1px solid var(--warn);outline-offset:-1px}
  .mv-line{align-items:center;gap:4px !important;padding:4px 8px !important}
  .mv-line.mk .mv-lx{color:var(--warn);font-style:italic}
  .mv-lt{font-family:monospace;color:var(--warn);width:70px !important;flex:none;padding:5px 6px !important;font-size:13px !important;text-align:center}
  .mv-lx{flex:1;min-width:0;padding:5px 8px !important;font-size:14px !important;background:transparent !important;border-color:transparent !important}
  .mv-lx:focus,.mv-lx:hover{background:var(--panel2) !important;border-color:var(--line) !important}
  .mv-tsbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:10px}
  .mv-tag{font-size:10px;background:var(--warn);color:#1a1200;border-radius:4px;padding:1px 5px;font-weight:700;align-self:center;white-space:nowrap}
  .mv-card{padding:16px !important;margin-bottom:14px}
  .mv-card h4{font-family:'Bebas Neue',sans-serif;font-size:21px;letter-spacing:.04em;font-weight:400;margin-bottom:6px}
  .mv-card h4 .n{color:var(--red);margin-right:6px}
  .mv-dim{color:var(--muted);font-size:12.5px;line-height:1.45}
  .mv-warn{color:var(--warn);font-size:12px}
  .mv-status{margin-top:12px;font-size:14px;display:flex;gap:14px;flex-wrap:wrap}
  .mv-status .ok{color:var(--ok)} .mv-status .no{color:var(--warn)}
  .mv-grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .mv-grid2 .mv-lab{margin-top:0}
  .mv-seg{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;margin:4px 0 8px}
  .mv-seg button{flex:1;background:var(--panel2);color:var(--muted);padding:8px 4px;font-size:13px;font-weight:600;border-radius:0}
  .mv-seg button.on{background:var(--red);color:#fff}
  .mv-row{display:flex;gap:8px;align-items:center;margin:6px 0}
  .mv-row input{padding:8px 10px;font-size:13.5px}
  .mv-sm{padding:8px 12px !important;font-size:13px !important;white-space:nowrap}
  .mv-file{cursor:pointer;display:inline-block} .mv-file input{display:none}
  .mv-lab{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:12px 0 4px;display:block}
  .mv-sl{margin:5px 0} .mv-sll{display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted)}
  .mv-sl input[type=range]{padding:0;accent-color:var(--red);background:none;border:none}
  .mv-bglist{display:flex;flex-direction:column;gap:6px;margin:6px 0}
  .mv-bg{display:flex;gap:8px;align-items:center;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:5px 7px}
  .mv-bg img,.mv-ph{width:44px;height:44px;object-fit:cover;border-radius:5px;flex:none;background:#000;display:flex;align-items:center;justify-content:center;color:var(--muted)}
  .mv-bgn{flex:1;min-width:0;font-size:12.5px} .mv-bgn>div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .mv-bgt{width:66px !important;padding:6px !important;font-size:12.5px !important;font-family:monospace;text-align:center}
  .mv-ib{background:none;color:var(--muted);font-size:14px;padding:4px 5px} .mv-ib:hover{color:var(--cream)}
  .mv-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
  .mv-chip{background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:5px 11px;font-size:13px;cursor:pointer;user-select:none}
  .mv-chip:hover{border-color:var(--warn);color:var(--warn)}
  .mv-zones{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:4px 0}
  .mv-zones button{background:var(--panel2);color:var(--cream);padding:6px;border:1px solid var(--line)}
  .mv-zones button:hover{border-color:var(--warn)}
  .mv-colors{display:flex;gap:8px} .mv-colors label{flex:1;font-size:12px;color:var(--muted);text-align:center}
  .mv-colors input{height:34px;padding:2px;cursor:pointer}
  .mv-chk{display:flex;gap:8px;align-items:center;font-size:13.5px;margin:6px 0;cursor:pointer} .mv-chk input{width:auto}
  .mv-go{width:100%;font-size:19px !important;padding:14px !important;margin-top:8px;font-family:'Bebas Neue',sans-serif;letter-spacing:.05em}
  .mv-prog{height:8px;background:var(--panel2);border-radius:99px;overflow:hidden;margin-top:10px} .mv-prog>div{height:100%;width:0;background:var(--red)}
  .mv-card select{padding:8px 10px;font-size:14px}
  .mv-tabs{display:flex;gap:4px;margin:4px 0 0;border-bottom:1px solid var(--line)}
  .mv-tabs button{background:none;color:var(--muted);padding:8px 14px;font-size:14px;font-weight:600;border-radius:8px 8px 0 0;border:1px solid transparent;border-bottom:none;margin-bottom:-1px}
  .mv-tabs button.on{color:var(--cream);background:var(--panel);border-color:var(--line)}
  main:has(#view-mkvideo:not(.hidden)){max-width:1760px}
  #view-mkvideo:not(.looks) .mv-left:not(.hk){display:flex;flex-direction:column;height:calc(100vh - var(--mvTop,10px) - 10px);min-height:460px;container-type:inline-size}
  #view-mkvideo:not(.looks) .mv-left:not(.hk) .mv-stagewrap{flex:none}
  #view-mkvideo:not(.looks) .mv-left:not(.hk) #mvCanvas{width:min(100%, calc((100vh - var(--mvTop,10px)) * var(--mvPic,.46) * 1.7778));height:auto}
  .mv-left:not(.hk) .mv-work{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column}
  .mv-left:not(.hk) #mvLinesPane:not(.hidden){flex:1;min-height:0;display:flex;flex-direction:column}
  #view-mkvideo:not(.looks) .mv-left:not(.hk) .mv-lines{flex:1;min-height:90px;max-height:none;margin-top:8px}
  .mv-grip{height:12px;flex:none;cursor:row-resize;touch-action:none;display:flex;align-items:center;justify-content:center}
  .mv-grip:after{content:'';width:64px;height:4px;border-radius:9px;background:var(--line)} .mv-grip:hover:after{background:var(--warn)}
  .mv-left.hk .mv-grip,.looks .mv-grip{display:none}
  .mv-basics{display:flex;gap:16px;flex-wrap:wrap;margin-top:10px} #mvBasCard.drag{outline:2px dashed var(--warn);outline-offset:-6px}
  .mv-slot{cursor:pointer;font-size:12px;display:flex;flex-direction:column;gap:2px} .mv-slot b{font-weight:600} .mv-slot i{font-style:normal;color:var(--muted);font-size:11.5px} .mv-slot a{color:var(--warn);text-decoration:underline}
  .mv-spic{position:relative;height:112px;border:1px dashed var(--line);border-radius:8px;overflow:hidden;background:var(--panel2);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:26px;margin-bottom:3px}
  .mv-slot.has .mv-spic{border-style:solid} .mv-slot:hover .mv-spic{border-color:var(--warn)} .mv-spic img{width:100%;height:100%;object-fit:contain}
  .mv-slot.s1 .mv-spic{width:112px} .mv-slot.s16 .mv-spic{width:199px} .mv-slot.s9 .mv-spic{width:63px} .mv-slot.s9{width:104px}
  .mv-spic .mv-ib{position:absolute;top:2px;right:2px;background:rgba(0,0,0,.65);border-radius:6px;font-size:11px;padding:2px 6px}
  .mv-ib[data-evw]{font-size:12px;font-weight:600;color:var(--warn);background:#2a2115;border:1px solid #6b5327;border-radius:6px;padding:3px 7px} .mv-ib[data-evw].on,.mv-ib[data-evw]:hover{color:#1a1200;background:var(--warn);border-color:var(--warn)}
  .mv-wp{padding:8px 12px 10px;background:#0b0907;border-bottom:1px solid var(--line)} .mv-wbar{position:relative;height:58px;background:var(--panel2);border-radius:8px;overflow:hidden;user-select:none}
  .so-r{display:flex;align-items:center;gap:10px;padding:9px 8px;border-bottom:1px solid var(--line)} .so-r input{width:20px;height:20px;flex:none} .so-n{width:150px;flex:none;font-weight:600} .so-l{width:54px;flex:none;color:var(--warn);font-weight:600} .so-t{flex:1;min-width:0;font-size:13px;color:var(--muted)} .so-t b{color:var(--cream);font-weight:500} .so-t .bad{color:var(--warn);display:block} .so-r.done .so-n{color:var(--ok)} .so-r .btn{flex:none}
  .mv-pcs{padding:8px 12px 10px;background:#0b0907;border-bottom:1px solid var(--line)} .mv-pw{display:flex;flex-wrap:wrap;align-items:center;row-gap:6px;font-size:15px} .mv-pg{width:18px;height:28px;margin:0 2px;padding:0;border:0;background:none;color:#fff;cursor:pointer;border-radius:5px;position:relative;font-size:13px} .mv-pg:not(.on)::after{content:'';position:absolute;left:8px;top:5px;bottom:5px;border-left:2px dotted #6d6556} .mv-pg:hover{background:var(--panel2)} .mv-ib[data-evp].on{color:#4fd8ff} .mv-pg.on{background:var(--red);width:26px;margin:0 6px}
  .mv-wd{position:absolute;top:4px;height:23px;line-height:21px;padding:0 7px;border-left:3px solid var(--warn);background:#3a2d1c;border-radius:0 6px 6px 0;font-size:13px;white-space:nowrap;cursor:ew-resize;touch-action:none} .mv-wd.lo{top:31px} .mv-wd.ok{border-color:var(--ok);background:#1f3320} .mv-wd.drag{z-index:3;background:var(--red)}
  .mv-wph{position:absolute;top:0;bottom:0;width:2px;background:#fff;pointer-events:none}
  .mv-tip{margin:6px 2px 0} .mv-tip summary{cursor:pointer}
  .mv-sec{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--warn);background:var(--panel2);padding:3px 10px}
  .mv-tabs{align-items:center} .mv-tabs .mv-savebtn{border-radius:8px;margin:0 0 5px;border:0;background:var(--panel2);color:var(--muted);padding:7px 14px !important} .mv-tabs .mv-savebtn.need{background:var(--red);color:#fff}
  .mv-bgs{padding:4px 6px !important;font-size:12px !important;margin-top:3px;width:100%} .mv-bgt.hidden{display:none}
  @media(min-width:701px){
    #view-mkvideo:not(.looks) .mv-left.tall:not(.hk){flex-direction:row;gap:14px}
    #view-mkvideo:not(.looks) .mv-left.tall:not(.hk) #mvCanvas{width:min(44cqw, calc((100vh - var(--mvTop,10px) - 72px) * .5625));height:auto}
    .mv-left.tall:not(.hk) .mv-stagewrap{align-self:flex-start} .mv-left.tall:not(.hk) .mv-grip{display:none}
    .mv-left.tall:not(.hk) .mv-time{min-width:0;font-size:12px}
  }
  .mv-left.hk{position:static !important}
  .mv-left.hk #mvCanvas{width:min(100%, calc(46vh * 1.7778))}
  .mv-left.hk #mvCanvas.v{width:auto;height:46vh}
  .hk-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:10px 0 8px}
  .hk-sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
  .hk-tl{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#0b0907}
  #hkCanvas{display:block;width:100%;touch-action:none;user-select:none}
  .hk-tips{margin:4px 2px 8px} .hk-tips summary{cursor:pointer;color:var(--warn);font-size:13px} .hk-tips div{margin-top:4px}
  .hk-list{max-height:300px;overflow:auto;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
  .hk-row{display:flex;align-items:center;gap:6px;padding:5px 8px;border-bottom:1px solid var(--line);font-size:13.5px;cursor:pointer}
  .hk-row:hover{background:var(--panel2)} .hk-row.on{background:#2c1d12;outline:1px solid var(--warn);outline-offset:-1px} .hk-row.off{opacity:.5}
  .hk-dot{width:11px;height:11px;border-radius:3px;flex:none}
  .hk-name{min-width:92px;white-space:nowrap}
  .hk-t{width:68px !important;padding:4px 6px !important;font-family:monospace;font-size:13px !important;text-align:center;color:var(--warn)}
  .hk-len{min-width:44px;font-family:monospace;font-size:12.5px;color:var(--muted);text-align:right} .hk-len.out{color:var(--warn)}
  .hk-lab{font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-left:4px}
  .hk-on{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--muted);cursor:pointer;margin-left:auto} .hk-on input{width:auto}
  .hk-made{color:var(--ok);font-size:12px;min-width:50px}
  .hk-foot{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px}
  .hk-foot .mv-chk{margin:0}
  .mv-lkonly{display:none} .looks .mv-lkonly{display:block} .looks .mv-row.mv-lkonly{display:flex} .looks span.mv-lkonly{display:inline}
  .looks .mv-vid{display:none !important}
  `;
  const seg = (g, opts) => '<div class="mv-seg" data-g="' + g + '">' + opts.map((o) => '<button data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
  const vzSel = (k, list) => '<select data-sel="' + k + '" style="margin-bottom:6px">' + list.map((o) => '<option value="' + o[0] + '">' + o[1] + '</option>').join('') + '</select>';
  const vzPalBox = (k) => '<div class="mv-pal" data-palbox="' + k + '" style="display:flex;gap:6px;align-items:center;margin:2px 0 8px"></div>';
  function vzPalFill() {
    document.querySelectorAll('#view-mkvideo [data-palbox]').forEach((b) => {
      const k = b.dataset.palbox, p = S.cfg[k] || []; if (b.contains(document.activeElement) && b.querySelectorAll('input').length === p.length) return;
      b.innerHTML = p.map((c, i) => '<input type="color" data-pal="' + k + ',' + i + '" value="' + c + '" title="Color ' + (i + 1) + '" style="flex:1;min-width:0;height:32px;padding:2px;cursor:pointer">').join('')
        + (p.length < 6 ? '<button class="mv-ib" data-palx="' + k + ',1" title="Add a color">+</button>' : '') + (p.length > 1 ? '<button class="mv-ib" data-palx="' + k + ',-1" title="Remove the last color">&minus;</button>' : '');
    });
  }
  const slider = (k) => { const d = SLIDERS[k]; return '<div class="mv-sl"><div class="mv-sll"><span>' + d[0] + '</span><span data-show="' + k + '"></span></div><input type="range" data-k="' + k + '" min="' + d[1] + '" max="' + d[2] + '" step="' + d[3] + '"></div>'; };

  function build() {
    if (built) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    $('view-mkvideo').innerHTML = `
    <div class="card" style="max-width:none">
      <h3><span id="mvHead">Make Video</span> <span id="mvSongName" style="color:var(--muted);font-weight:normal;font-size:15px"></span></h3>
      <div class="sub mv-lkonly">How each song looks on the TV app, the radio and the visualizer. Pick a song, press play, make it look right, then save it. Nothing here changes your lyric videos.</div>
      <div class="sub mv-vid">Pick a song &mdash; its audio and saved lyric timestamps load on their own. Add a background (your cinemagraph video, or stills),
      style the lyrics, then hit Make Video at the bottom. It renders right here in the browser, so it works on any computer (Chrome or Edge).</div>
      <div class="mv-grid2">
        <div><span class="mv-lab">Artist</span><select id="mvArtist"></select></div>
        <div><span class="mv-lab">Song</span><select id="mvSong"></select></div>
      </div>
      <div class="mv-lkonly" id="mvLookBar" style="margin-top:14px">
        <div class="mv-row" style="flex-wrap:wrap"><button class="btn btn-red mv-sm" id="mvLookSong">Save for this song</button><button class="btn btn-blue mv-sm" id="mvLookArtist2">Save for every song by this artist</button><a class="btn btn-ghost mv-sm" id="mvLookOpen" target="_blank" rel="noopener" style="text-decoration:none">See it in the player</a></div>
        <div class="mv-dim" id="mvLookNow">Pick a song to start.</div>
      </div>
      <div id="mvStatus" class="mv-status mv-vid"></div>
      <div class="save-bar mv-vid" style="margin-top:14px">
        <button class="btn btn-blue mv-sm" id="mvFolderBtn">&#128193; Pick song folder</button>
        <select id="mvSaved" title="Open a project you saved before" style="width:auto;max-width:260px;padding:8px 10px;font-size:13px"><option value="">Saved projects…</option></select>
        <button class="btn btn-ghost mv-sm" id="mvReload" title="Pull the latest saved timestamps">&#8635; Reload timestamps</button>
        <button class="btn btn-ghost mv-sm" id="mvEditTs">Edit timestamps</button>
        <span class="mv-dim" id="mvFolderName">Optional: pick the song's folder to click-add its video / images / MP3 &mdash; finished videos save back into it.</span>
        <input type="file" id="mvDirInput" webkitdirectory multiple style="display:none">
      </div>
      <div id="mvFolder" class="mv-chips"></div>
    </div>
    <div class="card mv-vid" id="mvBasCard" style="max-width:none;margin-top:14px">
      <div class="mv-row" style="flex-wrap:wrap;margin-top:0"><h3 style="margin:0">The basics</h3><span class="mv-dim" style="flex:1;min-width:220px">Drop all five here at once, whatever they\u2019re called. They get sorted and named for you. No background? It uses a soft copy of the album art.</span>
        <button class="btn btn-blue mv-sm" id="mvBasAll">Pick files&hellip;</button><button class="btn btn-ghost mv-sm" id="mvBasCopy" title="Puts copies with the clean names in the song folder you picked, or in Downloads">Save named copies</button><input id="mvBasLink" placeholder="or paste a Dropbox link" style="width:200px"><input type="file" id="mvBasFile" accept="image/*,video/*" style="display:none"></div>
      <div id="mvBasics" class="mv-basics"></div>
    </div>
    <div class="mv-main">
      <div class="mv-left">
        <div class="mv-stagewrap">
          <canvas id="mvCanvas"></canvas>
          <div class="mv-transport"><button class="mv-pp" id="mvPP">&#9654;</button><input type="range" id="mvSeek" min="0" max="1000" value="0"><span id="mvTime" class="mv-time">0:00 / 0:00</span></div>
        </div>
        <div class="mv-row mv-lkonly"><button class="btn btn-ghost mv-sm" data-lkfmt="16">TV / computer</button><button class="btn btn-ghost mv-sm" data-lkfmt="9">Phone</button></div>
        <div class="mv-grip mv-vid" id="mvGrip" title="Drag to make the picture bigger or smaller"></div>
        <div class="mv-work">
        <div class="mv-tabs mv-vid"><button class="on" data-mvtab="lines">Lyric lines</button><button data-mvtab="hooks">&#9986; Hooks <span id="hkCount"></span></button><button data-mvtab="social">&#9745; Social set <span id="soCount"></span></button><span style="flex:1"></span><span class="mv-dim" id="mvSaveMsg" style="align-self:center"></span><button class="btn mv-sm mv-savebtn" id="mvSave" title="Saves the project for this song: pictures, fonts, colors, timing and hooks, so you can come back and change it. It doesn\u2019t make the video file; Make Video does that.">Save my work</button></div>
        <div id="mvLinesPane" class="mv-vid">
        <div class="mv-tsbar hidden" id="mvTsBar">
          <button class="btn btn-blue mv-sm" id="mvTimeIt" title="Listens to the vocal and times every word">&#10024; Time it for me</button>
          <button class="btn btn-ghost mv-sm" id="mvAddLine" title="Add a new lyric line at the current playhead">+ Line at playhead</button>
          <button class="btn btn-ghost mv-sm" id="mvAddGap" title="Clear the screen at the current playhead (instrumental / breath)">+ Clear screen here</button>
          <button class="btn btn-ghost mv-sm" id="mvAddSec" title="Add a section marker at the playhead (e.g. [Chorus]) &mdash; the line before it clears here">+ Section here</button>
          <button class="btn btn-ghost mv-sm" id="mvTsUndo" title="Undo the last lyric edit (Ctrl+Z)">&#8630; Undo</button>
          <button class="btn btn-red mv-sm" id="mvTsSave" disabled>Lyrics saved</button>
        </div>
        <div class="mv-dim" id="mvTimeMsg" style="margin:6px 2px 0;color:var(--warn)"></div>
        <details class="mv-dim mv-tip"><summary>How this works</summary>Fix a line right here: edit the time or the words and press Enter. To re-time by ear, click the line, play, and press <b>Enter</b> the moment it’s sung (&#9201; does the same). Changes show in the preview immediately; <b>Save lyric changes</b> writes them to the song’s timestamps. <b>pieces</b> puts parts of one lyric in different spots. Drag the lyrics on the picture to move them, click a word there to stress it, Space plays and pauses.</details>
        <div id="mvLines" class="mv-lines"></div>
        </div>
        <div id="mvSocialPane" class="hidden">
          <div class="mv-dim" style="margin:8px 2px">Every video the Social Media Planner uses. Checked means it&rsquo;s made. The spots for the short ones are picked for you; <b>move</b> shows them on the hook meter.</div>
          <div class="hk-foot" style="margin:0 0 8px"><button class="btn btn-red mv-sm" id="soGo">Make what&rsquo;s missing</button><span class="mv-dim" id="soNote" style="flex:1"></span></div>
          <div id="soList"></div>
          <div class="mv-dim" id="soMsg" style="margin-top:6px"></div>
        </div>
        <div id="mvHooksPane" class="hidden">
          <div class="hk-bar">
            <button class="btn btn-ghost mv-sm" data-hkadd="quick" title="Add a Quick hook (starts at 15s) at the playhead"><span class="hk-sw" style="background:#4cd08a"></span>+ Quick</button>
            <button class="btn btn-ghost mv-sm" data-hkadd="standard" title="Add a Standard hook (starts at 30s) at the playhead"><span class="hk-sw" style="background:#ff6a4d"></span>+ Standard</button>
            <button class="btn btn-ghost mv-sm" data-hkadd="extended" title="Add an Extended hook (starts at 45s) at the playhead"><span class="hk-sw" style="background:#58b7ff"></span>+ Extended</button>
            <button class="btn btn-blue mv-sm" id="hkSuggest" title="Pick starting spots from the chorus markers, repeated lines and the loud parts">&#10024; Suggest hooks</button>
            <span style="flex:1"></span>
            <span class="mv-dim" id="hkZoomLbl">whole song</span>
            <button class="btn btn-ghost mv-sm" id="hkZoomSel" title="Zoom the timeline to the selected hook">&#128269; Zoom to hook</button>
            <button class="btn btn-ghost mv-sm" id="hkZoomFit" title="Show the whole song">Whole song</button>
          </div>
          <div class="hk-tl"><canvas id="hkCanvas"></canvas></div>
          <div class="mv-dim" style="margin:6px 2px">Click the waveform to jump there &middot; <b>drag the middle</b> of a bar to move it, <b>drag either end</b> to set exactly where it starts and stops (snaps to the lyrics &mdash; hold <b>Shift</b> for free placement) &middot; <b>mouse wheel</b> zooms the timeline, Shift+wheel scrolls it &middot; while the song plays, <b>[</b> and <b>]</b> set the selected hook&rsquo;s start and end right there &middot; &#9654; plays the hook, &#9654;| plays just its last 4 seconds &middot; arrows move it (Alt+arrows trim the end), Delete removes it. Lengths are a guide, not a limit.</div>
          <details class="hk-tips"><summary>How to pick a good hook</summary>
            <div class="mv-dim">Start right on the line people will sing back &mdash; usually the chorus. The first second decides whether someone keeps watching, so skip slow intros and start on a word or a hit, not a breath.
            <b>Quick</b> (about 10&ndash;20s) = the one catchiest line or two. <b>Standard</b> (about 22&ndash;40s) = one full chorus, the everyday post. <b>Extended</b> (about 40&ndash;75s) = the build into the chorus and the chorus itself. Those are guides &mdash; end where the line ends, not on a number.
            Make several from different spots and post them over a few weeks; the ones that get watched to the end tell you which part of the song is the real hook.</div></details>
          <div id="hkList" class="hk-list"></div>
          <div class="hk-foot">
            <label class="mv-chk"><input type="checkbox" id="hk16" checked> 16:9</label>
            <label class="mv-chk"><input type="checkbox" id="hk9" checked> 9:16</label>
            <label class="mv-chk" title="Sound and picture fade out over the last second"><input type="checkbox" id="hkFade" checked> Fade out at the end</label>
            <span style="flex:1"></span>
            <button class="btn btn-ghost mv-sm" id="hkSave">Save hooks</button>
            <button class="btn btn-red mv-sm" id="hkGo">&#127916; Make hooks</button>
            <button class="btn btn-ghost mv-sm hidden" id="hkCancel">Stop</button>
          </div>
          <div class="mv-prog hidden" id="hkProg"><div></div></div>
          <div class="mv-dim" id="hkNow" style="margin-top:6px"></div>
          <div class="mv-dim" id="hkMsg" style="margin-top:4px">Uses this song&rsquo;s backgrounds and lyric look. Both sizes record at the same time, in real time, into a <b>Hooks</b> folder inside the song folder.</div>
        </div>
        </div>
      </div>
      <div>
        <div class="card mv-card mv-vid">
          <h4><span class="n">1</span>Backgrounds</h4>
          ${seg('fmt', [['16', '16:9 &middot; YouTube'], ['9', '9:16 &middot; Shorts']])}
          <label class="mv-chk" style="margin-top:8px"><input type="checkbox" id="mvCv"> <b>Album art opens and closes the video</b></label>
          <div id="mvCvBox" class="hidden" style="border-left:3px solid var(--warn);padding:2px 0 4px 10px;margin-bottom:10px">
            <div class="mv-dim">Album art first, then it dissolves to your background just before the first word. When the singing ends the art comes back, then the logo. It times itself from the lyrics.</div>
            <div class="mv-row"><span style="flex:1;font-size:13px">Art is gone by</span><input class="mv-bgt" id="mvCvGone" title="M:SS. Blank = just before the first word"><button class="btn btn-ghost mv-sm" data-cvnow="cvGone" title="Use the spot where the song is right now">Here</button><button class="mv-ib" data-cvauto="cvGone" title="Back to automatic">&#8634;</button></div>
            <div class="mv-row"><span style="flex:1;font-size:13px">Art starts coming back at</span><input class="mv-bgt" id="mvCvBack" title="M:SS. Blank = when the last word ends"><button class="btn btn-ghost mv-sm" data-cvnow="cvBack" title="Use the spot where the song is right now">Here</button><button class="mv-ib" data-cvauto="cvBack" title="Back to automatic">&#8634;</button></div>
            ${seg('cvFit', [['fit', 'Show all of the art'], ['fill', 'Fill the frame']])}
            ${slider('cvIn')}${slider('cvX')}
            <label class="mv-chk"><input type="checkbox" id="mvCvLogo"> Finish on the Hello Texas Records logo</label>
            ${slider('cvLogoLen')}
            <div class="mv-dim" id="mvCvNote" style="color:var(--warn)"></div>
          </div>
          <span class="mv-lab">Background under the lyrics (no title)</span>
          <div class="mv-dim">Each frame size has its own set. A video loops for its whole slot &mdash; one video = the whole song. Give each one a start time, or tie it to a section: one for the verses, another for <b>every chorus</b>. Sections come from the [Verse] and [Chorus] tags on your lyric sheet.</div>
          <div id="mvBgList" class="mv-bglist"></div>
          <div class="mv-row"><input id="mvLink" placeholder="Paste a Dropbox link (video or image)"><button class="btn btn-ghost mv-sm" id="mvLinkAdd">Add</button></div>
          <div class="mv-row"><label class="btn btn-ghost mv-sm mv-file">Pick file(s)&hellip;<input type="file" id="mvFiles" accept="image/*,video/*" multiple></label>
            <button class="btn btn-ghost mv-sm" id="mvEven" title="Clear all start times and sections">Spread evenly</button></div>
          <span class="mv-lab">Transition between backgrounds</span>
          ${seg('transition', [['dissolve', 'Dissolve'], ['fade', 'Fade (black)']])}
          ${slider('crossfade')}
          <label class="mv-chk"><input type="checkbox" id="mvKen"> Slow zoom on still images</label>
          <span class="mv-lab">Extra end card, optional <span id="mvEndName" style="text-transform:none;letter-spacing:0"></span></span>
          <div class="mv-row"><input id="mvEndLink" placeholder="Dropbox link&hellip;"><label class="btn btn-ghost mv-sm mv-file">Pick&hellip;<input type="file" id="mvEndFile" accept="image/*,video/*"></label><button class="btn btn-ghost mv-sm" id="mvEndClear" title="Remove end card">&#10005;</button></div>
          <div class="mv-dim">Not needed when the album art closes the video.</div><div id="mvEndFadeBox">${slider('endFade')}</div>${slider('endHold')}${slider('introHold')}
          <span class="mv-lab">Logo overlay <span id="mvLogoName"></span></span>
          <div class="mv-dim" style="margin:2px 2px 4px">Covers a corner watermark (e.g. Gemini) with your own logo, the whole video through.</div>
          <div class="mv-row"><input id="mvLogoLink" placeholder="Dropbox link&hellip;"><label class="btn btn-ghost mv-sm mv-file">Pick&hellip;<input type="file" id="mvLogoFile" accept="image/*"></label><button class="btn btn-ghost mv-sm" id="mvLogoClear" title="Remove logo overlay">&#10005;</button></div>
          ${seg('logoPos', [['tl', '&#8598;'], ['tr', '&#8599;'], ['bl', '&#8601;'], ['br', '&#8600;']])}
          ${slider('logoSize')}${slider('logoOpacity')}
          <div class="mv-dim" id="mvFinalLen" style="margin-top:4px"></div>
        </div>
        <div class="card mv-card">
          <h4><span class="n">&#9835;</span><span class="mv-vid">Video style</span><span class="mv-lkonly">The look</span></h4>
          <div class="mv-vid">${seg('viz', [['false', 'Lyric video'], ['true', 'Visualizer']])}</div>
          <div class="mv-dim mv-vid">Visualizer = song cover, scrolling lyrics, title and live spectrum, with the album cover and HTR logo underneath. It fills itself in from the catalog, so there\u2019s nothing to add. Font and UPPERCASE come from <b>Lyrics look</b>.</div>
          <div id="mvVzBox">
          <span class="mv-lab">Energy</span>
          ${slider('vzEnergy')}
          <div class="mv-dim">One slider for the whole mood: how fast things move, how many float by, and how hard it all reacts to the beat.</div>
          <span class="mv-lab">Design</span>
          <div class="mv-fchips">${Object.keys(Z.PRESETS).map((n) => '<span class="mv-fchip" data-vzp="' + n + '">' + n + '</span>').join('')}</div>
          <div class="mv-colors"><label>Accent<input type="color" data-col="vzAccent"></label><label>Second<input type="color" data-col="vzAccent2"></label><label>Backdrop<input type="color" data-col="vzBg"></label></div>
          <span class="mv-lab">Fonts</span>
          <button class="mv-fontbtn" data-fontfor="font" title="Browse fonts"></button>
          <button class="mv-fontbtn" data-fontfor="vzTitleFont" title="Browse fonts" style="margin-top:6px"></button>
          <div class="mv-lkonly">${seg('bold', [['false', 'Regular'], ['true', 'Bold']])}${seg('upper', [['true', 'UPPERCASE'], ['false', 'Normal case']])}<div class="mv-colors"><label>Text color<input type="color" data-col="text"></label></div></div>
          <span class="mv-lab">Panels</span>
          ${seg('vzPanel', [['neon', 'Neon outline'], ['glass', 'Glass'], ['none', 'None']])}
          <span class="mv-lab">Art shape</span>
          ${seg('vzArt', [['square', 'Square'], ['vinyl', 'Spinning record']])}
          <span class="mv-lab">Spectrum</span>
          ${vzSel('vzSpec', Z.SPECTRA)}
          ${vzPalBox('vzBarPal')}
          ${slider('vzBounce')}${slider('vzBars')}
          ${seg('vzCaps', [['true', 'Peak markers'], ['false', 'No peaks']])}
          <span class="mv-lab">Floating things</span>
          ${vzSel('vzPart', Z.PARTICLES)}
          <div class="mv-dim" style="margin-bottom:4px">Mix in a second kind:</div>
          ${vzSel('vzPart2', [['none', 'Nothing else']].concat(Z.PARTICLES))}
          ${vzPalBox('vzPartPal')}
          ${slider('vzDots')}${slider('vzPartSize')}${slider('vzPartSpeed')}
          ${seg('vzPartFront', [['false', 'Behind everything'], ['true', 'In front']])}
          <span class="mv-lab">Behind everything</span>
          ${vzSel('vzBack', Z.BACKS)}
          ${slider('vzBackAmt')}${slider('vzFloor')}
          <span class="mv-lab">Lyrics</span>
          ${slider('vzSung')}
          <div class="mv-dim">Long lines split into even rows on their own. To choose where, type a / between the words in the lyric line.</div>
          <span class="mv-lab">Finish</span>
          ${slider('vzGlow')}${slider('vzRadius')}
          <span class="mv-lab">Show</span>
          ${seg('vzProg', [['true', 'Progress bar'], ['false', 'Hide it']])}
          ${seg('vzSlot', [['brand', 'Album art + HTR logo'], ['none', 'Hide them']])}
          <span class="mv-lab">Use this look for</span>
          <div class="mv-row" style="flex-wrap:wrap"><button class="btn btn-red mv-sm" id="mvLookSong2">This song</button><button class="btn btn-blue mv-sm" id="mvLookArtist">Every song by this artist</button><button class="btn btn-ghost mv-sm" id="mvLookAlbum">Just this album</button></div>
          <div class="mv-row"><select id="mvLookStation"><option value="">Pick a radio station&hellip;</option></select><button class="btn btn-ghost mv-sm" id="mvLookStationGo">That station</button><button class="btn btn-ghost mv-sm" id="mvLookHouse">Everything else</button></div>
          <div class="mv-dim">\u201cEverything else\u201d is the house look. A station look beats it, an artist look beats that, then an album look, and a song\u2019s own look beats them all. Listeners can still change their own copy.</div>
          <div class="mv-row"><select id="mvLookClear"><option value="">Remove a saved look&hellip;</option></select></div>
          <div class="mv-dim">New songs open with it already on, and the radio player uses it too. <a href="https://hellotexasrecords.com/radio/" target="_blank" rel="noopener">Open the radio preview</a></div>
          </div>
        </div>
        <div class="card mv-card" id="mvPlayerCard">
          <h4><span class="n">&#9654;</span>Radio and TV player</h4>
          <span class="mv-lab" style="margin-top:0">What people see first</span>
          <div class="mv-row"><select id="mvStartView"><option value="viz">Maximized: everything</option><option value="lyr">Maximized: album art and lyrics</option><option value="art">Maximized: album art</option><option value="minily">Minimized: album art and lyrics</option><option value="mini">Minimized: album art</option><option value="bar">Minimized: just the bar</option><option value="full">Full screen picture</option></select><select id="mvStartLyr"><option value="on">Lyrics on</option><option value="off">Lyrics off</option></select><button class="btn btn-blue mv-sm" id="mvStartSave">Save</button></div>
          <div class="mv-dim">For anyone who hasn\u2019t picked their own in the player\u2019s Settings.</div>
          <span class="mv-lab">Full screen pictures</span>
          <div class="mv-dim">16:9 fills a TV or computer, 9:16 fills a phone. Anything without one shows the square cover in the middle.</div>
          <select id="mvArtScope" style="margin:6px 0"><option value="songs">Just this song</option><option value="albums">Every song on this album</option><option value="artists">Every song by this artist</option></select>
          <div class="mv-row" style="align-items:flex-start"><div><img id="mvArtW" alt="16:9 picture" style="display:none;width:150px;border-radius:6px;margin-bottom:6px"><br><label class="btn btn-ghost mv-sm mv-file">Pick 16:9&hellip;<input type="file" id="mvArtWf" accept="image/*"></label> <button class="btn btn-ghost mv-sm" id="mvArtWx" title="Remove" style="display:none">&#10005;</button></div>
          <div><img id="mvArtT" alt="9:16 picture" style="display:none;width:60px;border-radius:6px;margin-bottom:6px"><br><label class="btn btn-ghost mv-sm mv-file">Pick 9:16&hellip;<input type="file" id="mvArtTf" accept="image/*"></label> <button class="btn btn-ghost mv-sm" id="mvArtTx" title="Remove" style="display:none">&#10005;</button></div></div>
        </div>
        <div class="card mv-card mv-vid">
          <h4><span class="n">2</span>Lyrics look</h4>
          <span class="mv-lab" style="margin-top:0">Changes apply to</span>
          ${seg('move', [['all', 'All lines'], ['line', 'This line only']])}
          ${slider('size')}${slider('stressSize')}
          <span class="mv-lab">Place</span>
          <div class="mv-zones">${[[15, 18, '&#8598;'], [50, 18, '&#8593;'], [85, 18, '&#8599;'], [15, 50, '&#8592;'], [50, 50, '&#8226;'], [85, 50, '&#8594;'], [15, 82, '&#8601;'], [50, 82, '&#8595;'], [85, 82, '&#8600;']].map((z) => '<button data-zone="' + z[0] + ',' + z[1] + '">' + z[2] + '</button>').join('')}</div>
          ${slider('posX')}${slider('posY')}${slider('tilt')}
          <span class="mv-lab">Lyrics on a sign, a screen or a page</span>
          ${seg('box', [['false', 'Off'], ['true', 'Keep them in a box']])}
          <div id="mvBoxOn">${slider('boxW')}${slider('boxH')}${slider('boxMax')}
          <div class="mv-dim">On the preview: drag the box to move it, a blue corner or an edge to size it, and the yellow knob to slant it. Long lines wrap and shrink to fit. The slow zoom stays off so the picture holds still behind the words. The blue box never shows in the video.</div></div>
          <span class="mv-lab">Layout</span>
          ${seg('ori', [['h', 'Horizontal'], ['v', 'Vertical']])}
          ${slider('vRows')}
          ${seg('align', [['left', 'Left'], ['center', 'Middle'], ['right', 'Right']])}
          <span class="mv-lab">Animation &amp; font</span>
          <select id="mvAnim" style="margin-bottom:6px">${ANIM_FAMILIES.map((f) => '<optgroup label="' + f[1] + '">' + ANIM_STYLES.map((s) => '<option value="' + f[0] + ':' + s[0] + '">' + s[1] + '</option>').join('') + '</optgroup>').join('')}</select>
          <button class="mv-fontbtn" id="mvFontBtn" title="Browse fonts"></button>
          <div id="mvFavChips" class="mv-fchips"></div>
          ${seg('bold', [['false', 'Regular'], ['true', 'Bold']])}
          ${seg('upper', [['true', 'UPPERCASE'], ['false', 'Normal case']])}
          <span class="mv-lab">Colors &amp; outline</span>
          <div class="mv-colors"><label>Text<input type="color" data-col="text"></label><label>Stressed<input type="color" data-col="hi"></label><label>Outline<input type="color" data-col="out"></label></div>
          ${slider('ow')}
          <span class="mv-lab">Timing</span>
          ${slider('offset')}${slider('maxHold')}
          <div class="mv-dim">Gaps and instrumentals come from your timestamps: a line clears at the next [section] or [gap] marker.</div>
        </div>
        <div class="card mv-card mv-vid">
          <h4><span class="n">3</span>Make video</h4>
          ${seg('lyricsOn', [['true', 'With lyrics'], ['false', 'No lyrics (clean)']])}
          ${seg('out', [['16', '16:9'], ['9', '9:16'], ['both', 'Both at once']])}
          <label class="mv-chk"><input type="checkbox" id="mvListen" checked> Play the audio out loud while it records</label>
          <label class="mv-chk" title="Same video at a much lower bitrate - the one to put in Dropbox for an Exclusive on the artist site"><input type="checkbox" id="mvWeb"> Also save an extra-small <b>website copy</b> (optional)</label>
          <div class="save-bar" style="margin-top:6px">
            <button class="btn btn-ghost mv-sm" id="mvTest" title="Records only the first 20 seconds">Quick test (20s)</button>
          </div>
          <button class="btn btn-red mv-go" id="mvGo">&#127916; Make Video</button>
          <button class="btn btn-blue mv-sm" id="mvVizBoth" style="width:100%;margin-top:8px" title="Uses the Visualizer look you picked. Your lyric video settings aren\u2019t touched.">Make both visualizers (16x9 + 9x16)</button>
          <button class="btn btn-ghost mv-sm" id="mvAllFour" style="width:100%;margin-top:8px" title="Lyric 16x9, lyric 9x16, visualizer 16x9, visualizer 9x16">Make all four: lyric videos + visualizers</button>
          <button class="btn btn-ghost mv-sm hidden" id="mvCancel" style="width:100%;margin-top:8px">Cancel render</button>
          <div class="mv-prog hidden" id="mvProg"><div></div></div>
          <div class="mv-dim" id="mvRenderMsg" style="margin-top:8px">Records in real time &mdash; a 3-minute song takes about 3 minutes a video. Saves into your picked folder, or downloads.</div>
        </div>
      </div>
    </div>
    <div id="mvFontDrawer" class="mv-drawer hidden">
      <div class="mv-drhead"><b id="mvFtFor">Fonts</b><span class="mv-dim">click to try it on the preview \u00b7 \u2606 to favorite</span><button class="btn btn-ghost mv-sm" id="mvFtClose">Done</button></div>
      <input id="mvFtSearch" placeholder="Search fonts\u2026">
      <input id="mvFtSample" placeholder="Sample text (blank = the current lyric)">
      <div id="mvFtTabs" class="mv-ftabs"></div>
      <div id="mvFtList" class="mv-ftlist"></div>
      <div class="mv-row" style="margin-top:8px"><input id="mvFtAdd" placeholder="Add any Google Font by exact name (e.g. Rubik Dirt)"><button class="btn btn-blue mv-sm" id="mvFtAddBtn">Add</button></div>
      <div class="mv-dim">Browse them all at <a href="https://fonts.google.com" target="_blank" rel="noreferrer">fonts.google.com</a> \u2014 copy the name, paste it here.</div>
    </div>`;
    cv = $('mvCanvas'); cx = cv.getContext('2d');
    wire();
    setFmt('16');
    built = true;
    requestAnimationFrame(tick);
  }

  // ---------- controls ----------
  function tgtKey() { const i = S.shown >= 0 ? S.shown : S.pick; return i >= 0 && S.lines[i] ? S.lines[i].key : null; }
  const LINE_STYLE_KEYS = ['anim', 'font', 'text', 'hi', 'out', 'ow', 'bold', 'upper'];
  function tgtPiece() { const i = S.shown >= 0 ? S.shown : S.pick, L = S.lines[i], q = L && S.move === 'line' && piecesOf(L); return q ? q[S.piece && S.piece.key === L.key && q[S.piece.n] ? S.piece.n : 0] : null; } // "This line only" + pieces = the piece you clicked last
  function getVal(k) {
    const c = S.cfg, key = tgtKey(), pc = tgtPiece();
    if (pc) { if (k === 'posX') return pc.x; if (k === 'posY') return pc.y; if (k === 'tilt') return pc.r != null ? pc.r : c.tilt; if (k === 'size') return pc.s != null ? pc.s : c.lineSize[key] != null ? c.lineSize[key] : c.size; }
    if (S.move === 'line' && key) {
      if (k === 'size') return c.lineSize[key] != null ? c.lineSize[key] : c.box ? c.boxMax : c.size;
      if (k === 'tilt' && c.linePos[key] && c.linePos[key].r != null) return c.linePos[key].r;
      if ((k === 'posX' || k === 'posY') && c.linePos[key]) return k === 'posX' ? c.linePos[key].x : c.linePos[key].y;
      if (LINE_STYLE_KEYS.indexOf(k) >= 0 && c.lineStyle[key] && c.lineStyle[key][k] != null) return c.lineStyle[key][k];
    }
    return c[k];
  }
  function setVal(k, v) {
    const c = S.cfg, key = tgtKey(), pc = tgtPiece(), pk = { posX: 'x', posY: 'y', tilt: 'r', size: 's' }[k];
    if (pc && pk) pc[pk] = v;
    else if (S.move === 'line' && key && (k === 'size' || k === 'posX' || k === 'posY' || k === 'tilt')) {
      const fresh = c.lineSize[key] == null && !c.linePos[key] && !c.lineStyle[key];
      if (k === 'size') c.lineSize[key] = v;
      else { const p = c.linePos[key] || { x: c.posX, y: c.posY }; p[k === 'posX' ? 'x' : k === 'posY' ? 'y' : 'r'] = v; c.linePos[key] = p; }
      if (fresh) renderLines();
    } else if (S.move === 'line' && key && LINE_STYLE_KEYS.indexOf(k) >= 0) {
      const fresh = c.lineSize[key] == null && !c.linePos[key] && !c.lineStyle[key];
      c.lineStyle[key] = c.lineStyle[key] || {}; c.lineStyle[key][k] = v;
      if (fresh) renderLines();
    } else c[k] = v;
    S.dirty = true;
  }
  function setPos(x, y, key, piece) {
    const c = S.cfg, pc = piece || (key && tgtPiece());
    if (pc) { pc.x = x; pc.y = y; }
    else if (S.move === 'line' && key) { const fresh = c.lineSize[key] == null && !c.linePos[key]; c.linePos[key] = Object.assign({}, c.linePos[key], { x: x, y: y }); if (fresh) renderLines(); }
    else { c.posX = x; c.posY = y; }
    S.dirty = true; syncControls();
  }
  function segVal(g) {
    if (g === 'fmt') return S.fmt; if (g === 'move') return S.move; if (g === 'out') return S.out;
    if (g === 'lyricsOn') return String(S.lyricsOn);
    if (g === 'bold') { const b = getVal('bold'); return String(b == null ? fontWeight() >= 700 : b); }
    if (g === 'upper') return String(getVal('upper'));
    return String(S.cfg[g]);
  }
  function segSet(g, v) {
    if (S.rec && (g === 'out' || g === 'lyricsOn')) return;
    if (g === 'fmt') setFmt(v);
    else if (g === 'move') S.move = v;
    else if (g === 'out') S.out = v;
    else if (g === 'lyricsOn') S.lyricsOn = v === 'true';
    else if (g === 'upper') { setVal('upper', v === 'true'); renderDrawer(); }
    else if (g === 'bold') { setVal('bold', v === 'true'); ensureCurrentFont(); renderDrawer(); }
    else if (g === 'box') { const c = S.cfg; c.box = v === 'true'; if (c.box && !c.boxed) { c.boxed = 1; c.posX = c.posY = 50; } S.dirty = true; }
    else if (g === 'viz' || g === 'vzProg' || g === 'vzCaps' || g === 'vzPartFront') { S.cfg[g] = v === 'true'; S.dirty = true; }
    else { S.cfg[g] = v; S.dirty = true; }
    syncControls();
  }
  function syncControls() {
    if (!built) return;
    document.querySelectorAll('#view-mkvideo .mv-seg').forEach((s) => { const v = segVal(s.dataset.g); s.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); });
    document.querySelectorAll('#view-mkvideo [data-k]').forEach((r) => { const k = r.dataset.k, v = +getVal(k); if (document.activeElement !== r) r.value = v; const sh = document.querySelector('#view-mkvideo [data-show="' + k + '"]'); if (sh) sh.textContent = SLIDERS[k][4](v); });
    document.querySelectorAll('#view-mkvideo [data-col]').forEach((i) => { i.value = getVal(i.dataset.col); });
    $('mvAnim').value = getVal('anim'); renderFontBtn(); $('mvKen').checked = !!S.cfg.kenburns;
    if ($('mvVzBox')) $('mvVzBox').classList.toggle('hidden', !S.cfg.viz);
    document.querySelectorAll('#view-mkvideo [data-sel]').forEach((e) => { const v = S.cfg[e.dataset.sel]; e.value = v === 'line' ? 'scope' : v; }); vzPalFill();
    if (S.cfg.viz) { if (S.cfg.vzTitleFont) ensureFont(S.cfg.vzTitleFont, 400); ensureFont(S.cfg.font, 400); ensureFont(S.cfg.font, 700); }
    const own = S.move === 'line'; $('mvBoxOn').style.display = S.cfg.box ? '' : 'none';
    document.querySelector('#view-mkvideo [data-k="size"]').parentElement.style.display = S.cfg.box && !own ? 'none' : '';
    const fl = $('mvFinalLen');
    if (fl) fl.textContent = S.total ? ('Final video length: ' + fmtS(finalLen()) + ' \u2014 song itself is ' + fmtS(S.total)) : '';
    storyNote();
    const k = tgtKey();
    document.querySelector('#view-mkvideo [data-show="size"]').previousElementSibling.textContent = (S.move === 'line' ? (tgtPiece() ? 'Caption size (this piece)' : k ? 'Caption size (this line)' : 'Caption size (pick a line)') : 'Caption size (all lines)');
  }
  // where the lyrics sit and how big they are belongs to each shape; fonts, colors and everything else are shared
  const LAY = ['size', 'posX', 'posY', 'linePos', 'lineSize', 'ori', 'vRows', 'align', 'tilt', 'box', 'boxW', 'boxH', 'boxMax', 'boxed'];
  const LAYD = { tilt: 0, box: false, boxW: 60, boxH: 30, boxMax: 14, boxed: undefined }; // a layout saved before these existed must not pick them up from the other shape
  const layOf = (f) => (f !== S.fmt && S.lay[f]) || S.cfg;
  const layGet = () => { const o = {}; LAY.forEach((k) => { o[k] = S.cfg[k]; }); return o; };
  function layDraw(fmt, fn) { const L = fmt !== S.fmt && S.lay[fmt]; if (!L) return fn(); const keep = layGet(); Object.assign(S.cfg, LAYD, L); try { fn(); } finally { Object.assign(S.cfg, keep); } }
  function setFmt(f) {
    if (S.fmt !== f && S.song && !S.looksMode) { S.lay[S.fmt] = clone(layGet()); if (S.lay[f]) Object.assign(S.cfg, LAYD, clone(S.lay[f])); S.fmt = f; if (built) { renderLines(); syncControls(); } }
    S.fmt = f;
    const [W, H] = SIZES[f]; cv.width = W * PREVIEW_SCALE; cv.height = H * PREVIEW_SCALE;
    cv.classList.toggle('v', f === '9'); document.querySelector('#view-mkvideo .mv-left').classList.toggle('tall', f === '9');
    renderBg(); renderEnd(); renderLogo(); renderFolder(); storyNote();
  }

  // ---------- lines list ----------
  function renderLines() {
    const box = $('mvLines'); if (!box) return;
    const tb = $('mvTsBar'); if (tb) tb.classList.toggle('hidden', !S.song);
    const sv = $('mvTsSave'); if (sv) { sv.disabled = !S.tsDirty; sv.textContent = S.tsDirty ? '\u25cf Save lyric changes' : 'Lyrics saved'; }
    if (!S.song) { box.innerHTML = '<div class="mv-dim" style="padding:12px">Pick a song above.</div>'; return; }
    if (!S.ev.length) { box.innerHTML = '<div class="mv-dim" style="padding:12px">No saved timestamps for this song yet &mdash; stamp them in Lyric Timestamps (button above), save, then Reload timestamps. Or add lines right here with <b>+ Line at playhead</b>.</div>'; return; }
    const c = S.cfg, li = {};
    S.lines.forEach((L, i) => { li[L.evId] = i; });
    const keep = box.scrollTop, sx = {}; sectionsOf().forEach((x) => { if (x.own) return; const l = S.lines.find((y) => y.start >= x.s - 0.05 && y.start < x.e); if (l) sx[l.evId] = x.name; });
    box.innerHTML = S.ev.map((e) => {
      const i = li[e.id], L = i != null ? S.lines[i] : null;
      const own = L && (c.linePos[L.key] || c.lineSize[L.key] != null || c.lineStyle[L.key]);
      return (sx[e.id] ? '<div class="mv-sec">' + esc(sx[e.id]) + '</div>' : '') + '<div class="mv-line' + (e.marker ? ' mk' : '') + (e.id === S.sel ? ' pick' : '') + '" data-ev="' + e.id + '"' + (i != null ? ' data-li="' + i + '"' : '') + '>'
        + '<input class="mv-lt" data-evt="' + e.id + '" value="' + fmtT(e.t) + '" title="Start time (M:SS.s) \u2014 type a new one and press Enter">'
        + '<button class="mv-ib" data-evnow="' + e.id + '" title="Set to the current playhead (or select the row and press Enter while it plays)">&#9201;</button>'
        + '<button class="mv-ib" data-evn="' + e.id + ',-0.1" title="0.1s earlier">&minus;</button><button class="mv-ib" data-evn="' + e.id + ',0.1" title="0.1s later">+</button>'
        + '<input class="mv-lx" data-evx="' + e.id + '" value="' + esc(e.text) + '" title="' + (e.marker ? 'Section / [gap] marker \u2014 the lyric before it clears here' : 'Lyric text \u2014 fix spelling or missing words, press Enter') + '">'
        + (own ? '<span class="mv-tag" title="This line has its own size/position">own look</span><button class="mv-ib" data-reset="' + i + '" title="Reset this line to the all-lines look">&#8634;</button>' : '')
        + (e.marker ? '' : '<button class="mv-ib" data-evclr="' + e.id + '" title="Clear the screen after this line (adds a [gap]; if the song is playing inside this line, it lands at the playhead)">&#8676;&#8677;</button>'
          + '<button class="mv-ib' + (S.wOpen === e.id ? ' on' : '') + '" data-evw="' + e.id + '" title="Move single words: drag them, tap them in, or take out a pause">words</button>'
          + '<button class="mv-ib' + (S.pOpen === e.id || piecesOf(L) ? ' on' : '') + '" data-evp="' + e.id + '" title="Put parts of this lyric in different spots on the screen. It stays one lyric, so nothing leaves until all of it has been sung">pieces</button>'
          + '<button class="mv-ib" data-evsplit="' + e.id + '" title="Split into two lines. Click in the words where you want the cut first (or press Shift+Enter there); otherwise it cuts at the comma. The comma goes away and the new line gets a capital">&#9986;</button>'
          + '<button class="mv-ib" data-evmerge="' + e.id + '" title="Merge the next line into this one (it becomes a second row of this caption)">&#8681;</button>')
        + '<button class="mv-ib" data-evdel="' + e.id + '" title="Delete this line">&#10005;</button></div>' + (L && S.wOpen === e.id && L.words.some((w) => !w.br) ? wordsPanel(L) : L && S.pOpen === e.id ? piecesPanel(L) : '');
    }).join('');
    box.scrollTop = keep;
    S._marked = null;
  }
  // ---------- lyric edits (saved back to data/lyrics/<song>-timestamps.txt) ----------
  function evById(id) { return S.ev.find((e) => e.id === +id); }
  function piecesKeep(q, o, L) { // the words of a line changed: keep each cut next to the word it was next to
    if (!q.p) return q; const w = (x) => (x.br ? '/' : x.w), a = o.words.map(w), b = L.words.map(w), d = b.length - a.length; if (a.join(' ') === b.join(' ')) return q;
    let same = 0; while (same < a.length && same < b.length && a[same] === b[same]) same++;
    const seen = {}, p = q.p.map((k) => Object.assign({}, k, { i: k.i <= same ? k.i : Math.max(same, k.i + d) })).filter((k, n) => (n === 0 || k.i > 0 && k.i < b.length) && !seen[k.i] && (seen[k.i] = 1));
    if (p.length > 1) return Object.assign({}, q, { p: p }); if (q.auto) return null; q = Object.assign({}, q); delete q.p; return q;
  }
  function tsPush() { S.tsHist.push(JSON.stringify({ ev: S.ev, lp: S.cfg.linePos, ls: S.cfg.lineSize, st: S.cfg.stress, lst: S.cfg.lineStyle, wj: S.wjs, lay: S.lay, fmt: S.fmt })); if (S.tsHist.length > 100) S.tsHist.shift(); }
  function tsCommit() {
    // carry per-line looks (position / size / stressed words / style overrides) over to the edited line's new key
    const oldK = {}; S.lines.forEach((L) => { oldK[L.evId] = L; });
    S.ev.sort((a, b) => a.t - b.t);
    S.lines = deriveLines(S.ev);
    const c = S.cfg, lp = {}, ls = {}, st = {}, lst = {};
    S.lines.forEach((L) => {
      const o = oldK[L.evId]; if (!o) return;
      if (c.linePos[o.key]) lp[L.key] = piecesKeep(c.linePos[o.key], o, L); if (!lp[L.key]) delete lp[L.key];
      if (c.lineSize[o.key] != null) ls[L.key] = c.lineSize[o.key];
      if (c.lineStyle[o.key]) lst[L.key] = c.lineStyle[o.key];
      Object.keys(c.stress).forEach((k) => { const cut = k.lastIndexOf(':'); if (k.slice(0, cut) === o.key && +k.slice(cut + 1) < L.words.length) st[L.key + ':' + k.slice(cut + 1)] = c.stress[k]; });
    });
    const oth = S.lay[S.fmt === '16' ? '9' : '16']; if (oth) { const p2 = {}, s2 = {}; S.lines.forEach((L) => { const o = oldK[L.evId]; if (!o) return; if ((oth.linePos || {})[o.key]) { p2[L.key] = piecesKeep(oth.linePos[o.key], o, L); if (!p2[L.key]) delete p2[L.key]; } if ((oth.lineSize || {})[o.key] != null) s2[L.key] = oth.lineSize[o.key]; }); oth.linePos = p2; oth.lineSize = s2; }
    c.linePos = lp; c.lineSize = ls; c.stress = st; c.lineStyle = lst; renderBg();
    S.tsDirty = true; S.dirty = true; S.shown = -1; S._marked = null;
    renderLines(); syncControls();
  }
  function tsUndo() {
    if (!S.tsHist.length) return toast('Nothing to undo', true);
    const h = JSON.parse(S.tsHist.pop());
    S.ev = h.ev; if (h.lay) { const o = S.fmt === '16' ? '9' : '16', L = h.fmt === S.fmt ? h.lay[o] : { linePos: h.lp, lineSize: h.ls }; if (S.lay[o] && L) Object.assign(S.lay[o], { linePos: L.linePos, lineSize: L.lineSize }); if (h.fmt !== S.fmt) { h.lp = (h.lay[S.fmt] || S.cfg).linePos; h.ls = (h.lay[S.fmt] || S.cfg).lineSize; } }
    S.cfg.linePos = h.lp; S.cfg.lineSize = h.ls; S.cfg.stress = h.st; S.cfg.lineStyle = h.lst || {};
    if ('wj' in h) { if (JSON.stringify(h.wj) !== JSON.stringify(S.wjs)) S.wDirty = true; S.wjs = h.wj; S.flat = h.wj ? flatWords(h.wj) : null; }
    S.lines = deriveLines(S.ev); S.tsDirty = true; renderLines(); syncControls();
  }
  const now10 = () => Math.round(((audio.currentTime || 0) + S.cfg.offset) * 10) / 10;
  function evSetTime(id, t) { const e = evById(id); if (!e || t == null || isNaN(t)) { renderLines(); return; } tsPush(); e.t = Math.max(0, Math.round(t * 10) / 10); tsCommit(); }
  function evSetText(id, tx) {
    const e = evById(id); tx = String(tx || '').trim();
    if (!e || tx === e.text) return;
    if (!tx) { renderLines(); return toast('Empty line \u2014 use \u2715 to delete it instead', true); }
    tsPush(); e.text = tx; e.marker = isMarker(tx); tsCommit();
  }
  function evDel(id) { const i = S.ev.findIndex((e) => e.id === +id); if (i < 0) return; tsPush(); S.ev.splice(i, 1); if (S.sel === +id) S.sel = null; tsCommit(); }
  // merge the next lyric line into this one as a second row ("a / b")
  function evMerge(id) {
    const e = evById(id); if (!e) return;
    const ord = S.ev.slice().sort((a, b) => a.t - b.t), n = ord[ord.indexOf(e) + 1];
    if (!n) return toast('This is the last line \u2014 nothing to merge', true);
    if (n.marker) return toast('A ' + n.text + ' marker sits right after this line \u2014 delete it first if you really want them together', true);
    const la = lineOf(e.id), lb = lineOf(n.id), ats = la && lb ? wordsOf(la).concat(wordsOf(lb)).map((w) => w.at) : null;
    tsPush(); e.text = e.text + ' / ' + n.text; S.ev.splice(S.ev.indexOf(n), 1); S.sel = e.id;
    if (ats && !wordRun(e.text.split(/\s+/).filter((w) => w && w !== '/' && w !== '|'), e.t, S.flat)) wordsPut(e, ats); // timed by hand: remember when the second half starts
    tsCommit();
    toast('Merged \u2014 the caption now shows two rows');
  }
  // split a caption in two. Where: the cursor if it's in the words, else a / or comma, else the middle. The second half starts when it's really sung.
  function cutAt(text, caret) {
    const sp = []; for (let i = 1; i < text.length - 1; i++) if (text[i] === ' ') sp.push(i); if (!sp.length) return -1;
    if (caret > 0 && caret < text.length) return sp.reduce((a, b) => (Math.abs(b - caret) < Math.abs(a - caret) ? b : a));
    const sl = text.indexOf(' / '); if (sl > 0) return sl;
    const mid = text.length / 2, near = (l) => l.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a)), cm = sp.filter((i) => /[,;:.!?\u2014-]/.test(text[i - 1])); return near(cm.length ? cm : sp);
  }
  function splitLine(text, caret, t, end, flat) { // -> [first, second, when the second starts]
    const i = cutAt(text, caret); if (i < 0) return null;
    const a = text.slice(0, i).replace(/[\s/]+$/, ''), b = text.slice(i).replace(/^[\s/]+/, ''), real = (x) => x.split(/\s+/).filter((w) => w && w !== '/' && w !== '|'); if (!a || !b) return null;
    const wt = wordTimes(real(a).concat(real(b)), t, flat); let at = wt ? wt[real(a).length].t : t + Math.min(end - t, 8) * (a.length / text.length);
    at = Math.round(clamp(at, t + 0.1, Math.max(t + 0.1, end - 0.1)) * 10) / 10;
    const tidy = (x) => x.replace(/[,\s]+(["'\u201d\u2019)]*)$/, '$1'), cap = (x) => x.replace(/^([^\p{L}\p{N}]*)(\p{Ll})/u, (m, p, c) => p + c.toUpperCase()); // Steve's house style: no comma left hanging, and a new line starts with a capital
    return [tidy(a), cap(tidy(b)), at];
  }
  let caretAt = { id: 0, pos: 0 };
  function evSplit(id) {
    const e = evById(id); if (!e || e.marker) return; const n = S.ev.slice().sort((a, b) => a.t - b.t).find((x) => x.t > e.t);
    const q = splitLine(e.text, caretAt.id === +id ? caretAt.pos : 0, e.t, n ? n.t : e.t + 6, S.flat); caretAt = { id: 0, pos: 0 };
    if (!q) return toast('That line is only one word', true);
    tsPush(); e.text = q[0]; const x = { id: ++_uid, t: q[2], text: q[1], marker: false }; S.ev.push(x); S.sel = x.id; tsCommit();
  }
  // "Time it for me": hand the words to the aligner, then load what comes back
  async function timeIt() {
    if (!S.song) return toast('Pick a song first', true); if (!B().alignSong) return;
    if (S.ev.length && !confirm('Time these lyrics again from the audio? What\u2019s here now gets replaced when it\u2019s done (Undo brings it back).')) return;
    const song = S.song, mine = S.lines.map((L) => L.text).join('\n'), btn = $('mvTimeIt'); btn.disabled = true;
    const say = (m) => { if (S.song === song) $('mvTimeMsg').textContent = m; };
    try {
      const words = mine || (await B().lyricsOf(song)); if (!words) { say(''); return toast('No lyrics saved for this song yet. Paste them in Lyrics / Timestamps first.', true); }
      await B().alignSong(song, words, say); if (S.song !== song) return toast(song.title + ' is timed');
      const before = S.ev.length ? { ev: S.ev, lp: S.cfg.linePos, ls: S.cfg.lineSize, st: S.cfg.stress, lst: S.cfg.lineStyle, wj: S.wjs } : null;
      await loadTimestamps(); if (before) S.tsHist.push(JSON.stringify(before)); S.statusBits[0] = [true, S.lines.length + ' lyric lines, every word timed']; showStatus(); if (!S.sheet && B().lyricsOf) S.sheet = await B().lyricsOf(song); renderLines(); renderBg(); syncControls(); say(S.skipped.length ? 'On the lyric sheet but not sung in this recording, so left out (' + S.skipped.length + '): ' + S.skipped.join(' / ') : ''); toast('Every word is timed. Press play and see.');
    } catch (e) { say(''); toast('Timing didn\u2019t work: ' + e.message, true); } finally { btn.disabled = false; }
  }
  // ---------- moving single words: a strip under the line with every word on it ----------
  const wordsOf = (L) => L.words.filter((w) => !w.br), lineOf = (id) => S.lines.find((L) => L.evId === +id), sameKey = (tx) => tx.split(/\s+/).map(wkey).filter(Boolean).join(' ');
  function wordsPut(e, ats) { // write new start times for one line's words (no undo step or redraw here)
    const toks = e.text.split(/\s+/).filter((w) => w && w !== '/' && w !== '|'); if (toks.length !== ats.length) return;
    let run = wordRun(toks, e.t, S.flat);
    if (!run) { // timed by hand, so there was no word list for it yet
      S.wjs = S.wjs || { v: 1, lines: [] }; S.wjs.lines.push({ text: e.text, score: 1, words: toks.map((w) => [w, 0, 0]) }); S.flat = flatWords(S.wjs);
      run = S.flat.slice(-toks.filter(wkey).length); if (run.length !== toks.length) return;
    }
    const r2 = (x) => Math.round(x * 100) / 100, tail = Math.max(0.3, Math.min(3, run[run.length - 1].e - run[run.length - 1].t));
    e.t = Math.max(0, Math.round(ats[0] * 10) / 10);
    run.forEach((f, i) => { const a = i ? Math.max(ats[i], e.t + i * 0.01) : e.t; f.t = f.w[1] = r2(a); f.e = f.w[2] = r2(i + 1 < ats.length ? Math.max(a + 0.05, ats[i + 1] - 0.02) : a + tail); f.L.score = 1; });
    S.wDirty = true;
  }
  function wordsSet(id, ats) { const e = evById(id); if (!e) return; tsPush(); wordsPut(e, ats); S.sel = e.id; tsCommit(); }
  function wordsSmooth(id) { // take the holes out: any wait much longer than this line's usual pace becomes the usual pace
    const L = lineOf(id); if (!L) return; const a = wordsOf(L).map((w) => w.at), g = a.slice(1).map((x, i) => x - a[i]).sort((x, y) => x - y); if (!g.length) return;
    const pace = clamp(g[Math.floor((g.length - 1) / 2)], 0.18, 0.6), out = [a[0]]; for (let i = 1; i < a.length; i++) { const d = a[i] - a[i - 1]; out.push(out[i - 1] + (d > pace * 1.6 || d < 0.08 ? pace : d)); } wordsSet(id, out);
  }
  function wordsCopy(id) { // same words sung again elsewhere: give them this line's rhythm, each from its own start
    const L = lineOf(id), k = sameKey(L.text), a = wordsOf(L).map((w) => w.at - L.start), twins = S.lines.filter((x) => x !== L && sameKey(x.text) === k && wordsOf(x).length === a.length).map((x) => x.evId); if (!twins.length) return;
    tsPush(); twins.concat(L.evId).forEach((t) => { const e = evById(t); wordsPut(e, a.map((x) => e.t + x)); }); tsCommit(); toast('Same rhythm on ' + twins.length + ' more line' + (twins.length > 1 ? 's' : ''));
  }
  function wordsRange(L) { const w = wordsOf(L), z = w[w.length - 1].at; return [L.start - 0.4, Math.max(z + 0.6, Math.min(L.end, L.start + Math.max(4, (z - L.start) * 1.4 + 1)))]; }
  function wordsPanel(L) {
    const w = wordsOf(L), [a, z] = wordsRange(L), k = sameKey(L.text), twins = S.lines.filter((x) => x !== L && sameKey(x.text) === k).length, tap = S.tap && S.tap.id === L.evId ? S.tap : null;
    return '<div class="mv-wp" data-wp="' + L.evId + '"><div class="mv-wbar">' + w.map((x, i) => '<span class="mv-wd' + (i % 2 ? ' lo' : '') + (tap && i < tap.at.length ? ' ok' : '') + '" data-wi="' + i + '" style="left:' + ((x.at - a) / (z - a) * 100).toFixed(2) + '%">' + esc(x.w) + '</span>').join('') + '<i class="mv-wph"></i></div><div class="mv-row" style="flex-wrap:wrap;margin:6px 0 0">'
      + (tap ? '<button class="btn btn-red mv-sm" data-wa="hit">Tap: <b>' + esc((w[tap.at.length] || { w: '' }).w) + '</b></button><button class="btn btn-ghost mv-sm" data-wa="stop">Cancel</button><span class="mv-dim">Hit the space bar as each word is sung.</span>'
        : '<button class="btn btn-ghost mv-sm" data-wa="play">&#9654; Hear it</button><button class="btn btn-blue mv-sm" data-wa="tap">Tap the words</button><button class="btn btn-ghost mv-sm" data-wa="smooth" title="Closes up any long waits between words">Take out the pauses</button>'
          + (twins ? '<button class="btn btn-ghost mv-sm" data-wa="copy" title="Every other line with these same words gets this rhythm, from its own start time">Use on the other ' + twins + ' like it</button>' : '') + '<span class="mv-dim">Drag a word to move it.</span>') + '</div></div>';
  }
  // ---- pieces: one lyric, several spots ----
  const layBoth = (fn) => { fn(S.cfg); const o = S.lay[S.fmt === '16' ? '9' : '16']; if (o) { o.linePos = o.linePos || {}; fn(o); } }; // cuts are the same in both shapes, spots are not
  const spot = (n, of) => { const f = of > 1 ? n / (of - 1) : 0; return { x: 28 + 44 * f, y: 24 + 52 * f }; }; // top left to bottom right
  function cutsSet(L, cuts) { // cuts = index of the first word of every piece after the first
    cuts = Array.from(new Set(cuts)).filter((i) => i > 0 && i < L.words.length).sort((a, b) => a - b); tsPush();
    layBoth((c) => {
      const was = c.linePos[L.key], old = piecesOf(L, c) || []; if (!cuts.length) { if (was) { delete was.p; if (was.auto) delete c.linePos[L.key]; } return; }
      const at = [0].concat(cuts), fresh = !old.length || old.length === 2 && at.length === 2; // moving the one cut keeps the two spots
      const p = at.map((i, n) => Object.assign({}, fresh && old[n] ? old[n] : old.find((q) => q.i === i) || spot(n, at.length), { i: i }));
      c.linePos[L.key] = Object.assign({}, was || { x: c.posX, y: c.posY, auto: 1 }, { p: p });
    });
    S.piece = { key: L.key, n: 0 }; S.dirty = true; if (!audio.paused) audio.pause(); S.previewT = null; S.shown = -1; jumpToLine(S.lines.indexOf(L));
  }
  function piecesOpen(id) {
    const L = lineOf(id), e = evById(id); if (!L) return; if (S.pOpen === id) { S.pOpen = null; caretAt = { id: 0, pos: 0 }; return renderLines(); }
    S.pOpen = id; S.wOpen = null; wordTapStop(); const at = caretAt.id === id ? caretAt.pos : 0; caretAt = { id: 0, pos: 0 };
    if (piecesOf(L)) return jumpToLine(S.lines.indexOf(L));
    const br = L.words.map((w, i) => (w.br ? i + 1 : 0)).filter(Boolean); if (br.length) return cutsSet(L, br);
    if (at > 0 && at < e.text.length) { const i = cutAt(e.text, at), n = i > 0 ? Z.cleanLine(e.text.slice(0, i)).split(/\s+/).filter(Boolean).length : 0; if (n > 0 && n < L.words.length) return cutsSet(L, [n]); }
    jumpToLine(S.lines.indexOf(L));
  }
  const pieceTwins = (L) => { const k = sameKey(L.text); return S.lines.filter((x) => x !== L && sameKey(x.text) === k && x.words.length === L.words.length); };
  function piecesPanel(L) {
    const p = piecesOf(L), cut = p ? p.map((q) => q.i) : [], tw = p ? pieceTwins(L).length : 0; let prev = false;
    return '<div class="mv-pcs" data-pp="' + L.evId + '"><div class="mv-pw">' + L.words.map((w, i) => { if (w.br) return ''; const c = cut.indexOf(i) > 0, g = prev ? '<button class="mv-pg' + (c ? ' on' : '') + '" data-pcut="' + i + '" title="' + (c ? 'Take this cut out' : 'Cut here') + '">' + (c ? '&#9986;' : '') + '</button>' : ''; prev = true; return g + '<span>' + esc(w.w) + '</span>'; }).join('') + '</div><div class="mv-row" style="flex-wrap:wrap;margin:6px 0 0">'
      + (p ? '<button class="btn btn-ghost mv-sm" data-pa="off">Back to one block</button>' + (tw ? '<button class="btn btn-ghost mv-sm" data-pa="copy" title="Every other line with these same words gets the same pieces in the same spots">Use on the other ' + tw + ' like it</button>' : '')
        + '<span class="mv-dim">Drag each piece on the picture. To size or slant one piece, click it, then pick <b>This line only</b> under Lyrics look.</span>' : '<span class="mv-dim">Click between two words to cut there. Then drag each piece on the picture.</span>') + '</div></div>';
  }
  function wirePieces() {
    $('mvLines').addEventListener('click', (e) => {
      const o = e.target.closest('[data-evp]'); if (o) { e.stopImmediatePropagation(); piecesOpen(+o.dataset.evp); const pn = $('mvLines').querySelector('.mv-pcs'), box = $('mvLines'); if (pn) { const y = pn.previousElementSibling.offsetTop; if (y < box.scrollTop || pn.offsetTop + pn.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = y - 4; } return; }
      const pn = e.target.closest('[data-pp]'); if (!pn) return; e.stopImmediatePropagation(); const L = lineOf(+pn.dataset.pp); if (!L) return; const p = piecesOf(L), cuts = p ? p.slice(1).map((q) => q.i) : [];
      const g = e.target.closest('[data-pcut]'); if (g) { const i = +g.dataset.pcut, k = cuts.indexOf(i); if (k >= 0) cuts.splice(k, 1); else cuts.push(i); return cutsSet(L, cuts); }
      const a = e.target.closest('[data-pa]'); if (!a) return; if (a.dataset.pa === 'off') return cutsSet(L, []);
      const tw = pieceTwins(L); tsPush(); layBoth((c) => { const src = c.linePos[L.key]; if (src) tw.forEach((x) => { c.linePos[x.key] = clone(src); }); }); S.dirty = true; renderLines(); toast('Same pieces on ' + tw.length + ' more line' + (tw.length > 1 ? 's' : ''));
    }, true);
  }
  function playLine(L, lead) { ensureGraph(); S.previewT = null; H.play = null; audio.currentTime = Math.max(0, L.start - S.cfg.offset - lead); S.stopAt = Math.min(wordsRange(L)[1] - S.cfg.offset + 0.4, S.total || 1e9); audio.play().catch((e) => toast('Audio: ' + e.message, true)); }
  function wordTapStop() { S.tap = null; }
  function wordTap() {
    const T = S.tap, L = T && lineOf(T.id); if (!L) return wordTapStop(); T.at.push((audio.currentTime || 0) + S.cfg.offset);
    if (T.at.length >= wordsOf(L).length) { S.tap = null; S.stopAt = audio.currentTime + 1; wordsSet(L.evId, T.at); } else renderLines();
  }
  function wireWords() {
    const box = $('mvLines');
    box.addEventListener('click', (e) => {
      const o = e.target.closest('[data-evw]'); if (o) { e.stopImmediatePropagation(); const id = +o.dataset.evw; wordTapStop(); S.pOpen = null; S.wOpen = S.wOpen === id ? null : id; renderLines(); const pn = box.querySelector('.mv-wp'); if (pn) { const row = pn.previousElementSibling, y = row.offsetTop; if (y < box.scrollTop || pn.offsetTop + pn.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = y - 4; } return; }
      const pn = e.target.closest('[data-wp]'); if (!pn) return; e.stopImmediatePropagation(); const b = e.target.closest('[data-wa]'), id = +pn.dataset.wp, L = lineOf(id); if (!b || !L) return; b.blur();
      const a = b.dataset.wa; if (a === 'play') playLine(L, 0.8); else if (a === 'smooth') wordsSmooth(id); else if (a === 'copy') wordsCopy(id); else if (a === 'hit') wordTap(); else if (a === 'stop') { wordTapStop(); audio.pause(); renderLines(); }
      else if (a === 'tap') { S.tap = { id: id, at: [] }; playLine(L, 2); S.stopAt = null; renderLines(); }
    }, true);
    box.addEventListener('pointerdown', (e) => {
      const d = e.target.closest('[data-wi]'); if (!d || S.tap) return; e.preventDefault(); e.stopPropagation(); const pn = d.closest('[data-wp]'), id = +pn.dataset.wp, L = lineOf(id), i = +d.dataset.wi, bar = d.parentElement.getBoundingClientRect(), [a, z] = wordsRange(L), at = wordsOf(L).map((w) => w.at), x0 = e.clientX, t0 = at[i]; let moved = false;
      d.setPointerCapture(e.pointerId); d.classList.add('drag');
      d.onpointermove = (m) => { if (Math.abs(m.clientX - x0) > 2) moved = true; at[i] = clamp(t0 + (m.clientX - x0) / bar.width * (z - a), i ? at[i - 1] + 0.05 : Math.max(0, a), i + 1 < at.length ? at[i + 1] - 0.05 : z); d.style.left = ((at[i] - a) / (z - a) * 100) + '%'; };
      d.onpointerup = d.onpointercancel = () => { d.onpointermove = null; d.classList.remove('drag'); if (moved) wordsSet(id, at); };
    });
    window.addEventListener('keydown', (e) => {
      if (!S.tap || $('view-mkvideo').classList.contains('hidden')) return;
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) wordTap(); }
      if (e.key === 'Escape') { e.stopImmediatePropagation(); wordTapStop(); audio.pause(); renderLines(); }
    }, true);
  }
  function wordsTick() { // playhead on the strip, and stop after "Hear it"
    if (S.stopAt && !audio.paused) { if (audio.currentTime > S.stopAt + 1.5) S.stopAt = null; else if (audio.currentTime >= S.stopAt) { S.stopAt = null; audio.pause(); } }
    if (S.tap && !lineOf(S.tap.id)) wordTapStop();
    const ph = S.wOpen && document.querySelector('#mvLines .mv-wph'), L = ph && lineOf(S.wOpen); if (!L) return; const [a, z] = wordsRange(L), p = ((audio.currentTime || 0) + S.cfg.offset - a) / (z - a); ph.style.left = clamp(p, 0, 1) * 100 + '%'; ph.style.opacity = p >= 0 && p <= 1 ? 1 : 0;
  }
  // end this caption early: add a [gap] after it (at the playhead if it's inside the line, else ~80% through)
  function evClearAfter(id) {
    const e = evById(id); if (!e) return;
    const ord = S.ev.slice().sort((a, b) => a.t - b.t), n = ord.slice(ord.indexOf(e) + 1).find((x) => x.t > e.t);
    const end = n ? n.t : e.t + 6, ph = now10();
    let at = (ph > e.t + 0.2 && ph < end - 0.05) ? ph : Math.round((e.t + Math.max(0.6, (end - e.t) * 0.8)) * 10) / 10;
    if (n && at >= n.t) at = Math.round((n.t - 0.1) * 10) / 10;
    if (at <= e.t) return toast('No room after this line to clear the screen', true);
    tsPush(); const g = { id: ++_uid, t: at, text: '[gap]', marker: true }; S.ev.push(g); S.sel = g.id; tsCommit();
    toast('Screen clears at ' + fmtT(at) + ' \u2014 nudge it with \u2212/+, or play and press Enter the moment the singing stops');
  }
  function evAddSection() {
    if (!S.song) return;
    tsPush(); const e = { id: ++_uid, t: now10(), text: '[Section]', marker: true }; S.ev.push(e); S.sel = e.id; tsCommit();
    const inp = document.querySelector('#mvLines [data-evx="' + e.id + '"]'); if (inp) { inp.focus(); inp.setSelectionRange(1, 8); }
  }
  function evAdd(text) {
    if (!S.song) return;
    tsPush(); const e = { id: ++_uid, t: now10(), text: text, marker: isMarker(text) }; S.ev.push(e); S.sel = e.id; tsCommit();
    const inp = document.querySelector('#mvLines [data-evx="' + e.id + '"]'); if (inp && !e.marker) { inp.focus(); inp.select(); }
  }
  // Enter (while not typing) = stamp the selected row at the playhead, then select the next row
  function evStamp() {
    if (S.sel == null) return toast('Click a line first, then press Enter as it\u2019s sung', true);
    const e = evById(S.sel); if (!e) return;
    const idx = S.ev.indexOf(e), next = S.ev[idx + 1];
    tsPush(); e.t = now10(); S.sel = next ? next.id : e.id; tsCommit();
    const box = $('mvLines'), row = box.querySelector('[data-ev="' + S.sel + '"]');
    if (row && (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTop = row.offsetTop - box.clientHeight / 2;
  }
  function tsSerialize() {
    const f = (t) => { const m = Math.floor(t / 60), s = t - m * 60, whole = Math.abs(s - Math.round(s)) < 0.05; return m + ':' + (whole ? String(Math.round(s)).padStart(2, '0') : (s < 10 ? '0' : '') + s.toFixed(1)); };
    return S.ev.slice().sort((a, b) => a.t - b.t).map((e) => f(e.t) + '\t' + e.text).join('\n') + '\n';
  }
  async function saveTimestamps(quiet) {
    if (!S.song || !S.tsDirty) return true;
    try {
      await B().commitFile('data/lyrics/' + S.song.id + '-timestamps.txt', tsSerialize(), 'Timestamps (edited in Make Video): ' + S.song.id);
      if (S.wDirty && S.wjs) { await B().commitFile('data/lyrics/' + S.song.id + '-words.json', JSON.stringify(S.wjs), 'Word timing (edited in Make Video): ' + S.song.id); S.wDirty = false; }
      S.tsDirty = false; renderLines(); if (!quiet) toast('Lyric changes saved');
      S.statusBits[0] = [true, S.lines.length + ' lyric lines']; showStatus();
      return true;
    } catch (e) { toast('Could not save lyrics: ' + e.message, true); return false; }
  }
  function markLine() {
    const i = S.shown; if (i === S._marked) return; S._marked = i;
    const box = $('mvLines');
    box.querySelectorAll('.mv-line').forEach((r) => {
      const on = r.dataset.li != null && +r.dataset.li === i; r.classList.toggle('cur', on);
      if (on && !audio.paused) box.scrollTop = r.offsetTop - box.clientHeight / 2;
    });
    if (S.move === 'line') syncControls();
  }
  function jumpToLine(i) {
    const L = S.lines[i]; if (!L) return;
    const words = L.words.filter((w) => !w.br), last = words.length ? words[words.length - 1].at : L.start;
    S.pick = i; S.sel = L.evId;
    audio.currentTime = Math.max(0, Math.min(last + 0.45, visEnd(L) - 0.15) - S.cfg.offset);
    renderLines(); syncControls();
  }

  // ---------- backgrounds UI ----------
  function secPick(b, i) {
    const L = sectionsOf(); if (!L.length && !b.sec) return '';
    const n = {}; L.forEach((x) => { n[x.kind] = (n[x.kind] || 0) + 1; });
    const o = (v, t) => '<option value="' + esc(v) + '"' + (b.sec === v ? ' selected' : '') + '>' + esc(t) + '</option>', ks = Object.keys(KIND).filter((k) => n[k] > 1);
    return '<select class="mv-bgs" data-bgsec="' + i + '" title="When this one shows"><option value="">Shows: automatic, or by the time box</option>'
      + ks.map((k) => o('k:' + k, 'Every ' + KIND[k])).join('') + L.map((x) => o(x.id, x.name + ' \u00b7 ' + fmtS(x.s))).join('')
      + (b.sec && !secSpans(b.sec).length ? '<option selected value="' + esc(b.sec) + '">' + esc(b.sec.replace(/^k:|#\d+$/g, '')) + ' (not in this song)</option>' : '') + '</select>';
  }
  function renderBg() {
    const box = $('mvBgList'); if (!box) return;
    if (document.activeElement && /mv-bg[ts]\b/.test(document.activeElement.className)) { S.bgPending = true; return; }
    const list = S.bg[S.fmt];
    box.innerHTML = list.length ? list.map((b, i) => {
      const th = b.thumb ? '<img src="' + b.thumb + '">' : '<div class="mv-ph">' + (b.kind === 'video' ? '&#9654;' : '&#9635;') + '</div>';
      const state = (!b.url ? b.getting ? '<span class="mv-dim">loading\u2026</span>' : '<span class="mv-warn">re-pick this file (or pick its folder)</span>' : b.err ? '<span class="mv-warn">can\u2019t load \u2014 check the link</span>'
        : !b.ready ? '<span class="mv-dim">loading\u2026</span>' : (b.kind === 'video' ? '<span class="mv-tag">VIDEO ' + fmtS(b.el.duration) + '</span>' : ''))
        + ' <span class="mv-dim">' + (b.src ? 'Dropbox' : b.file ? 'saved' : 'from this computer') + '</span>';
      return '<div class="mv-bg">' + th + '<div class="mv-bgn"><div title="' + esc(b.name) + '">' + esc(b.name) + '</div>' + state + secPick(b, i) + '</div>'
        + '<input class="mv-bgt' + (b.sec ? ' hidden' : '') + '" data-bgt="' + i + '" value="' + (b.start == null ? '' : fmtT(b.start)) + '" placeholder="auto" title="Start time M:SS (blank = auto)">'
        + (b.kind === 'video' ? '<button class="mv-ib" data-bgalign="' + i + '" title="Line up this video\u2019s own audio with the song\u2019s start, more precisely than the 1-second start field"' + (b.trimIn ? ' style="color:var(--ok)"' : '') + '>' + (b.trimIn ? '\u2713 ' + b.trimIn.toFixed(2) + 's' : '\u21C6 Align') + '</button>' : '')
        + (i ? '<button class="mv-ib" data-bgup="' + i + '" title="Move up">&#8593;</button>' : '')
        + '<button class="mv-ib" data-bgrm="' + i + '" title="Remove">&#10005;</button></div>';
    }).join('') : '<div class="mv-dim">No ' + (S.fmt === '16' ? '16:9' : '9:16') + ' backgrounds yet \u2014 ' + (S.cfg.cv ? 'it will use a soft, blurred copy of the album art, or add your own below' : 'add your video or images below') + (S.dirFiles.length ? ', or click one in the folder list above' : '') + '.</div>';
  }
  function renderEnd() {
    const el = $('mvEndName'); if (!el) return;
    const e = S.end[S.fmt]; $('mvEndFadeBox').classList.toggle('hidden', !e); // only means something with an end card in
    el.innerHTML = e ? '&mdash; ' + esc(e.name) + (!e.url ? pickNote(e) : e.err ? ' <span class="mv-warn">(can\u2019t load)</span>' : '') : '<span class="mv-dim">(none)</span>';
  }
  function renderLogo() {
    const el = $('mvLogoName'); if (!el) return;
    const e = S.logo[S.fmt];
    el.innerHTML = e ? '&mdash; ' + esc(e.name) + (!e.url ? pickNote(e) : e.err ? ' <span class="mv-warn">(can\u2019t load)</span>' : '') : '<span class="mv-dim">(none)</span>';
  }
  function addLogoLink(v) {
    v = (v || '').trim(); if (!v) return false;
    if (/dropbox\.com\/scl\/fo\//i.test(v)) { toast('That\u2019s a Dropbox FOLDER link \u2014 right-click the file itself and copy its link', true); return false; }
    const it = itemFrom({ src: v, kind: 'image' });
    S.logo[S.fmt] = it; S.dirty = true; renderLogo(); return true;
  }
  function addLogoFile(f) {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const it = { name: f.name, src: null, kind: 'image', start: null, url: url };
    mount(it);
    S.logo[S.fmt] = it; S.dirty = true; renderLogo();
  }
  function addFiles(files, asEnd) {
    Array.from(files).forEach((f) => {
      const url = URL.createObjectURL(f);
      const miss = allItems().find((x) => !x.url && x.name === f.name); // re-pick of a remembered local file
      if (miss) { miss.url = url; mount(miss); return; }
      const it = { name: f.name, src: null, kind: kindOf(f.name) === 'video' || /^video\//.test(f.type) ? 'video' : 'image', start: null, url: url };
      mount(it);
      if (asEnd) S.end[S.fmt] = it; else S.bg[S.fmt].push(it);
    });
    S.dirty = true; renderBg(); renderEnd();
  }
  function addLink(v, asEnd) {
    v = (v || '').trim(); if (!v) return false;
    if (/dropbox\.com\/scl\/fo\//i.test(v)) { toast('That\u2019s a Dropbox FOLDER link \u2014 right-click the file itself and copy its link', true); return false; }
    const it = itemFrom({ src: v });
    if (asEnd) S.end[S.fmt] = it; else S.bg[S.fmt].push(it);
    S.dirty = true; renderBg(); renderEnd(); return true;
  }

  // ---------- folder ----------
  // each song remembers its own folder on this computer
  const dirDb = (fn) => new Promise((res) => { try { const q = indexedDB.open('htr-folders', 1); q.onupgradeneeded = () => q.result.createObjectStore('d'); q.onerror = () => res(null); q.onsuccess = () => { try { const x = fn(q.result.transaction('d', 'readwrite').objectStore('d')); x.onsuccess = () => res(x.result); x.onerror = () => res(null); } catch (e) { res(null); } }; } catch (e) { res(null); } });
  const dirLabel = () => { $('mvFolderName').innerHTML = S.dir ? '&#128193; <b>' + esc(S.dir.name) + '</b> &mdash; finished videos save here.' : S.dirWas ? 'Last time: <b>' + esc(S.dirWas.name) + '</b>. Click to use it again.' : 'Pick the song\u2019s folder and finished videos save right into it.'; $('mvFolderBtn').innerHTML = !S.dir && S.dirWas ? '&#128193; Use \u201c' + esc(S.dirWas.name) + '\u201d' : S.dir ? '&#128193; Change folder' : '&#128193; Pick song folder'; };
  async function useDir(h) {
    const files = []; for await (const [name, fh] of h.entries()) if (fh.kind === 'file' && MEDIA.test(name) && !OUTPUT.test(name)) files.push({ name: name, get: () => fh.getFile() });
    S.dir = h; S.dirWas = null; S.dirFiles = files; dirLabel(); if (S.song) dirDb((d) => d.put(h, S.song.id)); soScan();
  }
  async function dirFor(song) { // on picking a song: never carry the last song's folder over
    S.dir = null; S.dirFiles = []; S.dirWas = null; const h = await dirDb((d) => d.get(song.id)); if (S.song !== song) return;
    if (h) { try { if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') await useDir(h); else S.dirWas = h; } catch (e) { S.dirWas = null; } } dirLabel();
  }
  async function folderReady() { if (!S.dir) await pickFolder(); return !!S.dir; }
  async function pickFolder() {
    if (S.dirWas && !S.dir) { const h = S.dirWas; try { if ((await h.requestPermission({ mode: 'readwrite' })) === 'granted') { await useDir(h); return afterFolder(); } } catch (e) { /* moved or renamed: pick it again */ } S.dirWas = null; dirLabel(); }
    if (!window.showDirectoryPicker) { $('mvDirInput').click(); return; }
    try {
      const h = await window.showDirectoryPicker({ id: 'htr-make-video', mode: 'readwrite' });
      await useDir(h);
    } catch (e) { if (e.name !== 'AbortError') toast('Folder: ' + e.message, true); return; }
    return afterFolder();
  }
  function onDirInput(inp) { // fallback for browsers without the folder API: read-only
    S.dir = null;
    S.dirFiles = Array.from(inp.files).filter((f) => MEDIA.test(f.name) && !OUTPUT.test(f.name) && (f.webkitRelativePath || '').split('/').length === 2).map((f) => ({ name: f.name, get: async () => f }));
    $('mvFolderName').textContent = 'Folder loaded (this browser can\u2019t save into it \u2014 videos will download instead).';
    afterFolder();
  }
  async function afterFolder() {
    S.dirFiles.sort((a, b) => a.name.localeCompare(b.name));
    for (const it of allItems()) if (!it.url) { const f = S.dirFiles.find((x) => x.name === it.name || x.name === it.orig); if (f) { it.url = URL.createObjectURL(await f.get()); mount(it); } }
    await folderFill();
    renderFolder(); renderBg(); renderEnd(); storyNote();
    if (!S.dirFiles.length) toast('No audio, video or images found in that folder', true);
  }
  function renderFolder() {
    const box = $('mvFolder'); if (!box) return;
    if (!S.dirFiles.length) { box.innerHTML = ''; return; }
    box.innerHTML = S.dirFiles.map((f, i) => { const au = AUDIO_EXT.test(f.name), k = au ? 'audio' : kindOf(f.name); return '<span class="mv-chip" data-fi="' + i + '">' + (au ? '&#127925; ' : k === 'video' ? '&#127916; ' : '&#128444; ') + esc(f.name) + '</span>'; }).join('')
      + '<div class="mv-dim" style="width:100%">Click &#127916;/&#128444; to add it as a ' + (S.fmt === '16' ? '16:9' : '9:16') + ' background &middot; Shift+click = end card &middot; click &#127925; to use that audio instead of the Dropbox MP3.</div>';
  }
  async function useFolderFile(i, shift) {
    const f = S.dirFiles[i]; if (!f) return;
    const file = await f.get();
    if (AUDIO_EXT.test(f.name)) { audio.src = URL.createObjectURL(file); S.audioName = f.name + ' (local)'; showStatus(); toast('Using local audio: ' + f.name); return; }
    addFiles([file], shift);
  }

  // ---------- song ----------
  function showStatus() {
    const s = S.statusBits || []; const box = $('mvStatus'); if (!box) return;
    box.innerHTML = s.map((b) => '<span class="' + (b[0] ? 'ok' : 'no') + '">' + (b[0] ? '&#10003; ' : '&#9888; ') + esc(b[1]) + '</span>').join('')
      + (S.audioName ? '<span class="mv-dim">Audio: ' + esc(S.audioName) + '</span>' : '');
  }
  async function loadSongs() {
    const b = B(); if (!b.gh) throw new Error('Studio not unlocked yet');
    const sf = await b.gh(P('data/master-songs.json'));
    S.songs = JSON.parse(b.b64decode(sf.content));
  }
  function fillArtists() {
    const sel = $('mvArtist'); if (sel.options.length > 1) return;
    const arts = (B().getArtists && B().getArtists()) || [];
    const nm = (id) => { const a = arts.find((x) => x.id === id); return (a && (a.name || a.displayName || a.artistName)) || id; };
    const ids = Array.from(new Set(S.songs.map((s) => s.artistId).filter(Boolean)));
    sel.innerHTML = '<option value="">\u2014 pick an artist \u2014</option>' + ids.map((id) => ({ id: id, n: nm(id) })).sort((a, b) => a.n.localeCompare(b.n))
      .map((o) => '<option value="' + esc(o.id) + '">' + esc(o.n) + '</option>').join('');
  }
  function fillSongs() {
    const aid = $('mvArtist').value;
    const mine = S.songs.filter((s) => s.artistId === aid).sort((a, b) => ((a.album || '') + a.title).localeCompare((b.album || '') + b.title));
    $('mvSong').innerHTML = '<option value="">\u2014 pick a song \u2014</option>' + mine.map((s) => '<option value="' + esc(s.id) + '">' + esc((s.album || 'Singles') + ' \u2014 ' + s.title) + '</option>').join('');
  }
  async function loadTimestamps() {
    const b = B();
    S.tsDirty = false; S.tsHist = []; S.sel = null; S.flat = null; S.wjs = null; S.wDirty = false; S.wOpen = null; wordTapStop(); $('mvTimeMsg').textContent = '';
    S.skipped = []; try { const js = JSON.parse(b.b64decode((await b.gh(P('data/lyrics/' + S.song.id + '-words.json?ref=main'))).content)); S.wjs = js; S.flat = flatWords(js); S.skipped = js.skipped || []; } catch (e) { /* timed by hand: words get spread across the line */ }
    try { const f = await b.gh(P('data/lyrics/' + S.song.id + '-timestamps.txt?ref=main')); S.ev = parseEvents(b.b64decode(f.content)); S.lines = deriveLines(S.ev); return true; }
    catch (e) { S.ev = []; S.lines = []; return false; }
  }
  let SV = [];
  async function loadSaved() { try { SV = (await B().gh(P('data/video-projects?ref=main&cb=' + Date.now()))).map((f) => f.name.replace(/\.json$/, '')); } catch (e) { SV = []; } fillSaved(); }
  function fillSaved() {
    const L = SV.map((id) => S.songs.find((s) => s.id === id)).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title)), arts = (B().getArtists && B().getArtists()) || [];
    $('mvSaved').innerHTML = '<option value="">Saved projects (' + L.length + ')\u2026</option>' + L.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.title + ' \u2014 ' + ((arts.find((a) => a.id === s.artistId) || {}).name || s.artistId)) + '</option>').join('');
  }
  async function pickSong(id) {
    if (S.rec || S.auto) { toast('Finish or cancel the render first', true); $('mvSong').value = S.song ? S.song.id : ''; return; }
    if ((S.dirty || S.tsDirty) && S.song && S.song.id !== id && !confirm('Unsaved ' + (S.tsDirty ? 'lyric edits and ' : '') + 'video setup changes for "' + S.song.title + '" will be lost. Switch songs anyway?')) { $('mvSong').value = S.song.id; return; }
    const song = S.songs.find((s) => s.id === id); if (!song) return;
    const b = B(), other = !S.song || S.song.id !== song.id;
    audio.pause(); allItems().forEach((it) => { if (it.el && it.el.pause) it.el.pause(); });
    Object.assign(S, { song: song, lines: [], pick: -1, shown: -1, cfg: clone(DEF), bg: { '16': [], '9': [] }, end: { '16': null, '9': null }, logo: { '16': null, '9': null }, cover: { '16': null, '9': null }, flat: null, sheet: '', sq: null, lay: {}, dirty: false, total: 0, hooks: [] });
    H.sel = null; H.play = null; H.baseKey = ''; H.v0 = 0; H.v1 = 0;
    $('mvSongName').textContent = '\u2014 ' + song.title;
    const src = dbx(b.audioOf(song));
    audio.src = src || ''; S.audioName = src ? nameOf(src) : '';
    const bits = [];
    loadAuto(song);
    let look = {}; try { look = Z.lookFor(AUTO.looks || await loadLooks(), song.artistId, song.album, '', song.id); } catch (e) { /* offline: house look */ }
    const own = ((AUTO.looks || {}).songs || {})[song.id];
    if (S.looksMode) S.cfg = Object.assign(S.cfg, clone(Object.keys(look).length ? look : Object.assign({}, Z.PRESETS['Texas Night'], { vzArt: 'square' })), { viz: true }); // what the player would show today
    else if (Object.keys(look).length) S.cfg = Object.assign(S.cfg, clone(look)); // the look is loaded and ready, but a new video starts as a lyric video
    const [hasTs, sheet] = await Promise.all([loadTimestamps(), b.lyricsOf ? b.lyricsOf(song) : '']); if (S.song !== song) return; S.sheet = sheet || '';
    bits.push(hasTs ? [true, S.lines.length + ' lyric lines' + (S.flat ? ', every word timed' : '')] : [false, 'no saved timestamps yet']);
    bits.push(src ? [true, 'audio'] : [false, 'no MP3 link on this song \u2014 pick its folder and click the MP3']);
    try {
      const f = await b.gh(P('data/video-projects/' + song.id + '.json?ref=main'));
      const p = JSON.parse(b.b64decode(f.content));
      if (!S.looksMode) { S.cfg = Object.assign(clone(DEF), clone(look), p.cfg || {}); if (own && S.cfg.viz) Object.assign(S.cfg, clone(own)); }
      ['16', '9'].forEach((k) => { S.bg[k] = ((p.bg && p.bg[k]) || []).map(itemFrom); S.end[k] = p.end && p.end[k] ? itemFrom(p.end[k]) : null; S.logo[k] = p.logo && p.logo[k] ? itemFrom(p.logo[k]) : null; S.cover[k] = p.cover && p.cover[k] ? itemFrom(p.cover[k]) : null; });
      S.sq = p.sq ? itemFrom(p.sq) : null;
      if (!S.looksMode && p.lay) { S.lay = p.lay; if (p.fmt && p.fmt !== S.fmt) { S.lay[p.fmt] = clone(layGet()); if (S.lay[S.fmt]) Object.assign(S.cfg, LAYD, clone(S.lay[S.fmt])); } }
      S.hooks = (Array.isArray(p.hooks) ? p.hooks : []).filter((h) => h && HK[h.type]).map((h) => Object.assign({ id: ++_uid, on: true }, h));
      bits.push([true, 'saved video setup loaded']);
    } catch (e) { bits.push([true, 'new video setup']); if (!S.looksMode) S.cfg.cv = true; }
    S.statusBits = bits; showStatus();
    if (other) await dirFor(song); if (S.dirFiles.length) await afterFolder();
    renderLines(); renderBg(); renderEnd(); renderLogo(); syncControls();
    ensureCurrentFont(); lookNow();
    soLoad(); hkRenderList(); if (H.mode === 'hooks') { hkDraw(); hkAnalyze(); } else if (H.mode === 'social') hkAnalyze();
  }
  // The setup goes first, then any new pictures, then the setup again with the pictures attached. Everything is taken from the
  // song that was open when Save was hit, so an interruption or switching songs can't lose the work.
  async function saveSetup() {
    if (!S.song) return toast('Pick a song first', true);
    if (S.saving) return toast('Still saving\u2026 one moment'); S.saving = true;
    const song = S.song, id = song.id, big = [], say = (m) => { $('mvSaveMsg').textContent = m; }, here = () => S.song === song, btn = $('mvSave'); btn.disabled = true;
    const pack = (it) => (it ? { sec: it.sec || null, orig: it.orig || null, file: it.file || null, name: it.name, src: it.src || null, kind: it.kind, start: it.start == null ? null : Math.round(it.start * 10) / 10, trimIn: it.trimIn ? Math.round(it.trimIn * 100) / 100 : 0 } : null);
    const late = (pr, ms) => Promise.race([pr, new Promise((x, no) => setTimeout(() => no(new Error('it took too long')), ms))]);
    try {
      S.lay[S.fmt] = clone(layGet());
      const items = allItems(), fresh = items.filter((it) => !it.src && !it.file && it.url), pair = (o) => ({ '16': o['16'], '9': o['9'] });
      const base = clone({ version: 1, fmt: S.fmt, lay: S.lay, song: id, cfg: S.cfg, hooks: S.hooks.map((h) => ({ type: h.type, start: h.start, len: h.len, n: h.n, on: h.on !== false, done: h.done || null })) });
      const art = { bg: { '16': S.bg['16'].slice(), '9': S.bg['9'].slice() }, end: pair(S.end), logo: pair(S.logo), cover: pair(S.cover), sq: S.sq }, two = (o) => ({ '16': pack(o['16']), '9': pack(o['9']) });
      const put = () => late(B().commitFile('data/video-projects/' + id + '.json', JSON.stringify(Object.assign({ updated: new Date().toISOString() }, base, { bg: { '16': art.bg['16'].map(pack), '9': art.bg['9'].map(pack) }, end: two(art.end), logo: two(art.logo), cover: two(art.cover), sq: pack(art.sq) }), null, 2) + '\n', 'Video setup: ' + id), 60000);
      say('Saving\u2026'); if (S.tsDirty && !(await saveTimestamps(true))) return;
      S.dirty = false; try { await put(); } catch (e) { if (here()) S.dirty = true; throw e; }
      if (SV.indexOf(id) < 0) { SV.push(id); fillSaved(); }
      let n = 0;
      for (const it of fresh) { say('Saving picture ' + (++n) + ' of ' + fresh.length + '\u2026'); try { if (!(await late(keepFile(it), 180000))) big.push(it.name + ' is too big to store'); } catch (e) { big.push(it.name + ' didn\u2019t upload (' + e.message + ')'); } }
      if (fresh.length) await put();
      if (here()) renderBg();
      toast(big.length ? 'Saved, except: ' + big.join('; ') + '. Hit Save again to retry' : 'Your work on \u201c' + song.title + '\u201d is saved. For the finished video file, click Make Video', !!big.length); if (big.length && here()) S.dirty = true;
    } catch (e) { toast('Save failed: ' + e.message + '. Nothing on screen is lost, so try again', true); }
    finally { S.saving = false; btn.disabled = false; say(''); }
  }

  // ---------- audio graph + render ----------
  function ensureGraph() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const src = AC.createMediaElementSource(audio);
    monGain = AC.createGain(); src.connect(monGain); monGain.connect(AC.destination);
    ana = AC.createAnalyser(); ana.fftSize = 2048; ana.smoothingTimeConstant = 0.6; src.connect(ana); // spectrum for the Visualizer look
    // Renders do NOT record the <audio> player: after a rewind it can push the first slice of the song into the
    // stream twice (heard as the first note repeating ~0.5s in). Renders play a decoded copy on the audio clock instead.
    mdest = AC.createMediaStreamDestination();
  }
  let decoded = { url: '', buf: null };
  async function decodeSong() {
    const url = audio.currentSrc || audio.src;
    if (decoded.url === url && decoded.buf) return decoded.buf;
    setRenderMsg('Preparing the audio for recording\u2026');
    // no-store: a plain fetch can sit behind the preview player's own download of the same file (browser cache lock)
    const ab = await (await fetch(url, url.startsWith('blob:') ? {} : { cache: 'no-store' })).arrayBuffer();
    const buf = await AC.decodeAudioData(ab);
    decoded = { url: url, buf: buf };
    return buf;
  }

  // --- Align background video audio to the song's start -------------------
  // Downmix to mono and block-average |amplitude| down to a low sample rate so
  // cross-correlation is fast and robust to small pitch/encoding differences.
  function monoDownsample(buf, targetRate, maxSeconds) {
    const sr = buf.sampleRate, ch = buf.numberOfChannels;
    const nSamp = Math.min(buf.length, maxSeconds ? Math.round(maxSeconds * sr) : buf.length);
    const block = Math.max(1, Math.round(sr / targetRate));
    const outLen = Math.ceil(nSamp / block);
    const out = new Float32Array(outLen);
    const chans = []; for (let c2 = 0; c2 < ch; c2++) chans.push(buf.getChannelData(c2));
    for (let i = 0; i < outLen; i++) {
      const start = i * block, end = Math.min(nSamp, start + block);
      let sum = 0, n = 0;
      for (let j = start; j < end; j++) {
        let s = 0; for (let c2 = 0; c2 < ch; c2++) s += Math.abs(chans[c2][j]);
        sum += s / ch; n++;
      }
      out[i] = n ? sum / n : 0;
    }
    return { data: out, rate: targetRate };
  }
  // Slide a short reference fingerprint (the song's first ~refSeconds) across the
  // video's own audio envelope and find the offset with the best normalized match.
  // Returns { offset: seconds into videoBuf where the song's start lines up, score: 0..1 confidence } or null.
  function findAudioOffset(videoBuf, songBuf) {
    const rate = 200, refSeconds = 10, searchSeconds = 60;
    const ref = monoDownsample(songBuf, rate, refSeconds).data;
    const haystack = monoDownsample(videoBuf, rate, searchSeconds).data;
    if (ref.length < 10 || haystack.length < ref.length) return null;
    // normalize both to zero-mean / unit-energy for a stable correlation score
    function norm(a) {
      let m = 0; for (let i = 0; i < a.length; i++) m += a[i]; m /= a.length;
      const b = new Float32Array(a.length); let e = 0;
      for (let i = 0; i < a.length; i++) { b[i] = a[i] - m; e += b[i] * b[i]; }
      return { b: b, e: Math.sqrt(e) || 1 };
    }
    const r = norm(ref);
    let best = -1, bestI = 0;
    for (let off = 0; off <= haystack.length - r.b.length; off++) {
      let dot = 0, e2 = 0;
      for (let i = 0; i < r.b.length; i++) { const h = haystack[off + i]; dot += h * r.b[i]; e2 += h * h; }
      const denom = (Math.sqrt(e2) || 1) * r.e;
      const score = dot / denom;
      if (score > best) { best = score; bestI = off; }
    }
    return { offset: bestI / rate, score: Math.max(0, Math.min(1, best)) };
  }
  async function alignBgToSong(idx, btnEl) {
    const b = S.bg[S.fmt][idx];
    if (!b || b.kind !== 'video' || !b.el) return;
    const prevLabel = btnEl ? btnEl.textContent : '';
    if (btnEl) { btnEl.textContent = '\u22EF aligning\u2026'; btnEl.disabled = true; }
    try {
      const songBuf = await decodeSong();
      const vUrl = b.url || b.src;
      const ab = await (await fetch(vUrl, vUrl.startsWith('blob:') ? {} : { cache: 'no-store' })).arrayBuffer();
      const videoBuf = await AC.decodeAudioData(ab.slice(0));
      const res = findAudioOffset(videoBuf, songBuf);
      if (!res || res.score < 0.2) {
        alert('Couldn\u2019t find a confident audio match for this video. You can still set the start time manually.');
        return;
      }
      b.trimIn = Math.max(0, Math.round(res.offset * 100) / 100);
      S.dirty = true;
      renderBg();
    } catch (err) {
      alert('Align failed: ' + (err && err.message ? err.message : err));
    } finally {
      if (btnEl && btnEl.isConnected === false) { /* re-rendered already */ }
    }
  }
  function setRenderMsg(t) { const e = $('mvRenderMsg'); if (e) e.textContent = t; }
  // position in the song while recording = the audio clock, the same clock the recorded sound runs on
  function recTime() { const R = S.rec; if (!R) return 0; const f = R.from || 0; return R.t0 != null ? f + Math.max(0, AC.currentTime - R.t0) : f; }
  // video-relative clock: 0 at the moment recording actually began, independent of when the song itself starts playing (intro hold)
  function recVideoElapsed() { const R = S.rec; return R && R.videoStart != null ? Math.max(0, AC.currentTime - R.videoStart) : 0; }
  // total length of the exported video: intro hold + the song itself + end hold
  function finalLen() { return (S.cfg.introHold || 0) + (S.total || 0) + holdLen(); }
  function togglePlay() {
    if (S.rec) return;
    if (!audio.src) return toast('No audio for this song yet', true);
    ensureGraph(); H.play = null; S.previewT = null;
    if (audio.paused) audio.play().catch((e) => toast('Audio: ' + e.message, true)); else audio.pause();
  }
  function pickMime() {
    const c = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return (window.MediaRecorder && c.find((m) => MediaRecorder.isTypeSupported(m))) || '';
  }
  async function makeVideo(limit, opt) {
    const O = opt || {};
    if (S.rec) return;
    if (!S.song) return toast('Pick a song first', true);
    if (!audio.src) return toast('No audio \u2014 add the MP3 link in Song Catalog, or pick the song folder and click the MP3', true);
    if (S.lyricsOn && !S.lines.length) return toast('No saved timestamps \u2014 stamp the lyrics first (or choose No lyrics)', true);
    const fmts = O.fmts || (S.out === 'both' ? ['16', '9'] : [S.out]);
    const used = [].concat.apply([], fmts.map((f) => (S.cfg.viz ? [] : S.bg[f]).concat(S.end[f] ? [S.end[f]] : [], S.cfg.cv && S.cover[f] ? [S.cover[f]] : [])));
    const broken = used.filter((it) => (!it.url && !it.getting) || it.err);
    if (broken.length) return toast('Fix these backgrounds first: ' + broken.map((b) => b.name).join(', '), true);
    if (used.some((it) => !it.ready)) return toast('Backgrounds are still loading \u2014 give it a few seconds', true);
    const empty = fmts.filter((f) => !S.bg[f].length && !((S.cfg.viz || S.cfg.cv) && (sqImg() || elOk(S.cover[f])))); // the Visualizer uses the song cover
    if (empty.length && !O.quiet && !confirm('No backgrounds for ' + empty.map((f) => (f === '16' ? '16:9' : '9:16')).join(' & ') + ' \u2014 that video will be black behind the lyrics. Keep going?')) return;
    const mime = pickMime(); if (!mime) return toast('This browser can\u2019t record video \u2014 use Chrome or Edge', true);
    ensureGraph(); await AC.resume();
    await ensureCurrentFont();
    audio.pause();
    let songBuf;
    try { songBuf = await decodeSong(); } catch (e) { setRenderMsg(''); return toast('Couldn\u2019t load the song audio for recording: ' + e.message, true); }
    if (!S.total) S.total = songBuf.duration;
    const from = clamp(O.from || 0, 0, Math.max(0, songBuf.duration - 1));
    if (from) limit = Math.min(limit || songBuf.duration, songBuf.duration - from);
    const isFullRender = !limit && !from;
    const introH = isFullRender ? (S.cfg.introHold || 0) : 0;
    const preTotal = isFullRender ? (introH + S.total + holdLen()) : undefined;
    S.preOff = introH - from;
    const seekingVids = syncVideos(fmts, isFullRender ? 0 : from, false, preTotal) || [];
    // Wait for real confirmation the background video(s) actually landed on frame 0 before we start capturing \u2014
    // a fixed delay isn't reliable (seeking a long video can take longer, especially right after it was scrubbed
    // to the far end for preview) and capturing before the seek lands is how a stray end-card frame gets baked
    // into the start of the export.
    await Promise.all(seekingVids.map((v) => new Promise((res) => {
      let done = false; const fin = () => { if (done) return; done = true; v.removeEventListener('seeked', fin); clearTimeout(tm); res(); };
      const tm = setTimeout(fin, 1500); v.addEventListener('seeked', fin, { once: true });
    })));
    await wait(150); // short settle so the newly-seeked frame is actually painted, not just reported seeked
    const at = mdest.stream.getAudioTracks()[0], ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    const list = fmts.map((f) => {
      const [W, H] = SIZES[f]; const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d'); drawFrame(ctx, f, isFullRender ? 0 : from, 1, false, S.lyricsOn, isFullRender ? 0 : from, preTotal);
      const ms = new MediaStream([c.captureStream(30).getVideoTracks()[0], at.clone()]);
      const rec = new MediaRecorder(ms, { mimeType: mime, videoBitsPerSecond: 16000000, audioBitsPerSecond: 192000 });
      const r = { fmt: f, ctx: ctx, rec: rec, ms: ms, chunks: [], web: null, last: Date.now(), cv: c };
      rec.ondataavailable = (e) => { if (e.data && e.data.size) { r.chunks.push(e.data); r.last = Date.now(); } };
      rec.onerror = (e) => { r.why = (e.error && (e.error.message || e.error.name)) || 'recorder error'; };
      if (!O.fmts && $('mvWeb').checked) { // second recorder on the same frames: ~2.5 Mbps is plenty for lyric videos on a phone or laptop
        const wr = new MediaRecorder(ms, { mimeType: mime, videoBitsPerSecond: 2500000, audioBitsPerSecond: 160000 });
        r.web = { rec: wr, chunks: [] };
        wr.ondataavailable = (e) => { if (e.data && e.data.size) r.web.chunks.push(e.data); };
      }
      return r;
    });
    S.rec = { list: list, viz: !!S.cfg.viz, lyrics: S.lyricsOn, ext: ext, mime: mime, limit: limit || 0, hidden: false, t0: null,
      from: from, names: O.names || null, key: O.key || '', sub: O.sub || '', label: O.label || '', fade: !!O.fade };
    S.rec.hold = isFullRender ? holdLen() : 0; S.preOff = null;
    S.rec.intro = introH;
    S.rec.full = isFullRender;
    const node = AC.createBufferSource(); node.buffer = songBuf;
    const listen = AC.createGain(); listen.gain.value = $('mvListen').checked ? 1 : 0;
    const vol = AC.createGain();                  // fades for clips that start / stop mid-song
    node.connect(vol); vol.connect(mdest); vol.connect(listen); listen.connect(AC.destination); vol.connect(ana);
    node.onended = () => { if (S.rec && S.rec.node === node && !S.rec.hold) finishRender(); };
    S.rec.node = node; S.rec.listen = listen;
    ['mvGo', 'mvTest', 'mvSave', 'hkGo'].forEach((id) => { if ($(id)) $(id).disabled = true; });
    $('mvCancel').classList.remove('hidden'); $('mvProg').classList.remove('hidden');
    list.forEach((r) => { r.rec.start(1000); if (r.web) r.web.rec.start(1000); });
    S.rec.acStart = AC.currentTime;
    const t0 = AC.currentTime + (from ? 0.15 : 0.25) + S.rec.intro; // recorders are running; the song starts exactly here on the audio clock (delayed by any intro hold)
    S.rec.videoStart = t0 - S.rec.intro; // video-elapsed clock's zero point \u2014 equals the old start-of-audio point when intro is 0
    if (from) { vol.gain.setValueAtTime(0, t0); vol.gain.linearRampToValueAtTime(1, t0 + 0.06); }
    if (O.fade && S.rec.limit) { vol.gain.setValueAtTime(1, t0 + Math.max(0.1, S.rec.limit - 1)); vol.gain.linearRampToValueAtTime(0, t0 + S.rec.limit); }
    node.start(t0, from); S.rec.t0 = t0;
    if (S.rec.limit) node.stop(t0 + S.rec.limit + 0.05);
    startClock();
    return new Promise((res) => { S.rec.done = res; });
  }
  // several videos from one click, one after the other (one at a time so nothing gets starved and loses its ending)
  async function makeSet(jobs) {
    if (S.rec || S.auto) return; if (!S.song) return toast('Pick a song first', true);
    if (window.showDirectoryPicker && !(await folderReady())) return toast('Pick the song folder first. Browsers block a pile of automatic downloads, so these need a folder to land in', true);
    if (window.SP) await window.SP.shelfAsk(); // the label's visualizer folder (Social Media Planner), if there is one
    const was = { viz: S.cfg.viz, out: S.out }, cfg = S.cfg, song = S.song, done = [], missed = []; S.auto = { n: 0, of: jobs.length };
    ['mvVizBoth', 'mvAllFour', 'soGo'].forEach((id) => { $(id).disabled = true; });
    let stopped = false;
    try {
      for (const j of jobs) {
        S.auto.n++; const hc = j.cut && S.hooks.find((h) => h.type === j.cut); S.auto.what = (j.viz ? 'visualizer ' : 'lyric video ') + (j.fmt === '16' ? '16x9' : '9x16') + (hc ? ' ' + HK[j.cut].name : ''); S.cfg.viz = j.viz; S.out = j.fmt; syncControls();
        let res; for (let go = 1; go < 3; go++) { S.auto.again = go > 1; { const lb = S.auto.n + ' of ' + jobs.length + ': ' + S.auto.what + (go > 1 ? ' (second try)' : ''); res = await makeVideo(hc ? hc.len : 0, hc ? { label: lb, from: hc.start, fmts: [j.fmt], names: { [j.fmt]: videoName(soKind(j), j.fmt, hc.len, soSites(j, hc.len)) }, sub: 'Social', fade: true, key: j.key, quiet: true } : { label: lb }); } if (!res || !res.fail || go > 1) break; await wait(4000); }
        if (!res || res.cancel) { stopped = true; break; }
        if (res.fail) { missed.push(S.auto.what); done.push('<span class="mv-warn">&#9888; ' + S.auto.what + ' didn\u2019t finish: ' + esc(res.fail) + '</span>'); continue; }
        if (res.short) missed.push(S.auto.what); done.push.apply(done, res.msgs); await wait(700);
      }
    } catch (e) { stopped = true; toast('Stopped: ' + e.message, true); }
    S.auto = null; if (S.cfg === cfg) { cfg.viz = was.viz; } S.out = was.out; ['mvVizBoth', 'mvAllFour', 'soGo'].forEach((id) => { $(id).disabled = false; }); syncControls();
    if (done.length) $('mvRenderMsg').innerHTML = done.join('<br>'); if (missed.length) toast('Done, except ' + missed.join(' and ') + '. Try those again', true); else if (!stopped) toast('All ' + jobs.length + ' videos are done');
    if (done.length && S.song === song) saveSetup(); soFlush(); soRender();
  }
  // Steve's file names: <band>-<song>-<Lyric or Visualizer>-<16x9 or 9x16>-<time>-<where it goes>, like "Avery Ivey-Name Drop-Lyric-9x16-0m59-FB-IG-YT-TT"
  const mss = (x) => { const n = Math.round(x); return Math.floor(n / 60) + 'm' + ('0' + n % 60).slice(-2); }, clean = (x) => String(x || '').replace(/[\u2018\u2019'\u201c\u201d"]/g, '').replace(/[\\/:*?<>|#%\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  function headOf(song) { const c = Z.credit(song.title, vzArtistName(song), song.artistId); return clean(c.artist) + '-' + clean(c.title) + '-'; }
  const nameHead = () => headOf(S.song);
  function sitesFor(fmt, secs) { // where a video this shape and length can go
    if (fmt === '16') return ['FB'].concat(secs < 140 ? ['X'] : [], ['YT'], secs < 60 ? ['BSKY'] : []);
    return secs < 60 ? ['FB', 'IG', 'YT', 'TT', 'TH', 'PIN'] : ['IG', 'TT']; // tall and over a minute stays off YouTube: a Short that long is blocked if the song has a Content ID claim
  }
  const videoName = (kind, fmt, secs, sites) => nameHead() + kind + '-' + (fmt === '16' ? '16x9' : '9x16') + '-' + mss(secs) + '-' + (sites || sitesFor(fmt, secs)).join('-');
  async function finishRender() {
    const R = S.rec; if (!R || R.finishing) return; R.finishing = true;
    stopClock();
    R.recorded = AC.currentTime - (R.acStart || AC.currentTime);
    try { R.node.onended = null; R.node.stop(); } catch (e) { }
    try { R.node.disconnect(); R.listen.disconnect(); } catch (e) { }
    const stopRec = (m) => new Promise((res) => { if (m.state === 'inactive') return res(); m.onstop = res; setTimeout(res, 30000); try { m.stop(); } catch (e) { res(); } }); // never wait forever on a recorder that already quit
    await Promise.all(R.list.map((r) => Promise.all([stopRec(r.rec), r.web ? stopRec(r.web.rec) : null])));
    R.list.forEach((r) => r.ms.getTracks().forEach((t) => t.stop()));
    S.rec = null; R.list.forEach((r) => { r.cv.width = r.cv.height = 1; }); // hand the picture memory back right away
    audio.currentTime = 0;
    ['mvGo', 'mvTest', 'mvSave'].forEach((id) => { $(id).disabled = false; });
    $('mvCancel').classList.add('hidden'); $('mvProg').classList.add('hidden');
    if ($('hkNow')) $('hkNow').textContent = '';
    if (R.cancel) { $('mvRenderMsg').textContent = 'Render cancelled.'; if (H.queue) H.queue.cancel = true; if (R.done) R.done({ cancel: true }); hkRenderList(); return; }
    if (R.fail) { $('mvRenderMsg').innerHTML = '<span class="mv-warn">That one stopped: ' + esc(R.fail) + '.</span>'; if (!S.auto) toast('The recording stopped: ' + R.fail + '. Try it again', true); if (R.done) R.done({ fail: R.fail }); hkRenderList(); return; }
    const msgs = [];
    setRenderMsg('Finishing \u2014 repairing the video file so it seeks and thumbnails correctly...');
    for (const r of R.list) {
      let blob = await withDuration(new Blob(r.chunks, { type: R.mime.split(';')[0] }), R.recorded);
      blob = await remuxMp4(blob); // the picture has to run the whole way; the sound only as far as the song, since the album art and logo play on after it
      const less = (have, want) => have != null && want - have > 3, short = less(blob._secs, R.recorded) ? 'it came out ' + fmtS(blob._secs) + ' long instead of ' + fmtS(R.recorded) : less(blob._aud, R.recorded - (R.hold || 0)) ? 'the sound stops at ' + fmtS(blob._aud) + ' instead of ' + fmtS(R.recorded - (R.hold || 0)) : '';
      if (short && S.auto && !S.auto.again) { if (R.done) R.done({ fail: short }); hkRenderList(); return; }
      const secs = blob._secs || R.recorded; let name = (R.names ? R.names[r.fmt] : videoName((R.viz ? 'Visualizer' : R.lyrics ? 'Lyric' : 'No Lyrics') + (R.viz && !R.lyrics ? ' No Lyrics' : ''), r.fmt, secs) + (R.limit ? '-test' : '')) + '.' + R.ext;
      if (!R.names && !R.limit) name = await freeName(name); // a finished video never lands on top of an older one
      msgs.push(await saveBlob(blob, name, R.sub) + ' <span class="mv-dim">(' + (blob.size / 1048576).toFixed(R.names ? 1 : 0) + ' MB)</span>' + (window.SP && R.full && !R.sub && !short ? esc(await window.SP.shelve(blob, name, S.song)) : '') + (short ? ' <span class="mv-warn">&#9888; ' + short + '. Make it again.</span>' : '')); if (short) R.short = short;
      else { const k = R.key || (R.full && (R.viz || R.lyrics) ? (R.viz ? 'viz' : 'lyric') + '-' + r.fmt + '-full' : ''); if (k) soMark(k, { file: (R.sub ? R.sub + '/' : '') + name, secs: Math.round(secs), sites: R.key ? soSites(SOC.find((x) => x.k === k), secs) : sitesFor(r.fmt, secs), mb: Math.round(blob.size / 1048576), start: R.key ? R.from : undefined, len: R.key ? R.limit : undefined }); }
      if (r.web && r.web.chunks.length) {
        let wb = await withDuration(new Blob(r.web.chunks, { type: R.mime.split(';')[0] }), R.recorded);
        wb = await remuxMp4(wb);
        msgs.push(await saveBlob(wb, name.replace(/(\.[a-z0-9]+)$/i, '-web$1')) + ' <span class="mv-dim">(' + (wb.size / 1048576).toFixed(0) + ' MB \u2014 website copy)</span>');
      }
    }
    $('mvRenderMsg').innerHTML = msgs.join('<br>') + (R.hidden ? '<br><span class="mv-warn">&#9888; This tab was hidden for part of the render. Give the video a quick watch \u2014 if a background video froze anywhere, re-render with the tab showing.</span>' : '');
    if (!R.names && !S.auto) toast(R.short ? 'Saved, but ' + R.short + '. Make it again' : R.limit ? 'Test clip done' : 'Video done', !!R.short);
    if (R.full && !R.names && !S.auto) saveSetup(); // anything you made a video of can be reopened and changed
    hkRenderList();
    if (R.done) R.done({ cancel: false, msgs: msgs, short: R.short });
  }
  // Browsers record MP4 as a stream of fragments and leave the length in the header at 0, so players show no end
  // time and a stuck progress bar (Chrome even reports just the first fragment, ~3 s). Write the real length into the
  // header boxes (mvhd / tkhd / mdhd / mehd) - only the first few KB are touched, the rest of the file is reused as-is.
  async function withDuration(blob, seconds) {
    if (!/mp4/.test(blob.type) || !(seconds > 0)) return blob;
    try {
      const headLen = Math.min(blob.size, 256 * 1024);
      const buf = await blob.slice(0, headLen).arrayBuffer(), dv = new DataView(buf), found = {};
      let stop = false;
      const walk = (start, end) => {
        let p = start;
        while (!stop && p + 8 <= end) {
          let size = dv.getUint32(p), hs = 8;
          const type = String.fromCharCode(dv.getUint8(p + 4), dv.getUint8(p + 5), dv.getUint8(p + 6), dv.getUint8(p + 7));
          if (size === 1) { size = Number(dv.getBigUint64(p + 8)); hs = 16; }
          if (type === 'moof' || type === 'mdat') { stop = true; break; }
          if (size < 8 || p + size > headLen) { stop = true; break; }
          if (type === 'moov' || type === 'trak' || type === 'mdia' || type === 'mvex') walk(p + hs, p + size);
          else if (type === 'mvhd' || type === 'tkhd' || type === 'mdhd' || type === 'mehd') (found[type] = found[type] || []).push(p);
          p += size;
        }
      };
      walk(0, headLen);
      if (!found.mvhd) return blob;
      const put = (off, ver, val) => { if (ver) dv.setBigUint64(off, BigInt(Math.round(val))); else dv.setUint32(off, Math.round(val)); };
      const mv = found.mvhd[0], mvVer = dv.getUint8(mv + 8), movieTS = dv.getUint32(mv + (mvVer ? 28 : 20));
      put(mv + (mvVer ? 32 : 24), mvVer, seconds * movieTS);
      (found.tkhd || []).forEach((p) => { const v = dv.getUint8(p + 8); put(p + (v ? 36 : 28), v, seconds * movieTS); });
      (found.mdhd || []).forEach((p) => { const v = dv.getUint8(p + 8), ts = dv.getUint32(p + (v ? 28 : 20)); put(p + (v ? 32 : 24), v, seconds * ts); });
      (found.mehd || []).forEach((p) => { const v = dv.getUint8(p + 8); put(p + 12, v, seconds * movieTS); });
      return new Blob([buf, blob.slice(headLen)], { type: blob.type });
    } catch (e) { console.warn('duration fix skipped', e); return blob; }
  }
  let ffmpegInst = null, ffmpegLoading = null;
  async function ensureFFmpeg() {
    if (ffmpegInst) return ffmpegInst;
    if (ffmpegLoading) return ffmpegLoading;
    ffmpegLoading = (async () => {
      if (!window.FFmpeg) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.11.6/dist/ffmpeg.min.js';
          s.onload = resolve; s.onerror = () => reject(new Error('ffmpeg script failed to load'));
          document.head.appendChild(s);
        });
      }
      const { createFFmpeg } = window.FFmpeg;
      const ff = createFFmpeg({ corePath: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.11.0/dist/ffmpeg-core.js', log: false });
      await ff.load();
      ffmpegInst = ff;
      return ff;
    })();
    return ffmpegLoading;
  }
  // Chrome's MediaRecorder writes MP4 as a stream of fragments with no final index, so some players (Windows
  // Media Player among them) can't seek the file, and a thumbnail generator reading that same broken index can
  // grab the wrong frame \u2014 that's how an end card ends up looking like it's at the front. Remux (not re-encode,
  // so this is fast and lossless) into a standard, fully-indexed MP4 with the moov box moved to the front.
  // Browsers record MP4 in hundreds of little fragments. This rewrites the index the way a normal MP4 has it (one list up
  // front, fast start) and points at the recorded data where it already is, so a 500 MB video never has to fit in memory.
  async function defragMp4(blob) {
    const rd = async (a, b) => new DataView(await blob.slice(a, b).arrayBuffer()), tag = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
    const kids = (d, a, b) => { const o = []; for (let q = a; q + 8 <= b;) { const n = d.getUint32(q); if (n < 8 || q + n > b) break; o.push({ t: tag(d, q + 4), a: q, b: q + n, c: q + 8 }); q += n; } return o; };
    const kid = (d, x, t) => kids(d, x.c, x.b).find((k) => k.t === t), raw = (d, x) => new Uint8Array(d.buffer.slice(x.a, x.b));
    const u64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4);
    let mv = null; const moofs = [];
    for (let q = 0; q + 8 <= blob.size;) {
      const h = await rd(q, Math.min(blob.size, q + 16)); let n = h.getUint32(0); const t = tag(h, 4); if (n === 1) n = u64(h, 8); else if (n === 0) n = blob.size - q; if (n < 8) break;
      if (t === 'moov') mv = await rd(q, q + n); if (t === 'moof') moofs.push({ at: q, d: await rd(q, q + n) }); q += n;
    }
    if (!mv || !moofs.length) return blob; // already a normal file
    const root = { c: 8, b: mv.byteLength }, mvhd = kid(mv, root, 'mvhd'), mvex = kid(mv, root, 'mvex'), scaleOf = (d, x) => (d.getUint8(x.c) ? d.getUint32(x.c + 20) : d.getUint32(x.c + 12)), mScale = scaleOf(mv, mvhd), T = {};
    kids(mv, root.c, root.b).filter((k) => k.t === 'trak').forEach((k) => {
      const tk = kid(mv, k, 'tkhd'), md = kid(mv, k, 'mdia'), mf = kid(mv, md, 'minf'), id = mv.getUint32(tk.c + (mv.getUint8(tk.c) ? 20 : 12));
      T[id] = { id: id, tkhd: raw(mv, tk), mdhd: raw(mv, kid(mv, md, 'mdhd')), hdlr: raw(mv, kid(mv, md, 'hdlr')), video: !!kid(mv, mf, 'vmhd'), minf: kids(mv, mf.c, mf.b).filter((x) => x.t !== 'stbl').map((x) => raw(mv, x)), stsd: raw(mv, kid(mv, kid(mv, mf, 'stbl'), 'stsd')),
        scale: scaleOf(mv, kid(mv, md, 'mdhd')), S: [], C: [], t: 0, t0: null, def: [0, 0, 0] };
    });
    if (mvex) kids(mv, mvex.c, mvex.b).filter((x) => x.t === 'trex').forEach((x) => { const t = T[mv.getUint32(x.c + 4)]; if (t) t.def = [mv.getUint32(x.c + 12), mv.getUint32(x.c + 16), mv.getUint32(x.c + 20)]; });
    const parts = []; let len = 0;
    moofs.forEach((m) => { const d = m.d; let run = 0; kids(d, 8, d.byteLength).filter((x) => x.t === 'traf').forEach((tr) => {
      const th = kid(d, tr, 'tfhd'), fl = d.getUint32(th.c) & 0xffffff, t = T[d.getUint32(th.c + 4)]; if (!t) throw new Error('unknown track'); let o = th.c + 8, base = m.at; const def = t.def.slice();
      if (fl & 1) { base = u64(d, o); o += 8; } if (fl & 2) o += 4; if (fl & 8) { def[0] = d.getUint32(o); o += 4; } if (fl & 16) { def[1] = d.getUint32(o); o += 4; } if (fl & 32) def[2] = d.getUint32(o);
      const td = kid(d, tr, 'tfdt'); if (td) { const v = d.getUint8(td.c) ? u64(d, td.c + 4) : d.getUint32(td.c + 4); if (t.t0 == null) { t.t0 = v; t.t = v; } else if (v !== t.t && t.S.length) { const z = t.S[t.S.length - 1], n = Math.max(0, z.d + v - t.t); t.t += n - z.d; z.d = n; } }
      kids(d, tr.c, tr.b).filter((x) => x.t === 'trun').forEach((x) => {
        const f = d.getUint32(x.c) & 0xffffff, v = d.getUint8(x.c), n = d.getUint32(x.c + 4); let q = x.c + 8, at = run || base; if (f & 1) { at = base + d.getInt32(q); q += 4; } let first = null; if (f & 4) { first = d.getUint32(q); q += 4; } let bytes = 0;
        for (let i = 0; i < n; i++) { const e = { d: def[0], n: def[1], c: 0 }; let g = i === 0 && first != null ? first : def[2]; if (f & 0x100) { e.d = d.getUint32(q); q += 4; } if (f & 0x200) { e.n = d.getUint32(q); q += 4; } if (f & 0x400) { g = d.getUint32(q); q += 4; } if (f & 0x800) { e.c = v ? d.getInt32(q) : d.getUint32(q); q += 4; } e.k = !(g & 0x10000); t.S.push(e); t.t += e.d; bytes += e.n; }
        run = at + bytes; if (run > blob.size) throw new Error('cut short'); if (!n) return; t.C.push({ o: len, n: n }); len += bytes; const z = parts[parts.length - 1]; if (z && z[1] === at) z[1] = run; else parts.push([at, run]);
      });
    }); });
    const L = Object.values(T).filter((t) => t.S.length); if (!L.length || len > 4e9) throw new Error('nothing to index');
    const w32 = (a) => { const u = new Uint8Array(a.length * 4), d = new DataView(u.buffer); a.forEach((x, i) => d.setUint32(i * 4, x >>> 0)); return u; };
    const box = (t, ...c) => { const n = c.reduce((a, x) => a + x.length, 8), u = new Uint8Array(n); new DataView(u.buffer).setUint32(0, n); for (let i = 0; i < 4; i++) u[4 + i] = t.charCodeAt(i); let q = 8; c.forEach((x) => { u.set(x, q); q += x.length; }); return u; };
    const rle = (S, k) => { const o = []; S.forEach((e) => { const z = o.length; if (z && o[z - 1] === (e[k] >>> 0)) o[z - 2]++; else o.push(1, e[k] >>> 0); }); return o; };
    const dur = (u, off0, off1, v) => { const c = u.slice(), d = new DataView(c.buffer); if (c[8]) { d.setUint32(off1, Math.floor(v / 4294967296)); d.setUint32(off1 + 4, v >>> 0); } else d.setUint32(off0, v); return c; };
    const start = Math.min.apply(null, L.map((t) => (t.t0 || 0) / t.scale)); L.forEach((t) => { t.len = t.S.reduce((a, e) => a + e.d, 0); t.wait = Math.round(((t.t0 || 0) / t.scale - start) * mScale); t.show = Math.round(t.len / t.scale * mScale); });
    const total = Math.max.apply(null, L.map((t) => t.wait + t.show));
    const moov = (shift) => box('moov', dur(raw(mv, mvhd), 24, 32, total), ...L.map((t) => {
      const cto = t.S.some((e) => e.c), lead = cto ? Math.max(0, Math.min.apply(null, t.S.slice(0, 40).reduce((a, e) => { a.push(a.t + e.c); a.t += e.d; return a; }, Object.assign([], { t: 0 })))) : 0, stsc = []; t.C.forEach((c, i) => { if (!i || c.n !== t.C[i - 1].n) stsc.push(i + 1, c.n, 1); });
      return box('trak', dur(t.tkhd, 28, 36, t.wait + t.show), ...(t.wait || lead ? [box('edts', box('elst', w32([0, t.wait ? 2 : 1].concat(t.wait ? [t.wait, 0xffffffff, 0x10000] : [], [t.show, lead, 0x10000]))))] : []),
        box('mdia', dur(t.mdhd, 24, 32, t.len), t.hdlr, box('minf', ...t.minf, box('stbl', t.stsd, box('stts', w32([0, rle(t.S, 'd').length / 2].concat(rle(t.S, 'd')))), ...(cto ? [box('ctts', w32([0x1000000, rle(t.S, 'c').length / 2].concat(rle(t.S, 'c'))))] : []),
          ...(t.video && t.S.some((e) => !e.k) ? [box('stss', w32([0, t.S.filter((e) => e.k).length].concat(t.S.reduce((a, e, i) => { if (e.k) a.push(i + 1); return a; }, []))))] : []),
          box('stsc', w32([0, stsc.length / 3].concat(stsc))), box('stsz', w32([0, 0, t.S.length].concat(t.S.map((e) => e.n)))), box('stco', w32([0, t.C.length].concat(t.C.map((c) => c.o + shift))))))));
    }));
    const ftyp = box('ftyp', new TextEncoder().encode('isom\u0000\u0000\u0002\u0000isomiso2avc1mp41')), head = ftyp.length + moov(0).length + 8, mdat = w32([len + 8, 0x6d646174]);
    const out = new Blob([ftyp, moov(head), mdat].concat(parts.map((x) => blob.slice(x[0], x[1]))), { type: 'video/mp4' }); const long = (X) => (X.length ? Math.max.apply(null, X.map((t) => t.wait / mScale + t.len / t.scale)) : null); out._secs = long(L.filter((t) => t.video)) || long(L); out._aud = long(L.filter((t) => !t.video)); return out;
  }
  async function remuxMp4(blob) {
    if (!/mp4/.test(blob.type)) return blob;
    try { return await defragMp4(blob); } catch (e) { console.warn('mp4 index rebuild failed', e); if (blob.size > 300 * 1048576) return blob; } // too big for the old way: keep it as recorded
    try {
      const ff = await ensureFFmpeg();
      const buf = new Uint8Array(await blob.arrayBuffer());
      ff.FS('writeFile', 'in.mp4', buf);
      await ff.run('-i', 'in.mp4', '-c', 'copy', '-movflags', 'faststart', 'out.mp4');
      const data = ff.FS('readFile', 'out.mp4');
      try { ff.FS('unlink', 'in.mp4'); ff.FS('unlink', 'out.mp4'); } catch (e) { }
      return new Blob([data.buffer], { type: 'video/mp4' });
    } catch (e) { console.warn('mp4 remux skipped, keeping original file', e); return blob; }
  }
  async function freeName(name) { // downloads get their own (1), (2) from the browser; the song folder needs this
    if (!S.dir) return name;
    for (let n = 1; n < 100; n++) {
      const t = n < 2 ? name : name.replace(/(\.[a-z0-9]+)$/i, '-v' + n + '$1');
      try { await S.dir.getFileHandle(t); } catch (e) { if (e.name === 'NotFoundError') return t; return name; }
    }
    return name;
  }
  const inSocial = () => !!S.dir && /^social$/i.test(S.dir.name); // you picked a folder that's already called Social: don't make another one inside it
  async function saveBlob(blob, name, sub) {
    if (sub === 'Social' && inSocial()) sub = '';
    if (S.dir) {
      try {
        const dir = sub ? await S.dir.getDirectoryHandle(sub, { create: true }) : S.dir;
        const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable();
        await w.write(blob); await w.close();
        if ((await (await dir.getFileHandle(name)).getFile()).size !== blob.size) throw new Error('the saved file came up short');
        return '&#10003; Saved <b>' + esc(name) + '</b> into ' + esc(S.dir.name + (sub ? '/' + sub : ''));
      } catch (e) { console.warn('folder save failed, downloading instead', e); }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1800000);
    return '&#8595; Sent <b>' + esc(name) + '</b> to your Downloads folder';
  }

  // ---------- hooks: short clips for TikTok / Reels / Shorts, cut from the same render engine ----------
  // A hook = { id, type, start, len, n, on, done }. Rendered straight from the song timeline (same backgrounds,
  // lyrics and look as the full video), both frame sizes at once, saved into <song folder>/Hooks/.
  // len = what a new one starts at; lo..hi = the usual range (shown as a hint only - any length from 3 s to 2 min is
  // allowed, because a hook should start and stop where the song does); sMin..sMax = what Suggest hooks tries
  const HK = {
    quick: { name: 'Quick', short: 'Q', len: 15, lo: 10, hi: 20, sMin: 12, sMax: 18, color: '#4cd08a', count: 8, gap: 6, ov: 0.5 },
    standard: { name: 'Standard', short: 'S', len: 30, lo: 22, hi: 40, sMin: 26, sMax: 34, color: '#ff6a4d', count: 4, gap: 10, ov: 0.5 },
    extended: { name: 'Extended', short: 'E', len: 45, lo: 40, hi: 75, sMin: 45, sMax: 60, color: '#58b7ff', count: 2, gap: 18, ov: 0.4 },
    // the cuts every song gets for the Social set. 59 and 2:19 sit a hair under the platform limits, because a recording always runs a few tenths long
    cut10: { name: '0:10 hook', short: '10', len: 10, lo: 6, hi: 10, sMin: 8, sMax: 10, max: 10, color: '#f2a7d8', cut: '0m10' },
    cut15: { name: '0:15 cut', short: '15', len: 15, lo: 8, hi: 15, sMin: 12, sMax: 15, max: 15, color: '#8fe0b8', cut: '0m15' },
    cut30: { name: '0:30 cut', short: '30', len: 30, lo: 20, hi: 30, sMin: 24, sMax: 30, max: 30, color: '#ff9d86', cut: '0m30' },
    cutalt: { name: 'Alternate', short: 'Alt', len: 30, lo: 20, hi: 30, sMin: 24, sMax: 30, max: 30, color: '#ffc7b8', cut: 'alt' },
    cut59: { name: '0:59 cut', short: '59', len: 58.5, lo: 40, hi: 58.5, sMin: 50, sMax: 58.5, max: 58.5, color: '#e6bd52', cut: '0m59' },
    cut219: { name: '2:19 cut', short: '2:19', len: 138.5, lo: 60, hi: 138.5, sMin: 115, sMax: 138.5, max: 138.5, color: '#c58bff', cut: '2m19' }
  };
  const HK_MIN = 3, HK_MAX = 120;
  const HK_ORDER = ['quick', 'standard', 'extended', 'cut10', 'cut15', 'cut30', 'cutalt', 'cut59', 'cut219'], HK_HOOKS = HK_ORDER.slice(0, 3), isCut = (h) => !!HK[h.type].cut, hooksOnly = () => S.hooks.filter((h) => !isCut(h)), hkMax = (h) => HK[h.type].max || HK_MAX;
  const SEC_COL = { chorus: '#9a7424', pre: '#2b6f69', post: '#80582c', verse: '#34507f', bridge: '#62428c', intro: '#3b3b3b', outro: '#3b3b3b', inst: '#4f5c30', other: '#4a4a4a' };
  const H = { mode: 'lines', peaks: null, energy: null, forUrl: '', loading: false, sel: null, drag: null, play: null, queue: null, rects: [], base: null, baseKey: '', G: 74, v0: 0, v1: 0 };
  const hkById = (id) => S.hooks.find((h) => h.id === +id);
  const hkDone = (h) => !!(h.done && Math.abs(h.done.start - h.start) < 0.05 && Math.abs(h.done.len - h.len) < 0.05);
  const r10 = (x) => Math.round(x * 10) / 10;
  function hkTotal() { return S.total || H.dur || 0; }
  function secKind(name) {
    const n = String(name).toLowerCase();
    if (/pre[\s-]?chorus|build|lift|climb/.test(n)) return 'pre';
    if (/post[\s-]?chorus/.test(n)) return 'post';
    if (/chorus|hook|refrain/.test(n)) return 'chorus';
    if (/bridge|middle/.test(n)) return 'bridge';
    if (/verse/.test(n)) return 'verse';
    if (/intro/.test(n)) return 'intro';
    if (/outro|coda|ending|fade/.test(n)) return 'outro';
    if (/solo|instrumental|interlude|break|drop|riff/.test(n)) return 'inst';
    return 'other';
  }
  // waveform peaks + loudness (0..1 per quarter second) from the decoded song
  async function hkAnalyze() {
    const url = audio.currentSrc || audio.src;
    if (!S.song || !url || H.loading) return;
    if (H.forUrl === url && H.energy) return;
    H.loading = true; hkDraw();
    const keep = $('mvRenderMsg') ? $('mvRenderMsg').innerHTML : '';
    try {
      ensureGraph();
      const buf = await decodeSong();
      const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
      const N = Math.min(60000, Math.max(2400, Math.ceil(buf.duration * 100))), per = Math.max(1, Math.floor(a.length / N)), peaks = new Float32Array(N);
      for (let i = 0; i < N; i++) { let m = 0; for (let j = i * per, z = Math.min(a.length, j + per); j < z; j += 3) { const v = (Math.abs(a[j]) + Math.abs(b[j])) / 2; if (v > m) m = v; } peaks[i] = m; }
      const win = Math.floor(buf.sampleRate * 0.25), M = Math.ceil(a.length / win), en = new Float32Array(M);
      for (let i = 0; i < M; i++) { let s = 0, c = 0; for (let j = i * win, z = Math.min(a.length, j + win); j < z; j += 6) { const v = (a[j] + b[j]) / 2; s += v * v; c++; } en[i] = Math.sqrt(s / Math.max(1, c)); }
      const srt = Array.from(en).sort((x, y) => x - y), lo = srt[Math.floor(M * 0.1)] || 0, hi = srt[Math.floor(M * 0.95)] || 1;
      for (let i = 0; i < M; i++) en[i] = clamp((en[i] - lo) / Math.max(1e-6, hi - lo), 0, 1);
      const pm = Math.max.apply(null, Array.from(peaks)) || 1;
      for (let i = 0; i < N; i++) peaks[i] /= pm;
      Object.assign(H, { peaks: peaks, energy: en, forUrl: url, dur: buf.duration });
      if (!S.total) S.total = buf.duration;
    } catch (e) { toast('Couldn’t read the song for the waveform: ' + e.message, true); }
    if ($('mvRenderMsg')) $('mvRenderMsg').innerHTML = keep;
    H.loading = false; H.baseKey = ''; pickCuts(); hkDraw(); hkRenderList();
  }
  const enAt = (t) => (H.energy ? H.energy[clamp(Math.floor(t / 0.25), 0, H.energy.length - 1)] : 0.5);
  function enMean(a, b) { let s = 0, c = 0; for (let t = a; t < b; t += 0.25) { s += enAt(t); c++; } return c ? s / c : 0; }
  // where a hook may start: just ahead of each lyric line (so the first word isn't clipped) and on each section marker
  function hkSnaps() {
    const c = new Set();
    S.lines.forEach((L) => c.add(Math.max(0, Math.round((L.start - 0.3) * 10) / 10)));
    sectionsOf().forEach((s) => c.add(Math.round(s.s * 10) / 10));
    return Array.from(c).sort((a, b) => a - b);
  }
  function hkEnds() {
    const c = new Set();
    S.lines.forEach((L) => { c.add(r10(vocalEnd(L) + 0.3)); c.add(r10(L.start - 0.1)); });
    sectionsOf().forEach((s) => c.add(r10(s.s)));
    return Array.from(c).filter((t) => t > 0).sort((a, b) => a - b);
  }
  // snap distance is a few pixels, so zoomed in you can place it exactly
  function hkSnap(t, ends) {
    const tol = H.pxSec ? Math.min(0.9, 8 / H.pxSec) : 0.9;
    let best = t, d = tol;
    (ends ? hkEnds() : hkSnaps()).forEach((s) => { if (Math.abs(s - t) < d) { d = Math.abs(s - t); best = s; } });
    return best;
  }
  // "how chorus-like" each half second is: section markers first, repeated lyric lines as the fallback
  function hkChorusMap() {
    const T = hkTotal(), secs = sectionsOf(), key = (x) => String(x).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), reps = {};
    S.lines.forEach((L) => { const k = key(L.text); reps[k] = (reps[k] || 0) + 1; });
    const KW = { chorus: 1, post: 0.75, pre: 0.55, bridge: 0.35, verse: 0.25, inst: 0.2, other: 0.3, intro: 0, outro: 0.1 };
    const out = new Float32Array(Math.ceil(T * 2) + 2);
    for (let i = 0; i < out.length; i++) {
      const t = i / 2; let v = null;
      secs.forEach((s) => { if (t >= s.s && t < s.e) v = KW[secKind(s.name)]; });
      const L = S.lines.find((x) => t >= x.start && t < Math.min(x.end, x.start + S.cfg.maxHold));
      const r = L ? reps[key(L.text)] : 0, rv = r >= 3 ? 0.9 : r === 2 ? 0.65 : L ? 0.25 : 0.1;
      out[i] = v == null ? rv : Math.max(v, rv * 0.8);
    }
    return out;
  }
  // roughly when the singing of a line stops (last word + a beat), never past the next line
  function vocalEnd(L) { const w = L.words.filter((x) => !x.br); return Math.min(L.end, (w.length ? w[w.length - 1].at : L.start) + 0.8); }
  const midLine = (t) => S.lines.some((L) => t > L.start + 0.15 && t < vocalEnd(L));
  // starting or ending in the middle of a sung line sounds chopped
  function hkEndScore(e) {
    if (e > hkTotal() - 0.2) return -0.3;
    return midLine(e) ? -0.15 : 0.1;
  }
  function hkScore(s, len, cm, secStarts, first, hookStarts) {
    const e = s + len; if (s < 0 || e > hkTotal() + 0.01) return -9;
    let c = 0, n = 0; for (let t = s; t < e; t += 0.5) { c += cm[Math.floor(t * 2)] || 0; n++; } c /= Math.max(1, n);
    let sc = 0.45 * c + 0.3 * enMean(s, e) + 0.25 * enMean(s, s + 2) + hkEndScore(e);
    if (midLine(s)) sc -= 0.2;
    if (s < first - 1.5) sc -= 0.35;                                   // a slow intro gets scrolled past
    if (secStarts.some((x) => Math.abs(x - s) < 0.4)) sc += 0.08;       // starting on a section edge feels intentional
    if (hookStarts.some((x) => Math.abs(x - s) < 0.5)) sc += 0.15;      // ...and on the chorus itself even more
    return sc;
  }
  async function hkSuggest() {
    if (!S.song) return toast('Pick a song first', true);
    if (!S.lines.length) return toast('This song needs saved timestamps first — that’s how hooks find the chorus', true);
    if (hooksOnly().length && !confirm('Replace your ' + hooksOnly().length + ' hook' + (hooksOnly().length > 1 ? 's' : '') + ' with fresh suggestions?')) return;
    await hkAnalyze();
    const cm = hkChorusMap(), secs = sectionsOf(), secStarts = secs.map((s) => s.s), first = S.lines[0].start, out = [];
    const hookStarts = secs.filter((s) => secKind(s.name) === 'chorus').map((s) => { const L = S.lines.find((x) => x.start >= s.s - 0.1); return L ? L.start - 0.3 : s.s; });
    HK_HOOKS.forEach((type) => {
      const d = HK[type], scored = [], cs = new Set(hkSnaps());
      // also try clips that END cleanly just after a line finishes
      S.lines.forEach((L) => { const s = r10(vocalEnd(L) + 0.3 - d.len); if (s >= 0) cs.add(s); });
      const cands = Array.from(cs);
      cands.forEach((s) => {
        let best = null;
        for (let L = d.sMin; L <= d.sMax + 0.001; L += 0.5) { const v = hkScore(s, L, cm, secStarts, first, hookStarts) - 0.006 * Math.abs(L - d.len); if (!best || v > best.v) best = { s: s, len: L, v: v }; }
        if (best && best.v > -5) scored.push(best);
      });
      scored.sort((a, b) => b.v - a.v);
      const chosen = [], floor = scored.length ? scored[0].v - 0.45 : 0;   // only spots nearly as good as the best one
      for (const c of scored) {
        if (chosen.length >= d.count || c.v < floor) break;
        const clash = chosen.some((x) => Math.abs(x.s - c.s) < d.gap || (Math.min(x.s + x.len, c.s + c.len) - Math.max(x.s, c.s)) / Math.min(x.len, c.len) > d.ov);
        if (!clash) chosen.push(c);
      }
      chosen.sort((a, b) => a.s - b.s).forEach((c, i) => out.push({ id: ++_uid, type: type, start: c.s, len: c.len, n: i + 1, on: true }));
    });
    S.hooks = S.hooks.filter(isCut).concat(out); S.dirty = true; H.sel = out.length ? out[0].id : null;
    hkRenderList(); hkDraw();
    toast(out.length ? out.length + ' hooks suggested — drag them around, then Make hooks' : 'Couldn’t find good spots — add hooks by hand', !out.length);
  }
  function hkAdd(type) {
    if (!S.song) return toast('Pick a song first', true);
    const d = HK[type], T = hkTotal(); if (!T) return toast('The song is still loading', true);
    const len = Math.min(d.len, T), start = clamp(hkSnap(Math.max(0, (audio.currentTime || 0) - 0.3)), 0, Math.max(0, T - len));
    const n = S.hooks.filter((h) => h.type === type).reduce((m, h) => Math.max(m, h.n || 0), 0) + 1;
    const h = { id: ++_uid, type: type, start: Math.round(start * 10) / 10, len: len, n: n, on: true };
    S.hooks.push(h); S.dirty = true; H.sel = h.id;
    hkRenderList(); hkDraw();
  }
  // move (start only), or set exact start and/or end - lengths are free between 3 s and 2 min
  function hkSet(h, start, len) {
    const T = hkTotal();
    if (len != null) h.len = r10(clamp(len, HK_MIN, Math.min(hkMax(h), T || HK_MAX)));
    if (start != null) h.start = r10(clamp(start, 0, Math.max(0, T - h.len)));
    if (h.start + h.len > T) h.start = Math.max(0, r10(T - h.len));
    S.dirty = true;
  }
  function hkSetStart(h, t) { const end = h.start + h.len; t = clamp(t, Math.max(0, end - hkMax(h)), end - HK_MIN); h.len = r10(end - r10(t)); h.start = r10(t); S.dirty = true; }
  function hkSetEnd(h, t) { const T = hkTotal(); t = clamp(t, h.start + HK_MIN, Math.min(T, h.start + hkMax(h))); h.len = r10(t - h.start); S.dirty = true; }
  // zoomed view of the song (v0..v1 seconds); 0,0 = the whole song
  function hkView() { const T = hkTotal(); return H.v1 > H.v0 && H.v1 - H.v0 < T ? [H.v0, H.v1] : [0, T]; }
  function hkZoom(a, b) {
    const T = hkTotal(); if (!T) return;
    let w = clamp(b - a, 4, T); a = clamp(a, 0, T - w);
    if (w >= T - 0.01) { H.v0 = 0; H.v1 = 0; } else { H.v0 = a; H.v1 = a + w; }
    H.baseKey = ''; hkDraw();
  }
  function hkZoomHook() { const h = hkById(H.sel); if (!h) return toast('Click a hook first', true); const pad = Math.max(2, h.len * 0.15); hkZoom(h.start - pad, h.start + h.len + pad); }
  function hkPlay(id, tail) {
    const h = hkById(id); if (!h) return;
    if (H.play && H.play.id === h.id && !!H.play.tail === !!tail && !audio.paused) { audio.pause(); H.play = null; hkRenderList(); return; }
    if (!audio.src) return toast('No audio for this song yet', true);
    ensureGraph(); H.sel = h.id; H.play = { id: h.id, end: h.start + h.len, tail: !!tail };
    audio.currentTime = tail ? Math.max(h.start, h.start + h.len - 4) : h.start; audio.play().catch((e) => toast('Audio: ' + e.message, true));
    hkRenderList();
  }
  // ----- timeline -----
  function hkLanes() {
    const lanes = {};
    HK_ORDER.forEach((type) => {
      const rows = [];
      S.hooks.filter((h) => h.type === type).sort((a, b) => a.start - b.start).forEach((h) => {
        let r = rows.findIndex((end) => end <= h.start + 0.01); if (r < 0) { r = rows.length; rows.push(0); }
        rows[r] = h.start + h.len; h._row = r;
      });
      lanes[type] = Math.max(1, rows.length);
    });
    return lanes;
  }
  function hkGeom(W) {
    const lanes = hkLanes(), RH = 15, top = { band: 0, wave: 20 }, waveH = 64;
    let y = top.wave + waveH + 8; const lane = {};
    HK_ORDER.forEach((t) => { lane[t] = { y: y, h: lanes[t] * RH + 4 }; y += lane[t].h + 5; });
    return { W: W, H: y + 2, band: 18, waveY: top.wave, waveH: waveH, lane: lane, RH: RH };
  }
  function hkDraw() {
    const c = $('hkCanvas'); if (!c || H.mode !== 'hooks' || !built) return;
    const T = hkTotal(), dpr = window.devicePixelRatio || 1, W = Math.max(300, c.parentElement.clientWidth), g = hkGeom(W);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(g.H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(g.H * dpr); c.style.height = g.H + 'px'; H.baseKey = ''; }
    const G = H.G, [v0, v1] = hkView(), span = Math.max(0.001, v1 - v0), PW = W - G - 6;
    const x = c.getContext('2d'), X = (t) => G + (T ? (t - v0) / span : 0) * PW;
    H.pxSec = PW / span;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    // static layer: section band + waveform + line ticks, cached until something changes
    const key = [W, g.H, T, v0, v1, H.forUrl, S.ev.length, S.ev.map((e) => e.t + e.text).join('|').length, S.lines.length].join(':');
    if (H.baseKey !== key) {
      const b = H.base || (H.base = document.createElement('canvas'));
      b.width = c.width; b.height = c.height; const bx = b.getContext('2d'); bx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bx.fillStyle = '#0b0907'; bx.fillRect(0, 0, W, g.H);
      bx.font = '600 10px system-ui,sans-serif'; bx.textBaseline = 'middle';
      bx.fillStyle = '#8f8676'; bx.fillText('SECTIONS', 6, g.band / 2 + 1); bx.fillText('SONG', 6, g.waveY + g.waveH / 2);
      HK_ORDER.forEach((t) => { bx.fillStyle = HK[t].color; bx.fillText(HK[t].name.toUpperCase(), 6, g.lane[t].y + g.lane[t].h / 2); });
      if (T) {
        bx.save(); bx.beginPath(); bx.rect(G, 0, PW, g.H); bx.clip();
        const secs = sectionsOf();
        if (!secs.length) { bx.fillStyle = '#6d6556'; bx.fillText('no [section] markers — add some in the timestamps for colored sections', G + 4, g.band / 2 + 1); }
        secs.forEach((s) => {
          const k = secKind(s.name), x0 = X(s.s), x1 = X(s.e);
          bx.fillStyle = SEC_COL[k]; bx.fillRect(x0, 1, Math.max(1, x1 - x0 - 1), g.band - 2);
          bx.fillStyle = 'rgba(255,255,255,.12)'; bx.fillRect(x0, g.waveY, Math.max(1, x1 - x0 - 1), g.waveH); // faint tint behind the wave
          bx.fillStyle = SEC_COL[k]; bx.globalAlpha = 0.28; bx.fillRect(x0, g.waveY, Math.max(1, x1 - x0 - 1), g.waveH); bx.globalAlpha = 1;
          if (x1 - x0 > 24) { bx.save(); bx.beginPath(); bx.rect(x0, 0, x1 - x0 - 2, g.band); bx.clip(); bx.fillStyle = '#fff'; bx.fillText(s.name, x0 + 4, g.band / 2 + 1); bx.restore(); }
        });
        bx.strokeStyle = 'rgba(230,189,82,.22)'; bx.lineWidth = 1;
        S.lines.forEach((L) => { const lx = Math.round(X(L.start)) + 0.5; bx.beginPath(); bx.moveTo(lx, g.waveY); bx.lineTo(lx, g.waveY + 5); bx.stroke(); });
        if (H.peaks) {
          const mid = g.waveY + g.waveH / 2, P = H.peaks, n = P.length;
          bx.fillStyle = '#cfc4ae';
          for (let px = G; px < W - 6; px++) {
            const i0 = Math.floor((v0 + (px - G) / PW * span) / T * n), i1 = Math.max(i0 + 1, Math.floor((v0 + (px + 1 - G) / PW * span) / T * n));
            let m = 0; for (let i = i0; i < i1 && i < n; i++) if (P[i] > m) m = P[i];
            const h = Math.max(1, m * (g.waveH / 2 - 3)); bx.fillRect(px, mid - h, 1, h * 2);
          }
        } else { bx.fillStyle = '#8f8676'; bx.fillText(H.loading ? 'Reading the song\u2026' : 'Waveform loads when the song audio is ready', G + 6, g.waveY + g.waveH / 2); }
        // time ruler along the bottom of the wave: finer ticks as you zoom in
        const step = [0.5, 1, 2, 5, 10, 15, 30, 60].find((st) => st * PW / span >= 55) || 60;
        bx.fillStyle = 'rgba(255,255,255,.55)'; bx.font = '10px system-ui,sans-serif';
        bx.strokeStyle = 'rgba(0,0,0,.85)'; bx.lineWidth = 3; bx.lineJoin = 'round';
        for (let tt = Math.ceil(v0 / step) * step; tt <= v1; tt += step) { const tx = X(tt), lb = step < 1 ? fmtT(tt) : fmtS(tt); bx.fillRect(Math.round(tx), g.waveY + g.waveH - 5, 1, 5); bx.strokeText(lb, tx + 3, g.waveY + g.waveH - 9); bx.fillText(lb, tx + 3, g.waveY + g.waveH - 9); }
        bx.restore();
      }
      HK_ORDER.forEach((t) => { bx.fillStyle = 'rgba(255,255,255,.035)'; bx.fillRect(G, g.lane[t].y, W - G - 6, g.lane[t].h); });
      H.baseKey = key;
    }
    x.clearRect(0, 0, W, g.H); x.drawImage(H.base, 0, 0, W, g.H);
    if (!T) return;
    // selected hook: tint the part of the song it covers
    const sel = hkById(H.sel);
    x.save(); x.beginPath(); x.rect(G, 0, PW, g.H); x.clip();
    if (sel) {
      x.fillStyle = HK[sel.type].color; x.globalAlpha = 0.16; x.fillRect(X(sel.start), 0, X(sel.start + sel.len) - X(sel.start), g.waveY + g.waveH); x.globalAlpha = 1;
      x.strokeStyle = HK[sel.type].color; x.lineWidth = 1; [sel.start, sel.start + sel.len].forEach((tt) => { const ex = Math.round(X(tt)) + 0.5; x.beginPath(); x.moveTo(ex, 0); x.lineTo(ex, g.H); x.stroke(); });
    }
    H.rects = [];
    x.font = '700 10.5px system-ui,sans-serif'; x.textBaseline = 'middle';
    S.hooks.forEach((h) => {
      const d = HK[h.type], L = g.lane[h.type], y0 = L.y + 2 + (h._row || 0) * g.RH, x0 = X(h.start), x1 = X(h.start + h.len), on = h.id === H.sel;
      x.globalAlpha = h.on === false ? 0.35 : 1;
      x.fillStyle = d.color; x.fillRect(x0, y0, Math.max(3, x1 - x0), g.RH - 3);
      if (on) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(x0 + 1, y0 + 1, Math.max(3, x1 - x0) - 2, g.RH - 5); }
      if (x1 - x0 > 16) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(x0 + 2, y0 + 2, 2, g.RH - 7); x.fillRect(x1 - 4, y0 + 2, 2, g.RH - 7); }
      x.fillStyle = '#111'; const lab = (x1 - x0 > 70 ? d.name + ' ' : d.short) + (d.cut ? '' : h.n) + (x1 - x0 > 120 ? ' \u00b7 ' + h.len.toFixed(1) + 's' : '') + (hkDone(h) ? ' \u2713' : '');
      x.save(); x.beginPath(); x.rect(x0, y0, x1 - x0, g.RH); x.clip(); x.fillText(lab, x0 + 7, y0 + (g.RH - 3) / 2 + 1); x.restore();
      x.globalAlpha = 1;
      H.rects.push({ id: h.id, x0: x0, x1: Math.max(x0 + 3, x1), y0: y0, y1: y0 + g.RH - 3 });
    });
    x.restore();
    const t = S.rec ? recTime() : (audio.currentTime || 0), px = Math.round(X(t)) + 0.5;
    x.strokeStyle = '#ff3b30'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, g.H); x.stroke();
    const zl = $('hkZoomLbl'); if (zl) zl.textContent = span < T - 0.01 ? fmtS(v0) + '\u2013' + fmtS(v1) : 'whole song';
    H.geom = g; H.X = X; H.tAt = (cx) => clamp(v0 + (cx - G) / PW * span, 0, T);
  }
  // within 7 px of either end of a bar = trim that end (short bars: the outer third)
  function hkEdge(q, mx) { const w = q.x1 - q.x0, z = Math.min(7, w / 3); return mx <= q.x0 + z ? 'L' : mx >= q.x1 - z ? 'R' : null; }
  function hkWheel(e) {
    const T = hkTotal(); if (!T || !H.tAt) return;
    e.preventDefault();
    const [v0, v1] = hkView(), r = $('hkCanvas').getBoundingClientRect(), at = H.tAt(e.clientX - r.left);
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { const d = (e.deltaX || e.deltaY) / (H.pxSec || 1); hkZoom(v0 + d, v1 + d); return; }
    const f = e.deltaY > 0 ? 1.25 : 0.8, w = (v1 - v0) * f;
    hkZoom(at - (at - v0) * f, at - (at - v0) * f + w);
  }
  function hkPointer(e) {
    const c = $('hkCanvas'), r = c.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (e.type === 'pointerdown') {
      if (!H.tAt) return;
      const hit = H.rects.slice().reverse().find((q) => mx >= q.x0 - 2 && mx <= q.x1 + 2 && my >= q.y0 && my <= q.y1);
      if (hit) {
        const h = hkById(hit.id); H.sel = h.id;
        const edge = hkEdge(hit, mx);
        H.drag = { id: h.id, edge: edge, off: H.tAt(mx) - h.start, moved: false, x: mx };
        c.setPointerCapture(e.pointerId); hkRenderList(); hkDraw(); return;
      }
      if (my < H.geom.waveY + H.geom.waveH + 4) { audio.currentTime = H.tAt(mx); H.play = null; H.drag = { seek: true }; c.setPointerCapture(e.pointerId); hkDraw(); }
      return;
    }
    if (e.type === 'pointermove') {
      if (!H.drag) {
        const over = H.rects.find((q) => mx >= q.x0 - 2 && mx <= q.x1 + 2 && my >= q.y0 && my <= q.y1);
        c.style.cursor = over ? (hkEdge(over, mx) ? 'ew-resize' : 'grab') : (my < (H.geom ? H.geom.waveY + H.geom.waveH + 4 : 0) ? 'pointer' : 'default');
        return;
      }
      if (H.drag.seek) { audio.currentTime = H.tAt(mx); hkDraw(); return; }
      const h = hkById(H.drag.id); if (!h) return;
      if (Math.abs(mx - H.drag.x) > 2) H.drag.moved = true;
      if (!H.drag.moved) return;
      const tm = H.tAt(mx);
      if (H.drag.edge === 'L') hkSetStart(h, e.shiftKey ? tm : hkSnap(tm));
      else if (H.drag.edge === 'R') hkSetEnd(h, e.shiftKey ? tm : hkSnap(tm, true));
      else { let s = tm - H.drag.off; if (!e.shiftKey) s = hkSnap(s); hkSet(h, s, null); }
      hkDraw(); hkRow(h);
      // the preview shows the frame at whatever edge you're moving
      if (audio.paused) audio.currentTime = H.drag.edge === 'R' ? Math.max(h.start, h.start + h.len - 0.05) : h.start;
      return;
    }
    if (e.type === 'pointerup' || e.type === 'pointercancel') {
      const d = H.drag; H.drag = null;
      if (d && !d.seek && d.moved) { hkRenderList(); hkDraw(); }
    }
  }
  // ----- list -----
  function hkRowHtml(h) {
    const d = HK[h.type], out = h.len < d.lo || h.len > d.hi, playing = (tail) => H.play && H.play.id === h.id && !!H.play.tail === tail && !audio.paused;
    return '<div class="hk-row' + (h.id === H.sel ? ' on' : '') + (h.on === false ? ' off' : '') + '" data-hk="' + h.id + '">'
      + '<span class="hk-dot" style="background:' + d.color + '"></span><b class="hk-name">' + d.name + (d.cut ? '' : ' ' + h.n) + '</b>'
      + '<span class="hk-lab">start</span><input class="hk-t" data-hkt="' + h.id + '" value="' + fmtT(h.start) + '" title="Start (M:SS.s) \u2014 type and press Enter">'
      + '<button class="mv-ib" data-hkn="' + h.id + ',s,-0.1" title="Start 0.1s earlier">&minus;</button><button class="mv-ib" data-hkn="' + h.id + ',s,0.1" title="Start 0.1s later">+</button>'
      + '<span class="hk-lab">end</span><input class="hk-t" data-hke="' + h.id + '" value="' + fmtT(h.start + h.len) + '" title="End (M:SS.s) \u2014 type and press Enter">'
      + '<button class="mv-ib" data-hkn="' + h.id + ',e,-0.1" title="End 0.1s earlier">&minus;</button><button class="mv-ib" data-hkn="' + h.id + ',e,0.1" title="End 0.1s later">+</button>'
      + '<span class="hk-len' + (out ? ' out' : '') + '" title="' + (out ? 'Outside the usual ' + d.lo + '\u2013' + d.hi + 's for a ' + d.name + ' hook \u2014 fine if that\u2019s where the song says to cut' : 'Usual ' + d.name + ' length: ' + d.lo + '\u2013' + d.hi + 's') + '">' + h.len.toFixed(1) + 's</span>'
      + '<button class="mv-ib hk-play" data-hkplay="' + h.id + '" title="Play this hook from the start">' + (playing(false) ? '&#10074;&#10074;' : '&#9654;') + '</button>'
      + '<button class="mv-ib hk-play" data-hkplay="' + h.id + ',end" title="Play just the last 4 seconds (check the ending)">' + (playing(true) ? '&#10074;&#10074;' : '&#9654;|') + '</button>'
      + '<button class="mv-ib" data-hkzoom="' + h.id + '" title="Zoom the timeline to this hook">&#128269;</button>'
      + (d.cut ? '<button class="mv-ib" data-hkauto="' + h.id + '" title="Pick the spot for me again">&#8634;</button><span class="mv-dim">for the Social set</span></div>' : '<label class="hk-on" title="Include when you hit Make hooks"><input type="checkbox" data-hkon="' + h.id + '"' + (h.on === false ? '' : ' checked') + '> make</label>'
      + '<span class="hk-made">' + (hkDone(h) ? '&#10003; made' : '') + '</span>'
      + '<button class="mv-ib" data-hkdel="' + h.id + '" title="Delete this hook">&#10005;</button></div>');
  }
  function hkRow(h) { const r = document.querySelector('#hkList [data-hk="' + h.id + '"]'); if (r && document.activeElement && !r.contains(document.activeElement)) r.outerHTML = hkRowHtml(h); }
  function hkRenderList() {
    const box = $('hkList'); if (!box) return;
    const fm = ['16', '9'].filter((f) => $(f === '16' ? 'hk16' : 'hk9').checked).length, on = hooksOnly().filter((h) => h.on !== false).length;
    $('hkCount').textContent = hooksOnly().length ? '(' + hooksOnly().length + ')' : ''; soRender();
    if ($('hkGo') && !H.queue) { $('hkGo').textContent = on ? '🎬 Make ' + on + ' hook' + (on > 1 ? 's' : '') + (fm ? ' (' + on * fm + ' files)' : '') : '🎬 Make hooks'; $('hkGo').disabled = !on || !fm || !!S.rec; }
    if (!S.song) { box.innerHTML = '<div class="mv-dim" style="padding:10px">Pick a song above.</div>'; return; }
    if (!S.hooks.length) { box.innerHTML = '<div class="mv-dim" style="padding:10px">No hooks yet. Hit <b>Suggest hooks</b> for a starting set, or play the song and press <b>+ Quick / + Standard / + Extended</b> where you want one.</div>'; return; }
    const keep = box.scrollTop;
    box.innerHTML = HK_ORDER.map((type) => S.hooks.filter((h) => h.type === type).sort((a, b) => a.start - b.start).map(hkRowHtml).join('')).join('');
    box.scrollTop = keep;
  }
  function hkMode(m) {
    H.mode = m;
    document.querySelectorAll('#view-mkvideo [data-mvtab]').forEach((b) => b.classList.toggle('on', b.dataset.mvtab === m));
    $('mvLinesPane').classList.toggle('hidden', m !== 'lines'); $('mvHooksPane').classList.toggle('hidden', m !== 'hooks'); $('mvSocialPane').classList.toggle('hidden', m !== 'social'); if (m === 'social') { soRender(); hkAnalyze(); }
    document.querySelector('#view-mkvideo .mv-left').classList.toggle('hk', m !== 'lines');
    if (m === 'hooks') { hkRenderList(); H.baseKey = ''; hkDraw(); hkAnalyze(); }
  }
  async function hkMake() {
    if (S.rec || H.queue) return;
    const list = hooksOnly().filter((h) => h.on !== false).sort((a, b) => HK_ORDER.indexOf(a.type) - HK_ORDER.indexOf(b.type) || a.start - b.start);
    const fmts = ['16', '9'].filter((f) => $(f === '16' ? 'hk16' : 'hk9').checked);
    if (!list.length) return toast('Tick at least one hook to make', true);
    if (!fmts.length) return toast('Pick 16:9, 9:16 or both', true);
    const empty = fmts.filter((f) => !S.bg[f].length && !((S.cfg.viz || S.cfg.cv) && (sqImg() || elOk(S.cover[f])))); // the Visualizer uses the song cover
    if (empty.length && !confirm('No backgrounds for ' + empty.map((f) => (f === '16' ? '16:9' : '9:16')).join(' & ') + ' — those hooks will be black behind the lyrics. Keep going?')) return;
    if (!S.dir && !confirm('No song folder picked, so all ' + list.length * fmts.length + ' files will download one at a time.\n\nTip: Cancel, click “Pick song folder” at the top, and they’ll save into a Hooks folder inside it. Download anyway?')) return;
    const secs = list.reduce((a, h) => a + h.len, 0);
    H.queue = { cancel: false, made: 0 };
    $('hkGo').disabled = true; $('hkCancel').classList.remove('hidden'); $('hkProg').classList.remove('hidden');
    $('hkMsg').innerHTML = 'Making ' + list.length + ' hooks — about ' + Math.ceil((secs + list.length * 2) / 60) + ' min (they record in real time, both sizes at once).';
    const log = [];
    for (let i = 0; i < list.length; i++) {
      if (H.queue.cancel) break;
      const h = list[i], d = HK[h.type], names = {};
      fmts.forEach((f) => { names[f] = videoName((S.cfg.viz ? 'Visualizer' : S.lyricsOn ? 'Lyric' : 'No Lyrics') + ' ' + d.name + ' Hook ' + h.n, f, h.len); });
      const res = await makeVideo(h.len, { from: h.start, fmts: fmts, names: names, sub: 'Hooks', fade: $('hkFade').checked, label: 'Hook ' + (i + 1) + ' of ' + list.length + ' · ' + d.name + ' ' + h.n, quiet: true });
      if (!res || res.cancel || res.fail) break;
      h.done = { start: h.start, len: h.len }; S.dirty = true; H.queue.made++;
      log.push('<b>' + d.name + ' ' + h.n + '</b>: ' + res.msgs.join(' &middot; '));
      $('hkMsg').innerHTML = log.join('<br>');
      hkRenderList(); hkDraw();
    }
    const made = H.queue.made, stopped = H.queue.cancel || made < list.length;
    H.queue = null;
    $('hkCancel').classList.add('hidden'); $('hkProg').classList.add('hidden');
    hkRenderList();
    $('hkMsg').innerHTML = (stopped ? 'Stopped after ' + made + ' of ' + list.length + ' hooks.' : '&#10003; All ' + made + ' hooks made' + (S.dir ? ' — they’re in <b>' + esc(S.dir.name) + '/Hooks</b>.' : '.')) + (log.length ? '<br>' + log.join('<br>') : '')
      + (made ? '<br><span class="mv-dim">Hit <b>Save hooks</b> so their spots (and the ✓ made marks) are remembered.</span>' : '');
    toast(stopped ? 'Hooks stopped' : 'Hooks done');
  }

  // ---------- Social set: the same videos for every song, and a checklist of which ones exist ----------
  // What's made is kept for the whole label in data/video-ready.json: { <song id>: { <key>: { file, at, secs, mb, start, len, byHand } } }, so a planner can read it without opening each song.
  const TALL = ['FB', 'IG', 'YT', 'TT', 'TH', 'PIN'], WIDE = ['FB', 'X', 'YT', 'BSKY'], SOC = [
    ['lyric-16-full'], ['lyric-9-full'], ['viz-16-full'], ['viz-9-full'], ['lyric-16-2m19', 'cut219', ['X']], ['viz-16-2m19', 'cut219', ['X']], ['lyric-9-0m59', 'cut59', TALL], ['viz-9-0m59', 'cut59', TALL], ['lyric-16-0m59', 'cut59', WIDE], ['viz-16-0m59', 'cut59', WIDE],
    ['lyric-16-0m30', 'cut30', WIDE], ['lyric-9-0m30', 'cut30', TALL], ['lyric-16-alt', 'cutalt', WIDE], ['lyric-9-alt', 'cutalt', TALL], ['viz-16-0m30', 'cut30', WIDE], ['viz-9-0m30', 'cut30', TALL], ['viz-16-0m15', 'cut15', WIDE], ['viz-9-0m15', 'cut15', TALL], ['lyric-16-hook', 'cut10', WIDE], ['lyric-9-hook', 'cut10', TALL]].map(([k, cut, sites]) => ({ k: k, viz: k[0] === 'v', fmt: k.split('-')[1], cut: cut, sites: sites }));
  const READY = 'data/video-ready.json'; let ready = null, pend = {}, flushing = null;
  const soGot = () => Object.assign({}, S.song && ready && ready[S.song.id], S.song && pend[S.song.id]);
  const soCovered = (j) => j.cut && hkTotal() && hkTotal() <= HK[j.cut].max; // the whole song already fits: the full one does the job
  function soState(j) { const G = soGot(), g = G[j.k]; if (!g) return !soCovered(j) ? '' : G[j.k.replace(/[^-]+$/, 'full')] ? 'covered' : 'waits'; const h = j.cut && S.hooks.find((x) => x.type === j.cut); return h && g.len != null && (Math.abs(g.start - h.start) > 0.05 || Math.abs(g.len - h.len) > 0.05) ? 'moved' : 'done'; }
  const soMissing = () => SOC.filter((j) => ['', 'moved'].includes(soState(j)));
  const SITE = { FB: 'Facebook', X: 'X', IG: 'Instagram', YT: 'YouTube', TT: 'TikTok', TH: 'Threads', BSKY: 'Bluesky', PIN: 'Pinterest' }, soSites = (j, secs) => j.sites || sitesFor(j.fmt, secs), soKind = (j) => (j.viz ? 'Visualizer' : 'Lyric') + (j.cut === 'cutalt' ? ' Alt' : j.cut === 'cut10' ? ' Hook' : '');
  function soWhere(j) {
    const T = hkTotal(), h = j.cut && S.hooks.find((x) => x.type === j.cut), n = soSites(j, h ? h.len : j.cut ? HK[j.cut].len : T || 200), where = '<b>' + n.map((x) => SITE[x]).join(', ') + '</b>';
    return where + (j.cut || j.fmt === '16' || !T || n.includes('YT') ? '' : T <= 180 ? '<span class="bad">Not YouTube: under 3:00 it counts as a Short, and a Short over a minute gets blocked if the song has a Content ID claim</span>' : '<span class="bad">Over 3:00, so Instagram only shows it to people who already follow you</span>');
  }
  function soRender() {
    const box = $('soList'); if (!box) return; if (!S.song) { box.innerHTML = '<div class="mv-dim" style="padding:10px">Pick a song above.</div>'; $('soCount').textContent = ''; $('soGo').disabled = true; return; }
    const G = soGot(), ok = SOC.filter((j) => ['done', 'covered'].includes(soState(j))).length, miss = soMissing(); $('soCount').textContent = '(' + ok + ' of ' + SOC.length + ')';
    box.innerHTML = SOC.map((j) => { const st = soState(j), g = G[j.k], h = j.cut && S.hooks.find((x) => x.type === j.cut);
      return '<div class="so-r' + (st === 'done' || st === 'covered' ? ' done' : '') + '"><input type="checkbox" data-socheck="' + j.k + '"' + (st === 'done' || st === 'covered' ? ' checked' : '') + (st === 'covered' || st === 'waits' ? ' disabled' : '') + ' title="Check it off by hand if you made it somewhere else"><span class="so-n">' + (j.fmt === '16' ? '16\u00d79' : '9\u00d716') + (j.viz ? ' Visualizer' : ' Lyric') + '</span><span class="so-l">' + (!j.cut ? 'Full' : j.cut === 'cutalt' ? 'Alt' : HK[j.cut].name.slice(0, 4)) + '</span><span class="so-t">' + soWhere(j)
        + '<br>' + (st === 'covered' || st === 'waits' ? 'The whole song fits, so the full one covers this' : st === 'moved' ? '<span class="bad">You moved this cut since it was made. Make it again</span>' : g ? (g.file ? esc(g.file) + (g.mb ? ' \u00b7 ' + g.mb + ' MB' : '') : 'Checked off by hand') : (h ? 'From ' + fmtS(h.start) + ' to ' + fmtS(h.start + h.len) + '. ' : '') + 'Will be named ' + esc(videoName(soKind(j), j.fmt, h ? h.len : finalLen(), soSites(j, h ? h.len : finalLen())))) + '</span>'
        + (h && st !== 'covered' && st !== 'waits' ? '<button class="btn btn-ghost mv-sm" data-somove="' + j.cut + '">Move</button>' : '') + (j.cut === 'cut10' && arOff() && st !== 'covered' && st !== 'waits' ? '<button class="btn btn-ghost mv-sm" data-soar="1" title="Where the A&amp;R report says an ad should start">Try ' + Math.floor(arAt / 60) + ':' + ('0' + arAt % 60).slice(-2) + ' from the A&amp;R report</button>' : '') + (st === 'covered' || st === 'waits' ? '' : '<button class="btn btn-ghost mv-sm" data-somake="' + j.k + '"' + (S.rec || S.auto ? ' disabled' : '') + '>' + (g ? 'Make again' : 'Make') + '</button>') + '</div>'; }).join('');
    const mins = Math.ceil(miss.reduce((a, j) => a + (j.cut ? HK[j.cut].len : hkTotal() || 200) + 6, 0) / 60); $('soGo').disabled = !miss.length || !!S.rec || !!S.auto; $('soGo').textContent = !miss.length ? 'All made' : miss.length === SOC.length ? 'Make all ' + SOC.length : 'Make the ' + miss.length + ' missing'; $('soNote').textContent = miss.length ? 'About ' + mins + ' minutes. Keep this tab showing while it works.' : '';
  }
  // the best 59 seconds and the best 2:19, scored the same way as hooks. Only fills in what isn't there, so a cut you moved stays put.
  function pickCuts() {
    const T = hkTotal(); if (!S.song || !T) return; const cm = hkChorusMap(), secs = sectionsOf(), starts = secs.map((x) => x.s), first = S.lines.length ? S.lines[0].start : 0, hooks = secs.filter((x) => secKind(x.name) === 'chorus').map((x) => { const L = S.lines.find((y) => y.start >= x.s - 0.1); return L ? L.start - 0.3 : x.s; });
    const sang = (a, b) => S.lines.filter((x) => x.start < b - 1 && vocalEnd(x) > a + 1).map((x) => x.text.toLowerCase());
    ['cut10', 'cut15', 'cut30', 'cutalt', 'cut59', 'cut219'].forEach((type) => {
      const d = HK[type], main = type === 'cutalt' && S.hooks.find((h) => h.type === 'cut30'), used = main ? new Set(sang(main.start, main.start + main.len)) : null; if (T <= d.max || S.hooks.some((h) => h.type === type)) return; const cs = new Set(hkSnaps()); if (cs.size < 4) for (let t = 0; t < T; t += 4) cs.add(t); let best = null;
      cs.forEach((s) => { for (let L = d.sMin; L <= d.sMax + 0.001; L += type === 'cut219' ? 1.5 : 0.5) { let v = hkScore(s, L, cm, starts, first, hooks) + 0.002 * (L - d.sMin); if (main) { const w = sang(s, s + L); if (s < main.start + main.len && s + L > main.start) v -= 1; if (w.length) v -= 0.6 * w.filter((x) => used.has(x)).length / w.length; else v -= 0.3; } /* the alternate sings something the teaser didn't */ if (v > -5 && (!best || v > best.v)) best = { v: v, s: s, len: L }; } });
      if (!best) best = { s: Math.max(0, Math.min(first - 0.3, T - d.len)), len: d.len }; S.hooks.push({ id: ++_uid, type: type, start: r10(best.s), len: r10(best.len), n: 1, on: true });
    });
  }
  // where the A&R report says a 10-second ad should start, if it says. Offered, never used on its own
  let arAt = null; async function arSpot() { const g = S.song; arAt = null; const t = g && window.ARR ? await window.ARR.spot(g) : null; if (S.song === g) { arAt = t; soRender(); } }
  const arOff = () => { const h = S.hooks.find((x) => x.type === 'cut10'), T = hkTotal(); return arAt != null && h && T && arAt < T - 4 && !(arAt >= h.start - 0.5 && arAt < h.start + h.len - 2); };
  function arUse() { const h = S.hooks.find((x) => x.type === 'cut10'); if (!h || arAt == null) return; const near = S.lines.map((L) => r10(Math.max(0, L.start - 0.3))).filter((s) => s <= arAt + 1 && s >= arAt - 4).pop(); hkSet(h, near != null ? near : Math.max(0, arAt - 0.3), null); hkMode('hooks'); H.sel = h.id; hkRenderList(); hkDraw(); hkZoomHook(); toast('Moved to the report\u2019s spot. Play it, and drag it if it\u2019s off'); }
  async function soLoad() { arSpot(); if (!ready) { try { ready = JSON.parse(B().b64decode((await B().gh(P(READY))).content)); } catch (e) { ready = /not found/i.test(e.message) ? {} : null; } } await soScan(); soRender(); }
  function soMark(k, v) { if (!S.song) return; const id = S.song.id; (pend[id] = pend[id] || {})[k] = v && Object.assign({ at: new Date().toISOString() }, v); soRender(); if (!S.auto) soFlush(); }
  // one save at a time, on top of the newest copy, so two computers can't wipe each other out
  function soFlush() { if (!Object.keys(pend).length) return; flushing = (flushing || Promise.resolve()).then(async () => {
    const now = pend; if (!Object.keys(now).length) return; pend = {};
    for (let n = 0; ; n++) { try { let all = {}, sha; try { const f = await B().gh(P(READY)); sha = f.sha; all = JSON.parse(B().b64decode(f.content)); } catch (e) { if (!/not found/i.test(e.message)) throw e; }
      Object.keys(now).forEach((id) => { const g = all[id] = all[id] || {}; Object.keys(now[id]).forEach((k) => { if (now[id][k]) g[k] = now[id][k]; else delete g[k]; }); }); const body = { message: 'Videos made: ' + Object.keys(now).join(', '), content: B().b64encode(JSON.stringify(all, null, 1)) }; if (sha) body.sha = sha; ready = all; await B().gh(P(READY), { method: 'PUT', body: body }); soRender(); return;
    } catch (e) { if (n > 3) { Object.keys(now).forEach((id) => { pend[id] = Object.assign({}, now[id], pend[id]); }); toast('Couldn\u2019t save the checklist: ' + e.message, true); return; } await wait(1200); } } }); }
  // videos already sitting in the song's folder check themselves off
  async function soScan() {
    if (!S.dir || !S.song || !ready) return; const song = S.song, G = soGot(), found = {}, head = nameHead(); try {
      const look = async (dir, sub) => { for await (const [name, fh] of dir.entries()) { if (fh.kind !== 'file' || (name.indexOf(song.id + '-') !== 0 && name.indexOf(head) !== 0)) continue; /* videos made before Dec 31, 2026 have the older names */ SOC.forEach((j) => { const wh = j.fmt === '16' ? '16x9' : '9x16', isNow = name.indexOf(head) === 0, rest = name.slice(isNow ? head.length : song.id.length); let ok; if (isNow) { const m = rest.match(/^(Lyric|Visualizer)( Alt| Hook)?-(16x9|9x16)-(\d+)m(\d\d)(-(FB|X|IG|YT|TT|TH|BSKY|PIN))*(-v\d+)?\.(mp4|webm)$/), t = m && +m[4] * 60 + +m[5]; ok = m && m[1] + (m[2] || '') === soKind(j) && m[3] === wh && (!j.cut || t >= HK[j.cut].lo - 1 && t <= HK[j.cut].hi + 1); } else ok = new RegExp('^-' + (j.viz ? 'visualizer' : 'lyric') + (j.cut ? '-' + HK[j.cut].cut : '') + '-' + wh + '(-v\\d+)?\\.(mp4|webm)$').test(rest); if (!!j.cut === !!sub && ok) (found[j.k] = found[j.k] || []).push([fh, (sub ? sub + '/' : '') + name]); }); } };
      await look(S.dir, ''); if (inSocial()) await look(S.dir, 'Social'); try { await look(await S.dir.getDirectoryHandle('Social'), 'Social'); } catch (e) { /* no cuts yet */ }
      for (const k of Object.keys(found)) { if (G[k]) continue; let b = null; for (const [fh, n] of found[k]) { const f = await fh.getFile(); if (!b || f.lastModified > b[0].lastModified) b = [f, n]; } if (S.song !== song) return; if (b[0].size > 1e6) (pend[song.id] = pend[song.id] || {})[k] = { at: new Date(b[0].lastModified).toISOString(), file: b[1], mb: Math.round(b[0].size / 1048576) }; }
    } catch (e) { /* folder went away */ } soRender(); soFlush();
  }
  async function soMake(jobs) {
    if (!jobs.length || S.rec || S.auto) return; if (!S.song) return toast('Pick a song first', true); if (jobs.some((j) => !j.viz) && !S.lyricsOn) return toast('Lyric videos need \u201cWith lyrics\u201d turned on under Make video', true); if (jobs.some((j) => !j.viz) && !S.lines.length) return toast('Time the lyrics first', true);
    if (window.showDirectoryPicker && !(await folderReady())) return toast('Pick the song folder first, so the videos have somewhere to land', true); // has to come right after the click
    await hkAnalyze(); while (H.loading) await wait(200); pickCuts(); jobs = jobs.filter((j) => !j.cut || S.hooks.some((h) => h.type === j.cut)); if (!jobs.length) return toast('The whole song fits, so the full one covers it'); soRender();
    $('soMsg').textContent = ''; const p = makeSet(jobs.map((j) => ({ viz: j.viz, fmt: j.fmt, cut: j.cut, key: j.cut ? j.k : '' }))); soRender(); await p; $('soMsg').innerHTML = $('mvRenderMsg').innerHTML; soRender();
  }

  // ---------- wiring ----------
  function wire() {
    const root = $('view-mkvideo');
    $('mvArtist').onchange = () => { fillSongs(); };
    $('mvSong').onchange = () => { if ($('mvSong').value) pickSong($('mvSong').value); };
    $('mvFolderBtn').onclick = pickFolder;
    $('mvDirInput').onchange = function () { onDirInput(this); };
    $('mvReload').onclick = async () => { if (!S.song) return; if (S.tsDirty && !confirm('Throw away your unsaved lyric edits and reload the saved timestamps?')) return; const ok = await loadTimestamps(); S.statusBits[0] = ok ? [true, S.lines.length + ' lyric lines'] : [false, 'no saved timestamps yet']; showStatus(); renderLines(); toast(ok ? 'Timestamps reloaded' : 'Still no saved timestamps', !ok); };
    $('mvEditTs').onclick = () => {
      const song = S.song; window.showTab('lyrics');
      if (!song) return;
      setTimeout(async () => {
        try {
          const a = $('lyrArtist'); if (!a || !Array.from(a.options).some((o) => o.value === song.artistId)) return;
          a.value = song.artistId; await window.lyrLoadSongs(); $('lyrSong').value = song.id; await window.lyrSongChange(); window.edLoadExisting();
        } catch (e) { }
      }, 400);
    };
    $('mvPP').onclick = togglePlay;
    audio.addEventListener('play', () => { $('mvPP').innerHTML = '&#10074;&#10074;'; });
    audio.addEventListener('pause', () => { $('mvPP').innerHTML = '&#9654;'; });
    audio.addEventListener('loadedmetadata', () => { S.total = audio.duration || 0; storyNote(); });
    audio.addEventListener('ended', () => { if (S.rec) finishRender(); });
    audio.addEventListener('error', () => { if (audio.src) toast('Couldn\u2019t load the song audio \u2014 check the MP3 link in Song Catalog', true); });
    const seek = $('mvSeek');
    seek.oninput = () => {
      if (S.rec || !S.total) return;
      S.seeking = true;
      const fl = finalLen(), intro = S.cfg.introHold || 0, target = seek.value / 1000 * fl;
      if (target >= intro && target <= intro + S.total) {
        S.previewT = null;
        if (!audio.paused) audio.pause();
        audio.currentTime = clamp(target - intro, 0, S.total);
      } else {
        if (!audio.paused) audio.pause();
        S.previewT = target;
      }
    };
    seek.onchange = () => { S.seeking = false; };
    // canvas: drag the lyric block, click a word to stress it
    const toFull = (e) => { const r = cv.getBoundingClientRect(), [W, H] = SIZES[S.fmt]; return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    const flat = (p, b) => unTurn({ x: b.cx, y: b.cy, a: b.a }, p); // the word boxes are kept unslanted, so slide the pointer back to match
    const inBlock = (p) => (S.blocks || []).slice().reverse().find((b) => { const q = flat(p, b), pad = 24; return q.x >= b.x - pad && q.x <= b.x + b.w + pad && q.y >= b.y - pad && q.y <= b.y + b.h + pad; });
    cv.addEventListener('pointerdown', (e) => {
      const p = toFull(e), g = boxNow(), how = S.rec ? null : boxGrab(g, p);
      if (how && how !== 'move') { S.drag = { how: how, g: g }; if (!audio.paused) audio.pause(); cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      if (S.rec || (!inBlock(p) && !how)) return;
      if (how && !S.block) { const c = S.cfg; S.drag = { sx: p.x, sy: p.y, ox: g.x / SIZES[S.fmt][0] * 100, oy: g.y / SIZES[S.fmt][1] * 100, key: g.key, moved: false }; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      const b = inBlock(p) || S.block, L = S.lines[b.idx], c = S.cfg, pc = b.pn != null ? piecesOf(L)[b.pn] : null; S.piece = pc ? { key: L.key, n: b.pn } : null;
      const cur = pc ? { x: b.cx / SIZES[S.fmt][0] * 100, y: b.cy / SIZES[S.fmt][1] * 100 } : (S.move === 'line' && c.linePos[L.key]) || { x: c.posX, y: c.posY };
      S.drag = { sx: p.x, sy: p.y, ox: cur.x, oy: cur.y, key: L.key, idx: b.idx, pc: pc, hit: ((q) => S.hits.find((h) => h.pn === b.pn && q.x >= h.x && q.x <= h.x + h.w && q.y >= h.y && q.y <= h.y + h.h))(flat(p, b)), moved: false };
      S.pick = b.idx; cv.setPointerCapture(e.pointerId); e.preventDefault();
    });
    cv.addEventListener('pointermove', (e) => {
      const d = S.drag, p = toFull(e);
      if (!d) { const how = boxGrab(boxNow(), p); cv.style.cursor = how === 'turn' ? 'alias' : how === 'w' ? 'ew-resize' : how === 'h' ? 'ns-resize' : how === 'both' ? 'nwse-resize' : how || inBlock(p) ? 'grab' : 'default'; return; }
      if (d.how) { // sizes grow from the middle, so the box stays where you put it
        const g = d.g, c = S.cfg, [W, H] = SIZES[S.fmt], q = unTurn(g, p), half = (v) => Math.round(v * 2) / 2;
        if (d.how === 'turn') { let a = Math.atan2(p.y - g.y, p.x - g.x) * 180 / Math.PI + (g.ky < 0 ? 90 : -90); a = ((a + 540) % 360) - 180; setVal('tilt', half(clamp(a, -45, 45))); }
        if (d.how === 'w' || d.how === 'both') c.boxW = clamp(half(Math.abs(q.x - g.x) * 200 / W), 8, 100);
        if (d.how === 'h' || d.how === 'both') c.boxH = clamp(half(Math.abs(q.y - g.y) * 200 / H), 4, 100);
        S.dirty = true; syncControls(); return;
      }
      const [W, H] = SIZES[S.fmt], dx = p.x - d.sx, dy = p.y - d.sy;
      if (!d.moved && Math.hypot(dx, dy) < 8) return;
      d.moved = true; cv.style.cursor = 'grabbing';
      setPos(clamp(d.ox + dx / W * 100, 2, 98), clamp(d.oy + dy / H * 100, 2, 98), d.key, d.pc);
    });
    cv.addEventListener('pointerup', () => {
      const d = S.drag; S.drag = null; if (!d) return;
      if (!d.moved && d.hit) { const k = d.hit.key; if (S.cfg.stress[k]) delete S.cfg.stress[k]; else S.cfg.stress[k] = 1; S.dirty = true; }
      renderLines(); syncControls();
    });
    // segmented buttons, sliders, zones, colors, selects
    root.addEventListener('click', (e) => {
      const sb = e.target.closest('.mv-seg button'); if (sb) { segSet(sb.closest('.mv-seg').dataset.g, sb.dataset.v); return; }
      const vp = e.target.closest('[data-vzp]'); if (vp && Z.PRESETS[vp.dataset.vzp]) { Object.assign(S.cfg, clone(Z.PRESETS[vp.dataset.vzp])); S.dirty = true; syncControls(); return; }
      const px = e.target.closest('[data-palx]'); if (px) { const [k, d] = px.dataset.palx.split(','), p = S.cfg[k].slice(); if (+d > 0) p.push(['#ffd23f', '#39ff88', '#4fd8ff', '#ff2d8a', '#ffffff'][p.length % 5]); else p.pop(); S.cfg[k] = p; S.dirty = true; px.blur(); syncControls(); return; }
      const z = e.target.closest('[data-zone]'); if (z) { const [x, y] = z.dataset.zone.split(',').map(Number); setPos(x, y, tgtKey()); return; }
      const ln = e.target.closest('.mv-line');
      const rs = e.target.closest('[data-reset]');
      if (rs) { const L = S.lines[+rs.dataset.reset]; delete S.cfg.linePos[L.key]; delete S.cfg.lineSize[L.key]; delete S.cfg.lineStyle[L.key]; S.dirty = true; renderLines(); syncControls(); return; }
      const now = e.target.closest('[data-evnow]'); if (now) { S.sel = +now.dataset.evnow; evSetTime(now.dataset.evnow, now10()); return; }
      const nd = e.target.closest('[data-evn]'); if (nd) { const [id, d] = nd.dataset.evn.split(','); const ev = evById(id); if (ev) evSetTime(id, ev.t + +d); return; }
      const dl = e.target.closest('[data-evdel]'); if (dl) { evDel(dl.dataset.evdel); return; }
      const mg = e.target.closest('[data-evmerge]'); if (mg) { evMerge(mg.dataset.evmerge); return; }
      const sx = e.target.closest('[data-evsplit]'); if (sx) { evSplit(+sx.dataset.evsplit); return; }
      const cl = e.target.closest('[data-evclr]'); if (cl) { evClearAfter(cl.dataset.evclr); return; }
      if (ln && !e.target.closest('input')) {
        S.sel = +ln.dataset.ev;
        if (ln.dataset.li != null) jumpToLine(+ln.dataset.li);
        else { const ev = evById(S.sel); if (ev) audio.currentTime = Math.max(0, ev.t - 1 - S.cfg.offset); renderLines(); }
        return;
      }
      if (ln) { S.sel = +ln.dataset.ev; ln.parentNode.querySelectorAll('.mv-line.pick').forEach((r) => r.classList.remove('pick')); ln.classList.add('pick'); return; }
      const up = e.target.closest('[data-bgup]'); if (up) { const l = S.bg[S.fmt], i = +up.dataset.bgup; l.splice(i - 1, 0, l.splice(i, 1)[0]); S.dirty = true; renderBg(); return; }
      const rm = e.target.closest('[data-bgrm]'); if (rm) { S.bg[S.fmt].splice(+rm.dataset.bgrm, 1); S.dirty = true; renderBg(); return; }
      const al = e.target.closest('[data-bgalign]'); if (al) { alignBgToSong(+al.dataset.bgalign, al); return; }
      const ch = e.target.closest('[data-fi]'); if (ch) { useFolderFile(+ch.dataset.fi, e.shiftKey); return; }
    });
    root.addEventListener('input', (e) => {
      const r = e.target.closest('[data-k]'); if (r) { setVal(r.dataset.k, +r.value); syncControls(); return; }
      const pc = e.target.closest('[data-pal]'); if (pc) { const [k, i] = pc.dataset.pal.split(','), p = S.cfg[k].slice(); p[+i] = pc.value; S.cfg[k] = p; S.dirty = true; return; }
      const sl = e.target.closest('[data-sel]'); if (sl) { S.cfg[sl.dataset.sel] = sl.value; S.dirty = true; return; }
      const col = e.target.closest('[data-col]'); if (col) { setVal(col.dataset.col, col.value); syncControls(); }
    });
    root.addEventListener('change', (e) => {
      const et = e.target.closest('[data-evt]'); if (et) { evSetTime(et.dataset.evt, parseT(et.value)); return; }
      const ex = e.target.closest('[data-evx]'); if (ex) { evSetText(ex.dataset.evx, ex.value); return; }
      const bs = e.target.closest('[data-bgsec]'); if (bs) { const it = S.bg[S.fmt][+bs.dataset.bgsec], v = bs.value; if (it) { it.sec = v || null; S.dirty = true; } bs.blur(); S.bgPending = false; renderBg(); return; }
      const bt = e.target.closest('[data-bgt]');
      if (bt) { const it = S.bg[S.fmt][+bt.dataset.bgt]; if (it) { it.start = parseT(bt.value); S.dirty = true; } bt.blur(); S.bgPending = false; renderBg(); }
    });
    $('mvLookArtist').onclick = () => saveLook('artist'); $('mvLookAlbum').onclick = () => saveLook('album'); wirePlayerCard();
    $('mvAnim').onchange = function () { setVal('anim', this.value); syncControls(); };
    $('mvFontBtn').onclick = () => { FT.target = 'font'; openDrawer(!FT.open); };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-fontfor]'); if (b) { FT.target = b.dataset.fontfor; openDrawer(true); } const f = e.target.closest('[data-lkfmt]'); if (f) { setFmt(f.dataset.lkfmt); syncControls(); } });
    $('mvFavChips').addEventListener('click', (e) => { const f = e.target.closest('[data-font]'); if (f) applyFont(f.dataset.font); });
    $('mvFontDrawer').addEventListener('click', (e) => {
      const st = e.target.closest('[data-star]'); if (st) { toggleFav(st.dataset.star); return; }
      const tb = e.target.closest('[data-ftab]'); if (tb) { FT.tab = tb.dataset.ftab; $('mvFtList').scrollTop = 0; renderDrawer(); return; }
      const fc = e.target.closest('[data-font]'); if (fc) applyFont(fc.dataset.font);
    });
    $('mvFtClose').onclick = () => openDrawer(false);
    $('mvFtSearch').oninput = function () { FT.q = this.value; renderDrawer(); };
    $('mvFtSample').oninput = function () { FT.sample = this.value.trim(); renderDrawer(); };
    $('mvFtAddBtn').onclick = addGoogleFont;
    $('mvFtAdd').onkeydown = (e) => { if (e.key === 'Enter') addGoogleFont(); };
    $('mvFontDrawer').addEventListener('keydown', (e) => { if (e.key === 'Escape') openDrawer(false); });
    $('mvKen').onchange = function () { S.cfg.kenburns = this.checked; S.dirty = true; };
    $('mvLinkAdd').onclick = () => { if (addLink($('mvLink').value)) $('mvLink').value = ''; };
    $('mvLink').onkeydown = (e) => { if (e.key === 'Enter') $('mvLinkAdd').click(); };
    $('mvFiles').onchange = function () { addFiles(this.files); this.value = ''; };
    $('mvEven').onclick = () => { S.bg[S.fmt].forEach((b) => { b.start = null; b.sec = null; }); S.dirty = true; renderBg(); };
    $('mvEndLink').onchange = function () { if (addLink(this.value, true)) this.value = ''; };
    $('mvEndFile').onchange = function () { addFiles(this.files, true); this.value = ''; };
    $('mvEndClear').onclick = () => { S.end[S.fmt] = null; S.dirty = true; renderEnd(); };
    $('mvLogoLink').onchange = function () { if (addLogoLink(this.value)) this.value = ''; };
    $('mvLogoFile').onchange = function () { addLogoFile(this.files[0]); this.value = ''; };
    $('mvCv').onchange = function () { S.cfg.cv = this.checked; S.dirty = true; if (this.checked) folderFill(); syncControls(); renderBg(); };
    [['mvCvGone', 'cvGone'], ['mvCvBack', 'cvBack']].forEach(([id, k]) => {
      const put = (v) => { S.cfg[k] = v == null || isNaN(v) ? null : v; S.dirty = true; syncControls(); }, i = $(id);
      i.onchange = () => { const v = i.value.trim() ? parseT(i.value) : null; i.blur(); put(v); }; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } };
      document.querySelector('[data-cvnow="' + k + '"]').onclick = () => put(Math.round((audio.currentTime || 0) * 10) / 10);
      document.querySelector('[data-cvauto="' + k + '"]').onclick = () => put(null);
    });
    $('mvCvLogo').onchange = function () { S.cfg.cvLogo = this.checked; S.dirty = true; syncControls(); };
    $('mvLogoClear').onclick = () => { S.logo[S.fmt] = null; S.dirty = true; renderLogo(); };
    wireBasics(); wireWords(); wirePieces();
    $('mvVizBoth').onclick = () => makeSet([{ viz: true, fmt: '16' }, { viz: true, fmt: '9' }]);
    $('mvAllFour').onclick = () => makeSet([{ viz: false, fmt: '16' }, { viz: false, fmt: '9' }, { viz: true, fmt: '16' }, { viz: true, fmt: '9' }]);
    $('mvSave').onclick = () => saveSetup();
    $('mvSaved').onchange = function () { const s = S.songs.find((x) => x.id === this.value); this.value = ''; if (!s || S.rec) return; $('mvArtist').value = s.artistId; fillSongs(); $('mvSong').value = s.id; pickSong(s.id); };
    wireGrip();
    $('mvAddLine').onclick = () => evAdd('New line');
    $('mvTimeIt').onclick = timeIt;
    ['keyup', 'click', 'focusout'].forEach((k) => $('mvLines').addEventListener(k, (e) => { if (e.target.dataset.evx) caretAt = { id: +e.target.dataset.evx, pos: e.target.selectionStart }; }));
    $('mvAddGap').onclick = () => evAdd('[gap]');
    $('mvAddSec').onclick = evAddSection;
    $('mvTsUndo').onclick = tsUndo;
    $('mvTsSave').onclick = () => saveTimestamps(false);
    $('mvLines').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.shiftKey && e.target.dataset.evx) { e.preventDefault(); e.stopPropagation(); const id = +e.target.dataset.evx, pos = e.target.selectionStart, ev = evById(id); if (ev && e.target.value.trim()) { ev.text = e.target.value; } caretAt = { id: id, pos: pos }; evSplit(id); return; }
      if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.stopPropagation(); e.target.blur(); }
      if (e.key === 'Escape' && e.target.matches('input')) { const ev = evById(e.target.dataset.evt || e.target.dataset.evx); if (ev) e.target.value = e.target.dataset.evt ? fmtT(ev.t) : ev.text; e.target.blur(); }
    });
    document.querySelectorAll('#view-mkvideo [data-mvtab]').forEach((b) => { b.onclick = () => hkMode(b.dataset.mvtab); });
    document.querySelectorAll('#view-mkvideo [data-hkadd]').forEach((b) => { b.onclick = () => hkAdd(b.dataset.hkadd); });
    $('hkSuggest').onclick = hkSuggest;
    $('hkGo').onclick = hkMake;
    $('soGo').onclick = () => soMake(soMissing());
    $('soList').addEventListener('click', (e) => { const m = e.target.closest('[data-somake]'), v = e.target.closest('[data-somove]'); if (e.target.closest('[data-soar]')) return arUse(); if (m) soMake([SOC.find((x) => x.k === m.dataset.somake)]); if (v) { const h = S.hooks.find((x) => x.type === v.dataset.somove); hkMode('hooks'); if (h) { H.sel = h.id; hkRenderList(); hkDraw(); } } });
    $('soList').addEventListener('change', (e) => { const c = e.target.closest('[data-socheck]'); if (!c) return; soMark(c.dataset.socheck, c.checked ? { file: '', byHand: true } : null); soFlush(); });
    $('hkList').addEventListener('click', (e) => { const a = e.target.closest('[data-hkauto]'); if (!a) return; e.stopImmediatePropagation(); const h = hkById(a.dataset.hkauto); S.hooks = S.hooks.filter((x) => x !== h); pickCuts(); S.dirty = true; const n = S.hooks.find((x) => x.type === h.type); H.sel = n ? n.id : null; hkRenderList(); hkDraw(); });
    $('hkCancel').onclick = () => { if (H.queue) H.queue.cancel = true; if (S.rec) { S.rec.cancel = true; finishRender(); } };
    $('hkSave').onclick = saveSetup;
    ['hk16', 'hk9'].forEach((id) => { $(id).onchange = hkRenderList; });
    const hc = $('hkCanvas');
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((ev) => hc.addEventListener(ev, hkPointer));
    hc.addEventListener('dblclick', () => { if (H.sel) hkPlay(H.sel); });
    hc.addEventListener('wheel', hkWheel, { passive: false });
    $('hkZoomSel').onclick = hkZoomHook;
    $('hkZoomFit').onclick = () => hkZoom(0, hkTotal());
    if (window.ResizeObserver) new ResizeObserver(() => { if (H.mode === 'hooks') { H.baseKey = ''; hkDraw(); } }).observe(hc.parentElement);
    const hl = $('hkList');
    hl.addEventListener('click', (e) => {
      const pl = e.target.closest('[data-hkplay]'); if (pl) { const [id, w] = pl.dataset.hkplay.split(','); hkPlay(id, w === 'end'); return; }
      const zm = e.target.closest('[data-hkzoom]'); if (zm) { H.sel = +zm.dataset.hkzoom; hkRenderList(); hkZoomHook(); return; }
      const dl = e.target.closest('[data-hkdel]'); if (dl) { S.hooks = S.hooks.filter((h) => h.id !== +dl.dataset.hkdel); S.dirty = true; if (H.sel === +dl.dataset.hkdel) H.sel = null; hkRenderList(); hkDraw(); return; }
      const nd = e.target.closest('[data-hkn]'); if (nd) {
        const [id, which, d] = nd.dataset.hkn.split(','), h = hkById(id);
        if (h) {
          if (which === 'e') { hkSetEnd(h, h.start + h.len + +d); if (audio.paused) audio.currentTime = Math.max(h.start, h.start + h.len - 0.05); }
          else { hkSetStart(h, h.start + +d); if (audio.paused) audio.currentTime = h.start; }
          H.sel = h.id; hkRenderList(); hkDraw();
        }
        return;
      }
      if (e.target.closest('input, select, label')) return;
      const row = e.target.closest('[data-hk]'); if (row) { const h = hkById(row.dataset.hk); H.sel = h.id; if (audio.paused) audio.currentTime = h.start; hkRenderList(); hkDraw(); }
    });
    hl.addEventListener('change', (e) => {
      // typing a start keeps the end where it is (it's a trim, not a move); typing an end trims the end
      const tt = e.target.closest('[data-hkt]'); if (tt) { const h = hkById(tt.dataset.hkt), v = parseT(tt.value); if (h && v != null) { const z = h.start + h.len; if (v > z - HK_MIN || v < z - hkMax(h)) hkSet(h, v, null); else hkSetStart(h, v); /* a start far from here moves the whole cut; a near one only trims it */ H.sel = h.id; if (audio.paused) audio.currentTime = h.start; } hkRenderList(); hkDraw(); return; }
      const te = e.target.closest('[data-hke]'); if (te) { const h = hkById(te.dataset.hke), v = parseT(te.value); if (h && v != null) { if (v < h.start + HK_MIN || v > h.start + hkMax(h)) hkSet(h, v - h.len, null); else hkSetEnd(h, v); H.sel = h.id; } hkRenderList(); hkDraw(); return; }
      const on = e.target.closest('[data-hkon]'); if (on) { const h = hkById(on.dataset.hkon); if (h) { h.on = on.checked; S.dirty = true; } hkRenderList(); hkDraw(); }
    });
    hl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.stopPropagation(); e.target.blur(); } });
    $('mvGo').onclick = () => makeVideo(0);
    $('mvTest').onclick = () => makeVideo(20);
    $('mvCancel').onclick = () => { if (S.rec) { S.rec.cancel = true; finishRender(); } };
    document.addEventListener('keydown', (e) => {
      if (root.classList.contains('hidden') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
      if (e.code === 'Space') { e.preventDefault(); if (e.target && e.target.tagName === 'BUTTON') e.target.blur(); togglePlay(); } // a focused button would also 'click' on key-up and toggle twice
      if (H.mode === 'hooks') {
        const h = hkById(H.sel);
        if (h && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
          e.preventDefault(); const d = (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1);
          if (e.altKey) { hkSetEnd(h, h.start + h.len + d); if (audio.paused) audio.currentTime = Math.max(h.start, h.start + h.len - 0.05); }
          else { hkSet(h, h.start + d, null); if (audio.paused) audio.currentTime = h.start; }
          hkRow(h); hkDraw(); return;
        }
        // [ / ] = set the selected hook's start / end to right where the song is now (great while it plays)
        if (h && (e.code === 'BracketLeft' || e.code === 'BracketRight')) { e.preventDefault(); const t = r10(audio.currentTime || 0); if (e.code === 'BracketLeft') hkSetStart(h, t); else hkSetEnd(h, t); hkRenderList(); hkDraw(); return; }
        if (h && (e.code === 'Delete' || e.code === 'Backspace')) { e.preventDefault(); S.hooks = S.hooks.filter((x) => x !== h); H.sel = null; S.dirty = true; hkRenderList(); hkDraw(); return; }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') return;   // Enter stamps lyric lines - not on the Hooks tab
      }
      if (H.mode === 'social') return;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        const btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (btn && !btn.closest('#mvLines, #mvTsBar')) return; // Enter on other buttons keeps its normal meaning
        if (btn) btn.blur();                                    // a row button still focused from a click
        e.preventDefault(); evStamp();
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); tsUndo(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && S.rec) S.rec.hidden = true; });
    window.addEventListener('beforeunload', (e) => { if (S.rec || S.dirty || S.tsDirty || S.saving) { e.preventDefault(); e.returnValue = ''; } });
    renderLines();
  }

  // the bar under the picture: drag it to trade picture for lyrics (remembered on this computer)
  function wireGrip() {
    const g = $('mvGrip'), v = $('view-mkvideo'), set = (x) => v.style.setProperty('--mvPic', x);
    try { const x = +localStorage.getItem('mvPic'); if (x) set(x); } catch (e) { }
    g.onpointerdown = (e) => {
      e.preventDefault(); g.setPointerCapture(e.pointerId); const y0 = e.clientY, h0 = cv.getBoundingClientRect().height, full = window.innerHeight - (parseFloat(getComputedStyle(v).getPropertyValue('--mvTop')) || 10); let x = 0.5;
      g.onpointermove = (m) => { x = Math.round(clamp((h0 + m.clientY - y0) / full, 0.2, 0.72) * 1000) / 1000; set(x); };
      g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; try { localStorage.setItem('mvPic', x); } catch (z) { } };
    };
  }
  function placeUnderHeader() {
    const h = document.querySelector('header'), top = h && getComputedStyle(h).position === 'sticky' ? h.offsetHeight : 0;
    $('view-mkvideo').style.setProperty('--mvTop', (top + 8) + 'px');
  }
  window.addEventListener('resize', () => { if (built) placeUnderHeader(); });
  async function onShow(looks) {
    build(); looks = looks === true; const swap = !!S.looksMode !== looks; S.looksMode = looks; $('view-mkvideo').classList.toggle('looks', looks); $('mvHead').textContent = looks ? 'Visualizer Looks' : 'Make Video';
    if (swap && looks && H.mode === 'hooks') hkMode('lines');
    if (swap && S.song) { const id = S.song.id; if (!S.rec && !(S.dirty || S.tsDirty)) pickSong(id); else if (looks) { S.cfg.viz = true; syncControls(); } }
    placeUnderHeader();
    if (!FT.ready) { FT.ready = true; loadFontData().then(() => { renderFontBtn(); ensureCurrentFont(); }); }
    if (!S.songs) {
      try { await loadSongs(); } catch (e) { toast('Could not load songs: ' + e.message, true); return; }
    }
    fillArtists(); if (!looks) loadSaved();
  }

  // from the Lyric Timestamps screen: open this song here with one line's words laid out
  async function openWords(id, t) {
    for (let i = 0; i < 100 && !S.songs; i++) await wait(100); const song = (S.songs || []).find((y) => y.id === id); if (!song) return toast('That song isn\u2019t in the catalog yet', true);
    if (S.song && S.song.id === id) { if (S.tsDirty) toast('You have unsaved lyric changes here, so this is showing those', true); else await loadTimestamps(); }
    else { $('mvArtist').value = song.artistId; fillSongs(); $('mvSong').value = id; await pickSong(id); if (!S.song || S.song.id !== id) return; }
    if (H.mode === 'hooks') hkMode('lines'); const near = S.lines.slice().sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t))[0]; if (!near) return;
    S.wOpen = near.evId; S.sel = near.evId; renderLines(); audio.currentTime = Math.max(0, near.start - 0.5);
    document.querySelector('#view-mkvideo .mv-left').scrollIntoView(); window.scrollBy(0, -(parseFloat(getComputedStyle($('view-mkvideo')).getPropertyValue('--mvTop')) || 0));
    const pn = document.querySelector('#mvLines .mv-wp'); if (pn) $('mvLines').scrollTop = pn.previousElementSibling.offsetTop - 4;
  }
  // a random song was added, changed (or taken out) while Make Video already had its list
  function songChanged(song, id) { if (!S.songs) return; const i = S.songs.findIndex((x) => x.id === id); if (i >= 0) S.songs.splice(i, 1); if (song) S.songs.push(song); if (S.song && S.song.id === id && song) S.song = song; if (built) { const a = $('mvArtist').value, v = $('mvSong').value; $('mvArtist').length = 1; fillArtists(); $('mvArtist').value = a; if (a) { fillSongs(); $('mvSong').value = v; } } }
  async function openSong(id) { for (let i = 0; i < 100 && !S.songs; i++) await wait(100); const s = (S.songs || []).find((y) => y.id === id); if (!s) return toast('That song isn\u2019t in the list yet. Refresh and try again', true); $('mvArtist').value = s.artistId; fillSongs(); $('mvSong').value = id; await pickSong(id); }
  window.MV = { tab: hkMode, headOf: headOf, clean: clean, mss: mss, songChanged: songChanged, openSong: openSong, openWords: openWords, onShow: onShow, _state: S, _hk: H, _buildLines: buildLines, _dbx: dbx, _serialize: tsSerialize, flatWords: flatWords, splitLine: splitLine, _derive: deriveLines, _parse: parseEvents, _story: storyTimes, _draw: drawFrame, _secs: sectionsOf, _segs: segsFor, _sheet: sheetSections, _audio: audio, _defrag: defragMp4, _box: boxNow, _so: { list: SOC, state: soState, make: soMake, pick: pickCuts, load: soLoad, ready: () => ready, name: videoName, ours: OUTPUT } };
})();
