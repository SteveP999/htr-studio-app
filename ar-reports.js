// A&R reports: reads the PDF Steve's Songworks makes in ChatGPT (scores, singles, listening notes) and keeps one per album in data/ar-reports.json.
// { '<artistId>|<album>': { at, file, head, heard, cols, songs: [{ t, n, com, sub: [], at, hook, note, wav }], picks: [{ when, t, why }] } }. The A&R Room shows them (social-planner.js); Make Video offers the times as hook spots.
// at = the moment worth listening to, often the ending or the twist, so it is never used for an ad. hook = where a 10-second ad should start, from a line under the song like "Hook: 0:54". Only that one is offered in Make Video.
// It goes by words on the page, not by position, so the layout can shift a little. What it needs: a table whose heading row has Song and Total, and "Title · 0:54" lines for the times.
(() => {
  const FILE = 'data/ar-reports.json', B = () => window.HTRBridge, path = () => '/repos/' + B().OWNER + '/' + B().REPO + '/contents/' + FILE; let all = null, busy = Promise.resolve();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/['\u2018\u2019`]/g, '').replace(/[^a-z0-9\u00c0-\u024f]+/g, ' ').trim(), secs = (t) => { const m = t.split(':').map(Number); return m[0] * 60 + m[1]; };
  const base = (t) => norm(String(t).replace(/\((?:acoustic|studio|live|remix|demo)[^)]*\)/gi, '').replace(/\s+(?:v|ver|version|take)\.?\s*\d+\s*$/i, '')); // "Give or Take V3" is Give or Take
  async function fetchAll() { try { const r = await B().gh(path() + '?t=' + Date.now()); return { v: JSON.parse(B().b64decode(r.content)), sha: r.sha }; } catch (e) { if (/not found/i.test(e.message)) return { v: {} }; throw e; } }
  async function load(fresh) { if (!all || fresh) all = (await fetchAll()).v; return all; }
  // one at a time, on top of the newest copy
  function save(key, rep) { const go = async () => { for (let n = 0; ; n++) { try { const f = await fetchAll(); if (rep) f.v[key] = rep; else delete f.v[key]; await B().gh(path(), { method: 'PUT', body: { message: 'A&R report: ' + key.split('|')[1], content: B().b64encode(JSON.stringify(f.v, null, 1)), ...(f.sha ? { sha: f.sha } : {}) } }); all = f.v; return; } catch (e) { if (n > 3) throw e; await wait(700 * (n + 1)); } } }; return (busy = busy.catch(() => {}).then(go)); }

  async function lines(file) {
    if (!window.pdfjsLib) await new Promise((ok, no) => { const t = document.createElement('script'); t.src = 'vendor/pdfjs/pdf.min.js'; t.onload = ok; t.onerror = () => no(new Error('the PDF reader didn\u2019t load. Check the connection and try again')); document.head.appendChild(t); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js'; const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const L = []; (await (await pdf.getPage(p)).getTextContent()).items.filter((x) => x.str.trim()).map((x) => ({ x: x.transform[4], y: x.transform[5], w: x.width, h: Math.abs(x.transform[3]) || x.height, s: x.str })).sort((a, b) => b.y - a.y).forEach((it) => { const l = L[L.length - 1]; if (l && Math.abs(l.y - it.y) < 4) l.i.push(it); else L.push({ y: it.y, i: [it] }); });
      L.forEach((l) => { const cells = []; l.i.sort((a, b) => a.x - b.x).forEach((it) => { const c = cells[cells.length - 1], gap = c ? it.x - c.end : 99; if (c && gap < it.h * 0.75) { c.s += (gap > it.h * 0.15 && !/\s$/.test(c.s) ? ' ' : '') + it.s; c.end = it.x + it.w; } else cells.push({ x: it.x, end: it.x + it.w, s: it.s }); }); out.push({ p: p, h: Math.max(...l.i.map((i) => i.h)), c: cells.map((c) => c.s.replace(/\s+/g, ' ').trim()), t: cells.map((c) => c.s).join(' ').replace(/\s+/g, ' ').trim() }); });
    }
    return out;
  }
  function parse(L) {
    const tables = [], notes = {}, picks = [], first = L.filter((l) => l.p === 1), top = first.slice().sort((a, b) => b.h - a.h)[0], size = {}; L.forEach((l) => { const k = Math.round(l.h); size[k] = (size[k] || 0) + l.t.length; }); const body = +Object.keys(size).sort((a, b) => size[b] - size[a])[0];
    let T = null, N = null, near = null, heard = '';
    L.forEach((l, i) => {
      if (/^song\b/i.test(l.t) && /\btotal\b/i.test(l.t)) { const h = l.t.replace(/^song\s+total\s*/i, ''); T = { cols: (h.match(/[A-Za-z][A-Za-z.\- ]*?\s*\d{1,3}(?=\s|$)/g) || []).map((x) => x.trim()), rows: [] }; tables.push(T); N = null; return; }
      if (/^song\b/i.test(l.t)) { T = null; N = null; return; } // the loudness table
      const r = T && l.t.match(/^(.+?)\s+(\d{1,3})((?:\s+\d{1,3})+)$/); if (r && +r[2] <= 100) { T.rows.push({ t: r[1].trim(), n: +r[2], sub: r[3].trim().split(/\s+/).map(Number) }); return; }
      const s = l.t.match(/^(.+?)\s*[\u00b7\u2022\u2013\u2014|-]\s*(\d{1,2}:\d{2})$/); if (s) { T = null; N = near = notes[norm(s[1])] = { at: secs(s[2]), note: '', wav: '' }; return; }
      if (near && /^(?:\d+-second )?hook(?: spot| start)?\s*[:\u00b7\u2022\u2013\u2014-]?\s*\d{1,2}:\d{2}/i.test(l.t)) { near.hook = secs(l.t.match(/\d{1,2}:\d{2}/)[0]); return; } // above or below the file name
      if (N) { const w = l.t.match(/\S.*\.(?:wav|mp3|flac)$/i); if (w) { N.wav = w[0]; N = null; } else if (l.h > body * 1.25 || /\d\d ?\/ ?\d\d$/.test(l.t)) N = null; else N.note += (N.note ? ' ' : '') + l.t; }
      const say = /(?:\bheard|listening covered|listened)\b/i; if (!heard && say.test(l.t)) { let t = l.t; const q = L[i + 1]; if (!/[.!?]$/.test(t) && q && q.p === l.p) t += ' ' + q.t; heard = (t.match(/[^.!?]+[.!?]?/g) || [t]).find((x) => say.test(x)).trim(); }
      const w = l.p === 1 && l.c.length > 1 && l.c[0].match(/^(?:[\d\u2013\u2014 -]+ ?weeks? (?:before|after)|album day|release day)$/i); if (w) { const q = L[i + 1]; picks.push({ when: l.c[0], t: l.c.slice(1).join(' '), why: q && q.p === 1 && q.c.length === 1 && !/^\d/.test(q.t) ? q.t : '' }); }
    });
    if (!tables.length || tables[0].rows.length < 2) throw new Error('I couldn\u2019t find the score table in that PDF. It needs a table with Song and Total across the top');
    const com = {}; if (tables[1]) tables[1].rows.forEach((r) => { com[norm(r.t)] = r.n; });
    const songs = tables[0].rows.map((r) => Object.assign({ t: r.t, n: r.n, sub: r.sub }, com[norm(r.t)] != null ? { com: com[norm(r.t)] } : {}, notes[norm(r.t)] || {})), m = (top ? top.t : '').split(/\s+\/\s+/);
    return { head: top ? top.t : '', artist: m.length > 1 ? m[0] : '', album: m.length > 1 ? m.slice(1).join(' / ') : m[0] || '', heard: heard, cols: tables[0].cols, songs: songs, picks: picks };
  }
  // which catalog song each row is. The first take listed is the album's; other takes of the same song are extras
  function match(rep, L) { const used = {}; return rep.songs.map((r) => { const g = L.find((s) => norm(s.title) === norm(r.t)) || L.find((s) => base(s.title) === base(r.t)), extra = !!(g && used[g.id]); if (g) used[g.id] = 1; return Object.assign({}, r, { song: g, extra: extra }); }); }
  window.ARR = { load: load, save: save, get: (k) => (all || {})[k], all: () => all || {}, read: async (f) => parse(await lines(f)), match: match, _parse: parse, _lines: lines, norm: norm, base: base,
    // the report's hook start for one song, for Make Video
    spot: async (song) => { try { const r = (await load())[song.artistId + '|' + song.album]; if (!r) return null; const x = match(r, [song]).find((y) => y.song && !y.extra); return x && x.hook != null ? x.hook : null; } catch (e) { return null; } } };
})();
