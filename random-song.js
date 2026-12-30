/* HTR Studio: Random Song. Put one song on hellotexasrecords.com without building an artist. Anybody in Studio can do the whole thing here:
   title, name, song, cover, words (timed with one click, or tapped by hand), link. Everything saves from the browser straight to GitHub.
   Page: hello-texas-records/play/<id>/ . The radio player runs it from radio/labels/<id>.json ("solo": one song, nothing to browse).
   It is also a real song in the catalog (master-songs.json, artist id "random-songs", song id random-<id>), off the radio and the
   homepage, so Make Video, Lyric Timestamps, Song Extras and the Song Catalog all work on it. */
(function () {
  const $ = (id) => document.getElementById(id), B = () => window.HTRBridge, SITE = 'SteveP999/hello-texas-records', HOME = 'https://hellotexasrecords.com', RAW = 'https://raw.githubusercontent.com/' + SITE + '/main/', MASTER = 'data/master-songs.json', RS = 'random-songs';
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), toast = (m, e) => B().toast(m, e), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const urlOf = (id) => HOME + '/play/' + id + '/', clock = (t) => Math.floor(t / 60) + ':' + ('0' + (t % 60).toFixed(1)).slice(-4);
  let built = false, busy = false, log = [], dirty = false, song = null, cover = null, lines = [], cur = 0, edit = null, blobUrl = '', run = 0, draft = '', quiet = false, moving = '';
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12))).map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''), sung = () => lines.filter((l) => !l.gap);
  const au = new Audio(); au.preload = 'auto'; au.crossOrigin = 'anonymous';

  function build() {
    if (built) return; built = true;
    $('view-random').innerHTML = `<style>
      #rsList{max-height:46vh;overflow:auto;border:1px solid var(--line);border-radius:10px;margin-top:10px} .rs-l{display:flex;gap:8px;align-items:center;padding:7px 10px;border-bottom:1px solid var(--line);cursor:pointer} .rs-l.cur{background:var(--panel2);outline:2px solid var(--warn);outline-offset:-2px} .rs-l .t{width:58px;color:var(--warn);font-family:monospace;flex:none} .rs-l .w{flex:1;min-width:0} .rs-l button{padding:3px 9px} .rs-l.sung .w{color:var(--ok)}
      .rs-drop{border:2px dashed var(--line);border-radius:10px;padding:16px;text-align:center;cursor:pointer} .rs-two{display:grid;grid-template-columns:1fr 1fr;gap:0 14px} @media(max-width:700px){.rs-two{grid-template-columns:1fr}} #rsTap{font-size:18px;padding:14px 26px}</style>
      <div class="card editor" style="max-width:820px"><h3 id="rsHead">Random Song</h3>
      <div class="sub">Put one song on hellotexasrecords.com without building an artist. You get a link to text. After that it works like any other song: find it under <b>Random Songs</b> in Make Video, Lyric Timestamps and the rest. It stays off the radio.</div>
      <div class="rs-two"><div><label>Song title</label><input id="rsTitle"></div><div><label>Artist name</label><input id="rsName"></div></div>
      <div class="rs-two"><div><label>The song</label><div class="rs-drop" id="rsSong"><b>Drop the MP3 or WAV here</b><br><span class="sub">or click to pick it</span></div><input id="rsLink" placeholder="or paste a Dropbox link" style="margin-top:8px"></div>
      <div><label>The cover</label><div class="rs-drop" id="rsCover"><b>Drop the picture here</b><br><span class="sub">or click to pick it</span></div></div></div>
      <input type="file" id="rsSongF" accept="audio/*,.mp3,.wav,.m4a" style="display:none"><input type="file" id="rsCoverF" accept="image/*" style="display:none">
      <label>The words (optional)</label><textarea id="rsWords" rows="7" placeholder="Paste the lyrics. [Bracket notes] are taken out for you."></textarea>
      <div class="save-bar"><button class="btn btn-blue" id="rsTimeIt">✨ Time it for me</button><button class="btn btn-ghost" id="rsLine">Tap them in by hand</button><span class="sub" id="rsLineMsg" style="margin:0"></span></div>
      <div id="rsBox" class="hidden" style="margin-top:12px"><div class="row" style="align-items:center;gap:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="rsPlay">Play</button><input type="range" id="rsSeek" min="0" max="1000" value="0" style="flex:1;min-width:140px"><span id="rsTime" class="sub" style="margin:0">0:00.0</span></div>
        <div style="text-align:center;margin:12px 0"><button class="btn btn-red" id="rsTap">Tap when this line starts</button> <button class="btn btn-ghost" id="rsBack">Back one</button><div class="sub" style="margin-top:8px">Press <b>Play</b>, then hit the <b>space bar</b> as each line starts. Missed one? <b>Back one</b> (or Backspace) backs the song up too. Click any line to hear it.</div></div>
        <div id="rsList"></div></div>
      <div class="save-bar" style="margin-top:18px"><button class="btn btn-red" id="rsGo">Make the link</button><button class="btn btn-ghost" id="rsNew">Start over</button><span class="sub" id="rsMsg" style="margin:0"></span></div>
      <div id="rsOut"></div></div>
      <div class="card" style="max-width:820px;margin-top:18px"><h3>Random songs on the site</h3><div id="rsLog" class="sub">Loading\u2026</div></div>`;
    const drop = (box, inp, take) => { const d = $(box), f = $(inp); d.onclick = () => f.click(); f.onchange = () => { if (f.files[0]) take(f.files[0]); f.value = ''; }; d.ondragover = (e) => { e.preventDefault(); d.style.borderColor = 'var(--warn)'; }; d.ondragleave = () => { d.style.borderColor = ''; }; d.ondrop = (e) => { e.preventDefault(); d.style.borderColor = ''; if (e.dataTransfer.files[0]) take(e.dataTransfer.files[0]); }; };
    drop('rsSong', 'rsSongF', takeSong); drop('rsCover', 'rsCoverF', takeCover);
    $('rsLink').onchange = (e) => takeLink(e.target.value.trim());
    $('rsTimeIt').onclick = timeIt;
    $('rsLine').onclick = () => { readWords(); if (!sung().length) return toast('Paste the words first', true); if (!au.getAttribute('src')) return toast('Add the song first', true); $('rsBox').classList.remove('hidden'); draw(); $('rsBox').scrollIntoView({ block: 'nearest' }); };
    $('rsWords').onchange = () => { dirty = true; readWords(); draw(); };
    $('rsPlay').onclick = toggle; $('rsTap').onclick = tap; $('rsBack').onclick = back; $('rsGo').onclick = save; $('rsNew').onclick = async () => { if (busy) return; if ((song || lines.length) && !await window.uiConfirm('Clear all of this and start over?')) return; clear(); };
    $('rsSeek').oninput = (e) => { if (au.duration) au.currentTime = e.target.value / 1000 * au.duration; };
    au.ontimeupdate = () => { $('rsTime').textContent = clock(au.currentTime); if (au.duration && document.activeElement !== $('rsSeek')) $('rsSeek').value = au.currentTime / au.duration * 1000; mark(); };
    au.onplay = au.onpause = () => { $('rsPlay').textContent = au.paused ? 'Play' : 'Pause'; }; $('rsSeek').onpointerup = () => $('rsSeek').blur();
    au.onerror = () => { if (au.getAttribute('src')) toast('Couldn\u2019t play that song file', true); };
    $('rsList').onclick = (e) => {
      const r = e.target.closest('[data-i]'); if (!r) return; const i = +r.dataset.i, b = e.target.closest('button'); if (b) b.blur();
      if (b) dirty = true; if (b && b.dataset.d === 'x') { lines.splice(i, 1); if (cur > i) cur--; cur = Math.min(cur, lines.length); words(); return draw(); }
      if (b) { if (lines[i].t != null) lines[i].t = Math.max(0, Math.round((lines[i].t + +b.dataset.d) * 10) / 10); return draw(); }
      cur = i; if (lines[i].t != null) au.currentTime = Math.max(0, lines[i].t - 1.5); draw();
    };
    document.addEventListener('keydown', (e) => { if ($('view-random').classList.contains('hidden') || $('rsBox').classList.contains('hidden') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && document.activeElement.type !== 'range') return; if (e.code === 'Space') { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); if (!e.repeat) { if (au.paused) toggle(); else tap(); } } if (e.code === 'Backspace') { e.preventDefault(); back(); } });
    document.addEventListener('keyup', (e) => { if (e.code === 'Space' && !$('view-random').classList.contains('hidden') && (document.activeElement || {}).tagName === 'BUTTON') e.preventDefault(); });
    $('rsLog').onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const id = b.dataset.id; if (b.dataset.a === 'copy') copy(urlOf(id)); if (b.dataset.a === 'edit') open(id); if (b.dataset.a === 'video') { window.showTab('mkvideo'); window.MV.openSong(id); } if (b.dataset.a === 'move') { moving = moving === id ? '' : id; drawLog(); } if (b.dataset.a === 'mgo') moveIt(id); if (b.dataset.a === 'mnew') { const p = log.find((x) => x.id === id); window.showTab('newartist'); $('naName').value = p.artist; window.naPreview(); toast('Create the artist here, then come back to Random Song and move it over'); } if (b.dataset.a === 'down') takeDown(id); };
    draft = newId(); loadLog();
  }

  // ---- what you add ----
  function play(src) { au.pause(); if (/^blob:/.test(src)) blobUrl = src; au.src = src; }
  function takeSong(f) { if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|flac|aac|ogg)$/i.test(f.name)) return toast('That isn\u2019t a song file', true); if (blobUrl) URL.revokeObjectURL(blobUrl); song = { name: f.name, get: async () => new Uint8Array(await f.arrayBuffer()) }; play(URL.createObjectURL(f)); $('rsLink').value = ''; shown('rsSong', f.name); }
  function takeLink(u) { if (!u) return; if (!/^https:\/\/\S*dropbox/i.test(u) || /\/scl\/fo\//i.test(u)) return toast('Paste a Dropbox link to the song itself', true); const src = window.MV._dbx(u); let n = 'Dropbox song'; try { n = decodeURIComponent(new URL(u).pathname.split('/').pop()); } catch (e) { /* odd link */ } song = { name: n, get: async () => { const r = await fetch(src); if (!r.ok) throw new Error('Dropbox wouldn\u2019t hand over the song'); return new Uint8Array(await r.arrayBuffer()); } }; play(src); shown('rsSong', n); }
  function takeCover(f) { if (!/^image\//.test(f.type)) return toast('That isn\u2019t a picture', true); cover = f; shown('rsCover', f.name, URL.createObjectURL(f)); }
  function shown(id, name, pic) { $(id).innerHTML = (pic ? '<img src="' + esc(pic) + '" style="height:84px;border-radius:6px"><br>' : '') + '<b style="color:var(--ok)">\u2713 ' + esc(name) + '</b><br><span class="sub">click to change it</span>'; }
  function clear() { run++; au.pause(); au.removeAttribute('src'); song = cover = edit = null; draft = newId(); dirty = false; lines = []; cur = 0; ['rsTitle', 'rsName', 'rsLink', 'rsWords'].forEach((k) => { $(k).value = ''; }); $('rsSong').innerHTML = '<b>Drop the MP3 or WAV here</b><br><span class="sub">or click to pick it</span>'; $('rsCover').innerHTML = '<b>Drop the picture here</b><br><span class="sub">or click to pick it</span>'; $('rsBox').classList.add('hidden'); $('rsOut').innerHTML = ''; $('rsMsg').textContent = ''; $('rsHead').textContent = 'Random Song'; $('rsGo').textContent = 'Make the link'; draw(); }

  // ---- lining up the words ----
  function readWords() { // keeps the times of lines that didn't change
    const old = lines.slice(); let at = 0;
    lines = $('rsWords').value.split(/\r?\n/).map((x) => { const m = x.match(/^\s*(\d+):(\d{2}(?:\.\d+)?)\s+(.+)$/), t = m ? +m[1] * 60 + parseFloat(m[2]) : null; return { t: t, raw: m ? m[3].trim() : '', text: (m ? m[3] : x).replace(/\[[^\]]*\]/g, '').trim() }; }).map((l) => (l.text || l.t == null ? l : { t: l.t, text: l.raw || '[gap]', gap: true })).filter((l) => l.text);
    if (!lines.some((l) => l.gap) && lines.length) lines = lines.concat(old.filter((l) => l.gap)); // the quiet spots aren't in the box, so carry them over
    lines.forEach((l) => { if (l.t != null) return; const k = old.findIndex((o, i) => i >= at && o.text === l.text); if (k >= 0) { l.t = old[k].t; at = k + 1; } });
    const n = lines.findIndex((l) => l.t == null); cur = n < 0 ? lines.length : n; tidy();
  }
  function tidy() { // quiet spots sit where they belong in time, not at the end of the list
    const g = lines.filter((l) => l.gap).sort((a, b) => a.t - b.t); if (!g.length) return; const at = lines[cur], w = sung(); lines = [];
    w.forEach((l) => { while (g.length && l.t != null && g[0].t <= l.t) lines.push(g.shift()); lines.push(l); }); lines = lines.concat(g); cur = at ? lines.indexOf(at) : lines.length;
  }
  function words() { $('rsWords').value = sung().map((l) => l.text).join('\n'); }
  function draw() {
    $('rsList').innerHTML = lines.map((l, i) => '<div class="rs-l' + (i === cur ? ' cur' : '') + '" data-i="' + i + '"><span class="t">' + (l.t == null ? '\u2013' : clock(l.t)) + '</span><span class="w">' + (l.gap ? '<i style="color:var(--muted)">(no words here)</i>' : esc(l.text)) + '</span>' + (l.t == null ? '' : '<button class="btn btn-ghost" data-d="-0.1" title="A little earlier">\u2212</button><button class="btn btn-ghost" data-d="0.1" title="A little later">+</button>') + '<button class="btn btn-ghost" data-d="x" title="Take this line out">\u2715</button></div>').join('');
    const all = sung().length, left = sung().filter((l) => l.t == null).length; $('rsLineMsg').textContent = !all ? '' : left ? (all - left) + ' of ' + all + ' lines timed' : 'All ' + all + ' lines are timed'; $('rsTap').disabled = cur >= lines.length; $('rsTap').textContent = cur < lines.length ? 'Tap when this line starts' : 'All done';
    const c = $('rsList').querySelector('.cur'), L = $('rsList'); if (c) L.scrollTop = Math.max(0, c.offsetTop - L.offsetTop - L.clientHeight / 2); mark();
  }
  function mark() { let k = -1; lines.forEach((l, i) => { if (l.t != null && l.t <= au.currentTime && (k < 0 || l.t >= lines[k].t)) k = i; }); $('rsList').querySelectorAll('.rs-l').forEach((r, i) => r.classList.toggle('sung', i === k)); }
  function toggle() { if (!au.getAttribute('src')) return toast('Add the song first', true); if (au.paused) au.play().catch(() => {}); else au.pause(); }
  function tap() { if (cur >= lines.length) return; if (au.paused) return toggle(); dirty = true; lines[cur].t = Math.max(0, Math.round((au.currentTime - 0.15) * 10) / 10); cur++; while (lines[cur] && lines[cur].gap) cur++; draw(); }
  function back() { let k = cur - 1; while (lines[k] && lines[k].gap) k--; if (k < 0) return; dirty = true; cur = k; lines[cur].t = null; const p = lines[cur - 1]; au.currentTime = p && p.t != null ? Math.max(0, p.t - 1) : 0; draw(); }

  async function mp3() { if (!song.mp3) { const d = await song.get(); song.mp3 = /\.mp3$/i.test(song.name.split('?')[0]) ? d : (await window.MS.matched([{ name: song.name, data: d }], say))[0]; } return song.mp3; }
  // same aligner as the rest of Studio. The song goes up to a private spot only for as long as the job runs.
  async function timeIt() {
    if (busy) return; readWords(); if (!sung().length) return toast('Paste the words first', true); if (!song && !edit) return toast('Add the song first', true);
    if (sung().some((l) => l.t != null) && !await window.uiConfirm('Time all the words again? What\u2019s here now gets replaced when it\u2019s done.')) return;
    busy = true; const btns = ['rsTimeIt', 'rsGo', 'rsNew'], key = 'random-' + (edit ? edit.id : draft), tell = (m) => { $('rsLineMsg').textContent = m; }; btns.forEach((k) => { $(k).disabled = true; });
    try {
      let from; const text = sung().map((l) => l.text).join('\n'), base = '/repos/' + B().OWNER + '/' + B().REPO + '/contents/';
      if (song) { tell('Sending the song\u2026'); from = 'data/lyric-uploads/' + key + '.mp3'; const body = { message: 'Random song: timing the words', content: await b64(await mp3()) }; say(''); try { body.sha = (await B().gh(base + from + '?x=' + Date.now())).sha; } catch (e) { /* first time */ } await B().gh(base + from, { method: 'PUT', body: body }); }
      else from = RAW + 'play/' + edit.id + '/song.mp3?v=' + (edit.label.rev || '');
      await B().alignSong({ id: key, mp3: from }, text, (m) => tell(m && m + ' (usually 6 to 9 minutes)'));
      const got = B().b64decode((await B().gh(base + 'data/lyrics/' + key + '-timestamps.txt?ref=main&x=' + Date.now())).content), keep = $('rsWords').value; lines = []; $('rsWords').value = got; readWords();
      dirty = true; if (!sung().length) { $('rsWords').value = keep; readWords(); throw new Error('nothing came back'); } words(); cur = lines.length; $('rsBox').classList.remove('hidden'); draw(); toast('Every line is timed. Play it and fix anything that looks off');
    } catch (e) { draw(); toast('Timing didn\u2019t work: ' + e.message + '. You can still tap them in by hand', true); } finally { say(''); busy = false; btns.forEach((k) => { $(k).disabled = false; }); }
  }

  // ---- saving ----
  const b64 = (u8) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('couldn\u2019t read a file')); r.readAsDataURL(new Blob([u8])); });
  const say = (m) => { if (built) $('rsMsg').textContent = m; };
  // several files, one save (no content = delete); starts over from the newest copy if something else saved meanwhile
  async function commit(files, message) {
    const g = (p, o) => B().gh('/repos/' + SITE + '/git/' + p, o), post = (p, body) => g(p, { method: 'POST', body: body }), tree = [];
    for (let i = 0; i < files.length; i++) { const f = files[i]; if (f.b64) say('Uploading ' + (i + 1) + ' of ' + files.length + '\u2026'); tree.push({ path: f.path, mode: '100644', type: 'blob', sha: f.b64 ? (await post('blobs', { content: f.b64, encoding: 'base64' })).sha : null }); }
    for (let k = 0; ; k++) {
      const head = (await g('ref/heads/main?x=' + Date.now())).object.sha, base = (await g('commits/' + head)).tree.sha, t = await post('trees', { base_tree: base, tree: tree }), c = await post('commits', { message: message, tree: t.sha, parents: [head] });
      try { await g('refs/heads/main', { method: 'PATCH', body: { sha: c.sha } }); return; } catch (e) { if (k > 3) throw e; await wait(1500); }
    }
  }
  function page(id, title, name) {
    const u = urlOf(id), go = '/radio/?label=' + id;
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">\n<title>' + esc(title) + '</title><link rel="icon" href="icon.png">\n<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc('A song by ' + name) + '"><meta property="og:url" content="' + u + '"><meta property="og:image" content="' + u + 'cover.jpg"><meta name="twitter:card" content="summary_large_image">\n<script>location.replace(' + JSON.stringify(go) + ')<\/script></head>\n<body style="background:#0b0b11;color:#f2ede3;font-family:sans-serif"><p><a style="color:#e8ad4a" href="' + go + '">Play ' + esc(title) + '</a></p></body></html>\n';
  }
  function label(id, title, name, rev, was) {
    const u = '/play/' + id + '/', w = was || {};
    return Object.assign({}, w, { id: id, rev: rev, solo: true, name: 'Hello Texas Records', radio: title, url: HOME + '/', logo: '/htr-logo.png', icon: u + 'icon.png', manifest: '/radio/manifest.json', people: [{ id: id, name: name, siteUrl: HOME + '/' }], artists: [id], stations: [{ id: 'song', name: title, shortName: title, color: '#e8ad4a', art: u + 'cover.jpg' }], look: w.look || {},
      songs: [{ id: id, title: title, artist: name, artistId: id, album: '', cover: u + 'cover.jpg?v=' + rev, audio: HOME + u + 'song.mp3?v=' + rev, lyrics: u + 'lyrics.txt?v=' + rev, videos: [] }] });
  }
  async function picture(size, type) { const im = await createImageBitmap(cover), k = Math.min(im.width, im.height), n = Math.min(size, k), c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, n, n); return c.toDataURL(type, 0.88).split(',')[1]; }
  async function save() {
    if (busy) return; const title = $('rsTitle').value.trim(), name = $('rsName').value.trim();
    if (!title) return toast('Give it a title', true); if (!name) return toast('Who\u2019s the artist?', true); if (!song && !edit) return toast('Add the song', true); if (!cover && !edit) return toast('Add a cover', true);
    readWords(); draw(); const left = lines.filter((l) => l.t == null).length;
    if (left && !await window.uiConfirm(left === sung().length ? 'The words aren\u2019t timed yet, so they won\u2019t show on the screen. Go ahead without them?' : left + ' line' + (left > 1 ? 's aren\u2019t' : ' isn\u2019t') + ' timed, so ' + (left > 1 ? 'they' : 'it') + ' won\u2019t show. Go ahead anyway?')) return;
    busy = true; run++; const me = run, was = edit; $('rsGo').disabled = true; $('rsOut').innerHTML = ''; au.pause();
    try {
      const id = was ? was.id : draft, dir = 'play/' + id + '/', rev = Date.now().toString(36), files = [];
      if (song) { say('Getting the song ready\u2026'); const d = await mp3(); files.push({ path: dir + 'song.mp3', b64: await b64(d) }); }
      if (cover) files.push({ path: dir + 'cover.jpg', b64: await picture(1200, 'image/jpeg') }, { path: dir + 'icon.png', b64: await picture(180, 'image/png') });
      const timed = lines.filter((l) => l.t != null).sort((a, b) => a.t - b.t).map((l) => clock(l.t) + '\t' + l.text).join('\n');
      files.push({ path: dir + 'lyrics.txt', b64: B().b64encode((timed || '0:00.0\t[no words]') + '\n') }, { path: dir + 'index.html', b64: B().b64encode(page(id, title, name)) }, { path: 'radio/labels/' + id + '.json', b64: B().b64encode(JSON.stringify(label(id, title, name, rev, was && was.label), null, 2) + '\n') });
      await commit(files, 'Random song');
      say('Adding it to your catalog\u2026'); const sid = 'random-' + id, u = HOME + '/' + dir; let row = null;
      await master((all) => { row = all.find((x) => x.id === sid); const mine = { artist: name, title: title, coverImage: u + 'cover.jpg?v=' + rev, albumCover: u + 'cover.jpg?v=' + rev, audioFile: u + 'song.mp3', audio: u + 'song.mp3', audioSrc: u + 'song.mp3', shareUrl: u, lyrics: sung().map((l) => l.text).join('\n') };
        if (row) Object.assign(row, mine); else all.push(row = Object.assign({ id: sid, artistId: RS, album: 'Singles', genre: '', releaseType: 'single', releaseDate: '', wavUrl: '', youtubeUrl: '', featured: false, explicit: false, includeOnRadio: false, includeOnHomepage: false, isLatest: false, unique: '', radio: '', writer: '', workNo: '', regDate: '', iswc: '', sunoPrompt: '', sunoLink: '', tags: [], videos: [], streaming: {}, added: new Date().toISOString() }, mine)); }, 'Random song: ' + title);
      if (dirty && sung().length) { await B().commitFile('data/lyrics/' + sid + '-sheet.txt', row.lyrics + '\n', 'Random song: words'); if (timed) { quiet = true; try { await B().commitFile('data/lyrics/' + sid + '-timestamps.txt', timed + '\n', 'Random song: word times'); } finally { quiet = false; } } }
      dirty = false; if (window.MV && window.MV.songChanged) window.MV.songChanged(row, sid);
      edit = { id: id, label: label(id, title, name, rev, was && was.label) }; song = cover = null; head();
      say(''); out(id, false); toast('Saved. Now it just has to go live'); goLive(id, rev, me);
    } catch (e) { say(''); toast('Couldn\u2019t save it: ' + e.message + '. Nothing here is lost, so try again', true); } finally { busy = false; $('rsGo').disabled = false; }
  }
  async function goLive(id, rev, me) { // GitHub publishes it: usually a minute or two
    for (let i = 0; i < 100; i++) { await wait(6000); if (me !== run) return; try { const r = await fetch(HOME + '/radio/labels/' + id + '.json?x=' + Date.now(), { cache: 'no-store' }); if (r.ok && (await r.json()).rev === rev) { if (me === run) { out(id, true); toast('It\u2019s live. The link is ready to send'); } return; } } catch (e) { /* not yet */ } }
    if (me === run && $('rsLive')) $('rsLive').textContent = 'Saved, but GitHub is slow today. Try the link later.';
  }
  function out(id, up) { const u = urlOf(id); $('rsOut').innerHTML = '<div style="margin-top:14px;padding:14px;border:1px solid var(--' + (up ? 'ok' : 'warn') + ');border-radius:10px"><b id="rsLive">' + (up ? 'It\u2019s live. Ready to send.' : 'Saved. Waiting for it to go live, usually a couple of minutes. Don\u2019t send it yet.') + '</b><div style="margin:8px 0;word-break:break-all"><a href="' + u + '" target="_blank" rel="noreferrer">' + u + '</a></div><button class="btn btn-blue" id="rsCopy">Copy the link</button></div>'; $('rsCopy').onclick = () => copy(u); }
  function head() { $('rsHead').textContent = 'Random Song: ' + $('rsTitle').value; $('rsGo').textContent = 'Save the changes'; }

  // ---- the ones you've added ----
  async function copy(u) { try { await navigator.clipboard.writeText(u); toast('Copied. Paste it in a text'); } catch (e) { window.prompt('Copy this link:', u); } }
  const pageOf = (s) => s.id.replace(/^random-/, ''), path = (p) => '/repos/' + B().OWNER + '/' + B().REPO + '/contents/' + p;
  // change the catalog: read it fresh, change it, save it. If something else saved in between, start over so nothing is lost.
  async function master(change, message) {
    for (let k = 0; ; k++) {
      const f = await B().gh(path(MASTER)), all = JSON.parse(B().b64decode(f.content)); change(all);
      try { await B().gh(path(MASTER), { method: 'PUT', body: { message: message, content: B().b64encode(JSON.stringify(all, null, 2)), sha: f.sha } }); if (B().refresh) B().refresh(); mine(all); return; } catch (e) { if (k > 3 || !/match|409|conflict|sha/i.test(e.message)) throw e; await wait(1500); }
    }
  }
  function mine(all) { log = all.filter((x) => x.artistId === RS).reverse(); drawLog(); }
  async function loadLog() { try { mine(JSON.parse(B().b64decode((await B().gh(path(MASTER))).content))); } catch (e) { $('rsLog').textContent = 'Couldn\u2019t load the list: ' + e.message; } }
  function drawLog() { const b = (a, id, t) => '<button class="btn btn-ghost" style="padding:5px 10px" data-a="' + a + '" data-id="' + esc(id) + '">' + t + '</button>'; $('rsLog').innerHTML = log.length ? log.map((p) => '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:11px 0;border-bottom:1px solid var(--line)"><b style="flex:1;color:var(--cream)">' + esc(p.title) + ' <span style="color:var(--muted);font-weight:400">' + esc(p.artist) + '</span></b>' + b('copy', pageOf(p), 'Copy link') + b('edit', pageOf(p), 'Change it') + b('video', p.id, 'Make a video') + b('move', p.id, 'Move to an artist') + b('down', pageOf(p), 'Take it down') + '</div>' + (moving === p.id ? movePanel(p) : '')).join('') : 'None yet.'; }
  async function open(id) {
    if (busy) return; if (song && !await window.uiConfirm('You have a song in the form that isn\u2019t saved. Open this one instead?')) return; busy = true;
    try {
      const file = async (p) => B().b64decode((await B().gh('/repos/' + SITE + '/contents/' + p + '?x=' + Date.now())).content), L = JSON.parse(await file('radio/labels/' + id + '.json')), p = log.find((x) => pageOf(x) === id) || {}; let ly = ''; try { ly = B().b64decode((await B().gh(path('data/lyrics/random-' + id + '-timestamps.txt?ref=main&x=' + Date.now()))).content); } catch (e) { ly = await file('play/' + id + '/lyrics.txt'); }
      clear(); edit = { id: id, label: L }; $('rsTitle').value = L.songs[0].title; $('rsName').value = L.songs[0].artist;
      $('rsWords').value = ly; readWords(); const got = lines; // never timed: the plain words are in the catalog
      if (p.lyrics && !got.length) { $('rsWords').value = p.lyrics; lines = got; readWords(); } words(); const v = '?v=' + (L.rev || '');
      play(RAW + 'play/' + id + '/song.mp3' + v); shown('rsSong', 'The song that\u2019s up now'); shown('rsCover', 'The cover that\u2019s up now', RAW + 'play/' + id + '/cover.jpg' + v); if (lines.length) $('rsBox').classList.remove('hidden'); draw(); head(); $('view-random').scrollIntoView();
    } catch (e) { toast('Couldn\u2019t open it: ' + e.message, true); } finally { busy = false; }
  }
  async function takeDown(id) {
    const p = log.find((x) => pageOf(x) === id); if (!p || busy || !await window.uiConfirm('Take down \u201c' + p.title + '\u201d? The link stops working for whoever has it, and it comes out of your catalog.')) return; busy = true;
    try {
      const l = await B().gh('/repos/' + SITE + '/contents/play/' + id + '?x=' + Date.now()).catch((e) => { if (/not found/i.test(e.message)) return []; throw e; });
      if (l.length) await commit(l.map((f) => ({ path: f.path })).concat({ path: 'radio/labels/' + id + '.json' }), 'Take down a random song');
      await master((all) => { const i = all.findIndex((x) => x.id === 'random-' + id); if (i >= 0) all.splice(i, 1); }, 'Random song: took one down'); if (window.MV && window.MV.songChanged) window.MV.songChanged(null, 'random-' + id); if (edit && edit.id === id) clear(); toast('Taken down. It can take a few minutes to disappear');
    } catch (e) { toast('Couldn\u2019t take it down: ' + e.message, true); } finally { busy = false; }
  }
  // ---- it's a keeper: hand the song to a real artist. The song id stays, so its words, videos and share link all come along. ----
  function movePanel(p) {
    const A = B().getArtists().filter((a) => a.id !== RS).sort((a, b) => a.name.localeCompare(b.name)), same = A.find((a) => B().slugify(a.name) === B().slugify(p.artist));
    return '<div class="editor" style="padding:4px 14px 16px;margin:8px 0;border:1px solid var(--warn);border-radius:10px"><div class="rs-two"><div><label>Artist</label><select id="rsTo"><option value="">\u2014 pick an artist \u2014</option>' + A.map((a) => '<option value="' + esc(a.id) + '"' + (a === same ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select></div><div><label>Album</label><input id="rsAlbum" value="Singles"></div></div><div class="toggles"><label class="chk"><input type="checkbox" id="rsRadio"> Play on HTR Radio</label></div>'
      + '<div class="save-bar"><button class="btn btn-red" data-a="mgo" data-id="' + esc(p.id) + '">Move it</button><button class="btn btn-ghost" data-a="mnew" data-id="' + esc(p.id) + '">They\u2019re not an artist yet</button><span class="sub" id="rsMoveMsg" style="margin:0"></span></div><div class="sub" style="margin-top:8px">The words, videos and share link come along, so anybody who already has the link is fine.</div></div>';
  }
  async function moveIt(sid) {
    const p = log.find((x) => x.id === sid), a = B().getArtists().find((x) => x.id === $('rsTo').value), album = $('rsAlbum').value.trim() || 'Singles', radio = $('rsRadio').checked; if (busy || !p) return; if (!a) return toast('Pick the artist', true); if (!a.githubRepo) return toast(a.name + ' doesn\u2019t have a site to put it on', true);
    if (!await window.uiConfirm('Move \u201c' + p.title + '\u201d to ' + a.name + ' and publish it on their site' + (radio ? ' and the radio' : '') + '?')) return;
    busy = true; const id = pageOf(p), say2 = (m) => { if ($('rsMoveMsg')) $('rsMoveMsg').textContent = m; };
    try {
      say2('Copying the cover\u2026'); const f = await B().gh('/repos/' + SITE + '/contents/play/' + id + '/cover.jpg?x=' + Date.now()), im = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + f.content.replace(/\s/g, ''))).blob()), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
      const sl = B().slugify, single = /^singles?$/i.test(album), cov = 'images/covers/' + a.id + '-' + sl(p.title) + '-cover.png', raw = 'https://raw.githubusercontent.com/' + a.githubRepo + '/main/'; await B().putFile(a.githubRepo, cov, c.toDataURL('image/png').split(',')[1], 'HTR Studio: cover for ' + p.title);
      say2('Moving it\u2026'); let row = null, no = 1, art = '';
      await master((all) => { row = all.find((x) => x.id === sid); if (!row) throw new Error('it isn\u2019t in the catalog anymore'); const al = all.filter((x) => x.artistId === a.id && x.id !== sid && String(x.album || '').toLowerCase() === album.toLowerCase()); no = al.length + 1; art = (al.find((x) => x.albumCover) || {}).albumCover || raw + cov; Object.assign(row, { artistId: a.id, artist: a.name, album: al[0] ? al[0].album : album, trackNumber: no, albumOrder: no, genre: a.genre || '', coverImage: raw + cov, albumCover: single ? raw + cov : art, includeOnRadio: radio }); }, 'HTR Studio: move ' + p.title + ' to ' + a.name);
      const sj = '/repos/' + a.githubRepo + '/contents/songs.json', own = (u) => u.replace(raw, ''); let l = [], sha; try { const x = await B().gh(sj); sha = x.sha; l = JSON.parse(B().b64decode(x.content)); } catch (e) { if (!/not found/i.test(e.message)) throw e; }
      l = l.filter((x) => x.id !== sid); l.push({ id: sid, num: String(l.length + 1).padStart(2, '0'), title: row.title, artist: a.name, album: row.album, trackNumber: no, albumOrder: no, albumCover: own(row.albumCover), type: 'single', isLatest: false, cover: cov, audio: row.audio, audioSrc: row.audio, videos: row.videos || [], includeOnRadio: radio, includeOnHomepage: false, explicit: !!row.explicit, tags: [], streaming: row.streaming || {} });
      const body = { message: 'HTR Studio: add song ' + row.title, content: B().b64encode(JSON.stringify(l, null, 2)) }; if (sha) body.sha = sha; await B().gh(sj, { method: 'PUT', body: body });
      say2('Updating the share page\u2026'); const lf = 'radio/labels/' + id + '.json', L = JSON.parse(B().b64decode((await B().gh('/repos/' + SITE + '/contents/' + lf + '?x=' + Date.now())).content)); L.rev = Date.now().toString(36); L.people[0].name = L.songs[0].artist = a.name; await commit([{ path: 'play/' + id + '/index.html', b64: B().b64encode(page(id, row.title, a.name)) }, { path: lf, b64: B().b64encode(JSON.stringify(L, null, 2) + '\n') }], 'Random song: moved');
      say2('Publishing\u2026'); await B().dispatch('build-artist.yml', { artist_id: a.id, dry_run: 'false' }); if (radio) await B().dispatch('publish-radio.yml', { dry_run: 'false' });
      if (window.MV && window.MV.songChanged) window.MV.songChanged(row, sid); moving = ''; drawLog(); if (edit && edit.id === id) clear(); toast(row.title + ' is ' + a.name + '\u2019s now. Their site is publishing');
    } catch (e) { say2(''); toast('The move didn\u2019t finish: ' + e.message + (log.some((x) => x.id === sid) ? '. The song is still in Random Songs' : '. The song did move in the catalog. Publish the artist from the Roster to finish'), true); } finally { busy = false; }
  }

  // Make Video or Lyric Timestamps saved new word times: put them on the share page too
  async function newWords(sid, text) {
    if (quiet) return; const id = sid.replace(/^random-/, ''), f = 'radio/labels/' + id + '.json';
    try { const L = JSON.parse(B().b64decode((await B().gh('/repos/' + SITE + '/contents/' + f + '?x=' + Date.now())).content)), rev = Date.now().toString(36); L.rev = rev; L.songs[0].lyrics = '/play/' + id + '/lyrics.txt?v=' + rev; await commit([{ path: 'play/' + id + '/lyrics.txt', b64: B().b64encode(text) }, { path: f, b64: B().b64encode(JSON.stringify(L, null, 2) + '\n') }], 'Random song: words'); toast('The share page gets the new words too, in a couple of minutes'); } catch (e) { if (!/not found/i.test(e.message)) toast('The words saved, but the share page didn\u2019t get them: ' + e.message, true); }
  }
  window.RS = { _reload: loadLog, newWords: newWords, onShow: build, stop: () => { if (built) au.pause(); } };
})();
