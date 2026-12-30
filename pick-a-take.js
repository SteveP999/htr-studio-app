/* HTR Studio: Pick a Take. Make a private link where someone hears a few versions of a song and picks one, no sign-in.
   The page and matched-loudness MP3s go to hello-texas-records/pick/<random id>/. Which letter is which file stays in the
   private repo (data/picks.json), so the listener is choosing blind. */
(function () {
  const $ = (id) => document.getElementById(id), B = () => window.HTRBridge, SITE = 'SteveP999/hello-texas-records', URLB = 'https://hellotexasrecords.com/pick/', LOG = 'data/picks.json', L = 'ABCDEFGHIJ';
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), toast = (m, e) => B().toast(m, e), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let takes = [], cover = null, busy = false, built = false, log = [];
  function build() {
    if (built) return; built = true;
    $('view-picks').innerHTML = `<div class="card editor" style="max-width:760px"><h3>Pick a Take</h3>
      <div class="sub">Send somebody a few versions of one song and let them choose. They get a link, no sign-in. They only see Version A, B, C, and they're all set to the same loudness so the loud one doesn't win by default.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px"><div><label>Song title</label><input id="pkTitle"></div><div><label>Artist (optional)</label><input id="pkArtist"></div><div><label>Who's it for? (optional)</label><input id="pkTo" placeholder="First name"></div><div><label>Picture (optional)</label><input type="file" id="pkCover" accept="image/*"></div></div>
      <label>Note to them (optional)</label><input id="pkNote" placeholder="Same song, five ways. Which one would you turn up?">
      <label>The versions</label>
      <div id="pkDrop" style="border:2px dashed var(--line);border-radius:10px;padding:20px;text-align:center;cursor:pointer"><b>Drop the audio files here</b> <span style="color:var(--muted)">or click to pick them (MP3 or WAV, up to 10)</span><input type="file" id="pkFiles" accept="audio/*,.mp3,.wav,.m4a,.flac" multiple style="display:none"></div>
      <div class="row" style="margin-top:8px"><input id="pkLink" placeholder="or paste a Dropbox or Suno link and press Enter"></div>
      <div id="pkList" style="margin-top:10px"></div>
      <div class="save-bar"><button class="btn btn-red" id="pkGo">Make the link</button><button class="btn btn-ghost" id="pkMix">Shuffle the order</button><span class="sub" id="pkMsg" style="margin:0"></span></div>
      <div id="pkOut"></div></div>
      <div class="card" style="max-width:760px;margin-top:18px"><h3>Links you've sent</h3><div id="pkLog" class="sub">Loading\u2026</div></div>`;
    const d = $('pkDrop'), f = $('pkFiles'); d.onclick = () => f.click(); f.onclick = (e) => e.stopPropagation(); f.onchange = () => { add(f.files); f.value = ''; };
    d.ondragover = (e) => { e.preventDefault(); d.style.borderColor = 'var(--warn)'; }; d.ondragleave = () => { d.style.borderColor = ''; }; d.ondrop = (e) => { e.preventDefault(); d.style.borderColor = ''; add(e.dataTransfer.files); };
    $('pkCover').onchange = function () { cover = this.files[0] || null; };
    $('pkLink').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(e.target.value.trim()); } }; $('pkLink').onchange = (e) => addLink(e.target.value.trim());
    $('pkMix').onclick = () => { for (let i = takes.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [takes[i], takes[j]] = [takes[j], takes[i]]; } draw(); };
    $('pkList').onclick = (e) => { const x = e.target.closest('[data-pkx]'); if (x && !busy) { takes.splice(+x.dataset.pkx, 1); draw(); } }; $('pkGo').onclick = make;
    $('pkLog').onclick = (e) => { const c = e.target.closest('[data-pkcopy]'), k = e.target.closest('[data-pkdown]'); if (c) copy(c.dataset.pkcopy); if (k) takeDown(k.dataset.pkdown); };
    draw(); loadLog();
  }
  function draw() { $('pkList').innerHTML = takes.map((t, i) => '<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><b style="color:var(--warn);width:80px">Version ' + L[i] + '</b><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(t.name) + '</span><button class="btn btn-ghost" style="padding:3px 9px" data-pkx="' + i + '" title="Take it out">&#10005;</button></div>').join('') + (takes.length ? '<div class="sub" style="margin:8px 0 0">Only you see these file names.</div>' : ''); }
  function add(files) { Array.from(files).filter((f) => /^audio\//.test(f.type) || /\.(mp3|wav|m4a|flac|aac|ogg)$/i.test(f.name)).forEach((f) => { if (takes.length < 10) takes.push({ name: f.name, get: async () => new Uint8Array(await f.arrayBuffer()) }); else toast('Ten is the most it takes', true); }); draw(); }
  function addLink(u) {
    if (!u) return; let src, name; const s = u.match(/suno\.(?:com|ai)\/(?:song\/)?([0-9a-f]{8}-[0-9a-f-]{27})/i) || u.match(/([0-9a-f]{8}-[0-9a-f-]{27})\.mp3/i);
    if (s) { src = 'https://cdn1.suno.ai/' + s[1] + '.mp3'; name = 'Suno ' + s[1].slice(0, 8); }
    else if (/suno\.com\/s\//i.test(u)) return toast('That\u2019s Suno\u2019s short link. Open it, then copy the long address from the top of the browser', true);
    else if (/dropbox\.com\/scl\/fo\//i.test(u)) return toast('That\u2019s a folder link. Copy the link to each file instead', true);
    else if (/^https:\/\//i.test(u)) { src = window.MV._dbx(u); try { name = decodeURIComponent(new URL(u).pathname.split('/').pop()); } catch (e) { name = u; } } else return toast('That doesn\u2019t look like a link', true);
    if (takes.length >= 10) return toast('Ten is the most it takes', true);
    takes.push({ name: name, get: async () => { const r = await fetch(src); if (!r.ok) throw new Error('couldn\u2019t get ' + name); return new Uint8Array(await r.arrayBuffer()); } }); $('pkLink').value = ''; draw();
  }
  const b64 = (u8) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('couldn\u2019t read a file')); r.readAsDataURL(new Blob([u8])); });
  const say = (m) => { $('pkMsg').textContent = m; };
  // several files, one save (sha null = delete); starts over from the newest copy if something else saved meanwhile
  async function commit(files, message) {
    const g = (p, o) => B().gh('/repos/' + SITE + '/git/' + p, o), post = (p, body) => g(p, { method: 'POST', body: body }), tree = [];
    for (let i = 0; i < files.length; i++) { const f = files[i]; if (f.b64) say('Uploading ' + (i + 1) + ' of ' + files.length + '\u2026'); tree.push({ path: f.path, mode: '100644', type: 'blob', sha: f.b64 ? (await post('blobs', { content: f.b64, encoding: 'base64' })).sha : null }); }
    for (let k = 0; ; k++) {
      const head = (await g('ref/heads/main?x=' + Date.now())).object.sha, base = (await g('commits/' + head)).tree.sha, t = await post('trees', { base_tree: base, tree: tree }), c = await post('commits', { message: message, tree: t.sha, parents: [head] });
      try { await g('refs/heads/main', { method: 'PATCH', body: { sha: c.sha } }); return; } catch (e) { if (k > 3) throw e; await wait(1500); }
    }
  }
  function page(id, d) {
    const t = 'Pick your favorite: ' + d.title, img = d.cover ? URLB + id + '/' + d.cover : 'https://hellotexasrecords.com/htr-logo.png';
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>' + esc(t) + '</title><meta property="og:title" content="' + esc(t) + '"><meta property="og:description" content="' + d.takes.length + ' versions. Listen and tell me which one."><meta property="og:image" content="' + esc(img) + '"><meta property="og:url" content="' + URLB + id + '/"><meta name="twitter:card" content="summary">'
      + '<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;500&display=swap" rel="stylesheet"><link rel="stylesheet" href="/share/player.css"></head><body class="htr-share"><div class="htr-share-header"><a href="https://hellotexasrecords.com/">HELLO TEXAS RECORDS</a></div><div class="htr-share-wrap" id="pick"></div><script>window.PICK=' + JSON.stringify(d).replace(/</g, '\\u003c') + '</' + 'script><script src="/pick/pick.js?v=1"></' + 'script></body></html>\n';
  }
  async function make() {
    if (busy) return; const title = $('pkTitle').value.trim(); if (!title) return toast('Give it a song title', true); if (takes.length < 2) return toast('Add at least two versions', true);
    busy = true; $('pkGo').disabled = true; $('pkOut').innerHTML = '';
    try {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(12))).map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''), raw = [];
      for (let i = 0; i < takes.length; i++) { say('Getting version ' + L[i] + '\u2026'); raw.push({ name: takes[i].name, data: await takes[i].get() }); }
      const mp3 = await window.MS.matched(raw, say), files = [], d = { title: title, artist: $('pkArtist').value.trim(), to: $('pkTo').value.trim(), note: $('pkNote').value.trim(), cover: '', takes: [] };
      for (let i = 0; i < mp3.length; i++) { const n = L[i].toLowerCase() + '.mp3'; d.takes.push(n); files.push({ path: 'pick/' + id + '/' + n, b64: await b64(mp3[i]) }); }
      if (cover) { const im = await createImageBitmap(cover), k = Math.min(im.width, im.height), n = Math.min(900, k), c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, n, n); d.cover = 'cover.jpg'; files.push({ path: 'pick/' + id + '/cover.jpg', b64: c.toDataURL('image/jpeg', 0.86).split(',')[1] }); }
      files.push({ path: 'pick/' + id + '/index.html', b64: B().b64encode(page(id, d)) });
      await commit(files, 'Pick a take');
      log = await readLog(); log.unshift({ id: id, title: title, to: d.to, made: new Date().toISOString(), takes: takes.map((t) => t.name) }); await B().commitFile(LOG, JSON.stringify(log, null, 2) + '\n', 'Pick a take: ' + title); drawLog();
      const u = URLB + id + '/'; let up = false; for (let i = 0; i < 80 && !up; i++) { say('Almost there. Waiting for it to go live (usually 2 to 5 minutes)\u2026'); try { up = (await fetch(u + '?x=' + Date.now(), { cache: 'no-store' })).ok; } catch (e) { } if (!up) await wait(6000); }
      say(''); out(u, up); toast(up ? 'The link is ready' : 'Saved, but the page is slow to go live. Try the link in a few minutes', !up); takes = []; cover = null; $('pkCover').value = ''; draw();
    } catch (e) { say(''); toast('Couldn\u2019t make it: ' + e.message, true); } finally { busy = false; $('pkGo').disabled = false; }
  }
  function out(u, up) { $('pkOut').innerHTML = '<div style="margin-top:14px;padding:14px;border:1px solid var(--ok);border-radius:10px"><b>' + (up ? 'Ready to send' : 'Should be up in a few minutes') + '</b><div style="margin:8px 0;word-break:break-all"><a href="' + u + '" target="_blank" rel="noreferrer">' + u + '</a></div><button class="btn btn-blue" id="pkCopy">Copy the link</button></div>'; $('pkCopy').onclick = () => copy(u); }
  async function copy(u) { try { await navigator.clipboard.writeText(u); toast('Copied. Paste it in a text'); } catch (e) { window.prompt('Copy this link:', u); } }
  async function readLog() { try { return JSON.parse(B().b64decode((await B().gh('/repos/' + B().OWNER + '/' + B().REPO + '/contents/' + LOG + '?x=' + Date.now())).content)); } catch (e) { if (/not found/i.test(e.message)) return []; throw e; } }
  async function loadLog() { try { log = await readLog(); drawLog(); } catch (e) { $('pkLog').textContent = 'Couldn\u2019t load the list: ' + e.message; } }
  function drawLog() {
    $('pkLog').innerHTML = log.length ? log.map((p) => '<div style="padding:12px 0;border-bottom:1px solid var(--line)"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="flex:1;color:var(--cream)">' + esc(p.title) + (p.to ? ' <span style="color:var(--muted);font-weight:400">for ' + esc(p.to) + '</span>' : '') + '</b><button class="btn btn-ghost" style="padding:5px 10px" data-pkcopy="' + URLB + esc(p.id) + '/">Copy link</button><button class="btn btn-ghost" style="padding:5px 10px" data-pkdown="' + esc(p.id) + '">Take it down</button></div>'
      + p.takes.map((n, i) => '<div><b style="color:var(--warn)">' + L[i] + '</b> = ' + esc(n) + '</div>').join('') + '</div>').join('') : 'None yet.';
  }
  async function takeDown(id) {
    const p = log.find((x) => x.id === id); if (!p || busy || !await window.uiConfirm('Take down the link for \u201c' + p.title + '\u201d? It stops working for whoever has it.')) return; busy = true;
    try {
      const l = await B().gh('/repos/' + SITE + '/contents/pick/' + id + '?x=' + Date.now()).catch((e) => { if (/not found/i.test(e.message)) return []; throw e; });
      if (l.length) await commit(l.map((f) => ({ path: f.path })), 'Take down a pick'); log = (await readLog()).filter((x) => x.id !== id); await B().commitFile(LOG, JSON.stringify(log, null, 2) + '\n', 'Pick a take: took one down'); drawLog(); toast('Taken down. It can take a few minutes to disappear');
    } catch (e) { toast('Couldn\u2019t take it down: ' + e.message, true); } finally { busy = false; }
  }
  window.PK = { onShow: build, _page: page };
})();
