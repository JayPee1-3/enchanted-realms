// Map of the Realms: wax seals with notes that unfold, tilt and glow.
// Uses Chrome's HTML-in-Canvas feature when it is there; otherwise the notes sit on top of the map.
// What the map shows comes from _source/map.json (image, visited kingdoms, routes), built into the page.
{
const IW = 1536, IH = 1024;
const data = JSON.parse(document.getElementById('mapdata').textContent || '{}');
const visited = new Set(Array.isArray(data.visited) ? data.visited : []);
const routes = Array.isArray(data.routes) ? data.routes : [];
const PLACES = [
  {id: 'nivareth', name: 'Nivareth', sub: 'The Frostheart Dominion', c: '#7fa9bb', x: 480, y: 190, cap: 'Frostspire',
   desc: 'Snowbound mountains, frozen rivers and icy fortresses.', say: 'The frozen lakes are cracking, the glaciers are shifting and strange lights glow beneath the ice.'},
  {id: 'aetherion', name: 'Aetherion', sub: 'The Crystal Kingdom', c: '#5f97bd', x: 300, y: 300, cap: 'Crystalspire',
   desc: 'Crystal mountains, glowing valleys and great libraries.', say: 'The crystals are losing their light, the magical barriers are weakening, and people are having strange visions.'},
  {id: 'mycoria', name: 'Mycoria', sub: 'The Whispering Mushroom Wilds', c: '#7a8a3b', x: 715, y: 355, cap: 'Mycoria',
   desc: 'Forests of giant mushrooms above and glowing crystal caverns below, all linked by the Great Mycelium.', say: 'The Great Mycelium has begun whispering in the voices of people who died centuries ago.'},
  {id: 'vyrnath', name: 'Vyrnath', sub: 'The Shadowfen Dominion', c: '#6f5a8a', x: 340, y: 515, cap: 'Dreadmoor',
   desc: 'Gothic cities among poisoned wetlands and twisted forests.', say: 'The forests grow more corrupted and the rivers more poisonous every year.'},
  {id: 'glimmerwick', name: 'Glimmerwick', sub: 'The Hidden Fairy Village', c: '#b76aab', x: 665, y: 500, cap: 'Glimmerwick',
   desc: 'A hidden fairy realm where flowers are taller than castles. Outsiders think it is only a fairy tale.', say: 'Glimmerwick folk say the veil is weakening and strange creatures are slipping into the kingdom.'},
  {id: 'drakmorath', name: "Drak'Morath", sub: 'The Dragonspire Realm', c: '#c4512b', x: 1095, y: 160, cap: 'Dragonspire',
   desc: 'Volcanoes, lava rivers and scorched plains, where people live alongside ancient dragon temples and sleeping dragons.', say: 'The volcanoes are unstable, and dragons that slept for centuries are waking.'},
  {id: 'elderglen', name: 'Elderglen', sub: 'The Autumn Vale', c: '#c9922c', x: 1165, y: 315, cap: 'Elderglen',
   desc: 'An eternal autumn of golden forests, rolling hills and druidic sanctuaries.', say: 'The trees are losing their leaves despite the eternal autumn, and the sacred groves have fallen silent.'},
  {id: 'thalassara', name: 'Thalassara', sub: 'The Tidal Spire', c: '#3f8f9a', x: 1135, y: 520, cap: 'Tidal Spire',
   desc: 'Sailors tell of a kingdom entirely beneath the Azure Deep: coral cities, sunken temples and deep trenches.', say: 'Sailors say the southern waters are darkening, the reefs are losing their colour and the currents behave strangely.'},
];
const esc = v => String(v).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
const pinHTML = p => `<button class="mpin" id="pin-${p.id}" type="button" style="--c:${p.c}" aria-label="${esc(p.name)}" aria-expanded="false">${esc(p.name[0])}</button>`;
const noteHTML = p => `<div class="mnote${visited.has(p.id) ? ' inked' : ''}" id="note-${p.id}" style="--c:${p.c}" role="group" aria-label="${esc(p.name)}"><p class="nh">${esc(p.name)}</p><p class="k">${esc(p.sub)}</p><p>${esc(p.desc)}</p><p class="say"><b>What people are saying:</b> ${esc(p.say)}</p><p class="st"><i></i>${visited.has(p.id) ? 'Visited' : 'Not visited yet'}. Capital: ${esc(p.cap)}</p><a href="${p.id}.html">Read the kingdom page</a></div>`;

const wrap = document.getElementById('mapwrap'), cv = document.getElementById('map'), ov = document.getElementById('ov');
const ctx = cv.getContext('2d');
const HIC = typeof ctx.drawElementImage === 'function';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const host = HIC ? cv : ov;
if (HIC) { cv.setAttribute('layoutsubtree', ''); cv.setAttribute('content', 'drawable'); }
host.insertAdjacentHTML('beforeend', PLACES.map(pinHTML).join('') + PLACES.map(noteHTML).join(''));
const pinEl = {}, noteEl = {};
for (const p of PLACES) {
  pinEl[p.id] = document.getElementById('pin-' + p.id);
  noteEl[p.id] = document.getElementById('note-' + p.id);
  if (HIC) { pinEl[p.id].setAttribute('drawable', ''); noteEl[p.id].setAttribute('drawable', ''); }
  noteEl[p.id].inert = true;
}

let active = null, sel = null, shown = null, openT0 = 0, closeTimer = 0, needRetry = false;
const tilt = {x: 0, y: 0, tx: 0, ty: 0};
let cw = 0, ch = 0, mh = 0, dpr = 1, dock = false, sc = 1;

// the map picture (when there is one), plus a faded "pencil" copy for places not yet visited
let img = null, faded = null;
if (typeof data.image === 'string' && /^[\w\-./]+\.(jpg|jpeg|png|webp)$/i.test(data.image)) {
  img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = IW; c.height = IH;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, IW, IH);
    try {
      const d = g.getImageData(0, 0, IW, IH), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        const v = 70 + (0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]) * 0.72;
        a[i] = Math.min(255, v * 1.08); a[i + 1] = Math.min(255, v * 0.98); a[i + 2] = Math.min(255, v * 0.8);
      }
      g.putImageData(d, 0, 0);
    } catch (e) {}
    faded = c; kick();
  };
  img.onerror = () => { img = null; kick(); };
  img.src = data.image;
}

function layout() {
  cw = wrap.clientWidth; sc = cw / IW; mh = cw * IH / IW;
  dock = cw < 640;
  ch = dock ? mh + 330 : mh;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  cv.style.height = ch + 'px';
  if (!HIC) placeOverlay();
  kick();
}
const ro = new ResizeObserver(layout);
ro.observe(wrap);

const NW = () => Math.min(270, cw - 24);
function notePos(p) {
  const el = noteEl[p.id], w = NW(), h = el.offsetHeight || 220;
  const px = p.x * sc, py = p.y * sc;
  if (dock) return {x: (cw - w) / 2, y: mh + 18, w, h, ox: cw / 2, oy: mh + 18};
  let x = px + 30, oxp = x;
  if (x + w > cw - 10) { x = px - 30 - w; oxp = x + w; }
  const y = Math.max(10, Math.min(mh - h - 10, py - 40));
  return {x, y, w, h, ox: oxp, oy: Math.max(y, Math.min(y + h, py))};
}
const rot = p => (PLACES.indexOf(p) % 2 ? 2.5 : -2.5) * Math.PI / 180;

function setShown(id) {
  if (id === shown) return;
  if (shown) { noteEl[shown].inert = true; noteEl[shown].classList.remove('on'); pinEl[shown].setAttribute('aria-expanded', 'false'); }
  shown = id; openT0 = performance.now();
  if (id) { noteEl[id].inert = false; noteEl[id].classList.add('on'); pinEl[id].setAttribute('aria-expanded', 'true'); }
  if (!HIC) placeOverlay();
  kick();
}
const update = () => setShown(sel || active);
const soonClose = () => { clearTimeout(closeTimer); closeTimer = setTimeout(() => { active = null; update(); }, 280); };
for (const p of PLACES) {
  const pe = pinEl[p.id], ne = noteEl[p.id];
  pe.addEventListener('pointerenter', () => { clearTimeout(closeTimer); active = p.id; update(); });
  pe.addEventListener('pointerleave', soonClose);
  pe.addEventListener('focus', () => { active = p.id; update(); });
  pe.addEventListener('blur', soonClose);
  pe.addEventListener('click', e => { e.stopPropagation(); sel = sel === p.id ? null : p.id; active = sel; update(); });
  ne.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  ne.addEventListener('pointerleave', () => { if (!sel) soonClose(); });
  ne.addEventListener('focusin', () => clearTimeout(closeTimer));
}
cv.addEventListener('click', e => { if (e.target === cv) { sel = null; active = null; update(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { sel = null; active = null; update(); } });

function placeOverlay() {
  for (const p of PLACES) { const pe = pinEl[p.id]; pe.style.left = (p.x * sc - 18) + 'px'; pe.style.top = (p.y * sc - 18) + 'px'; }
  if (shown) {
    const p = PLACES.find(q => q.id === shown), ne = noteEl[shown], pos = notePos(p);
    ne.style.width = pos.w + 'px'; ne.style.left = pos.x + 'px'; ne.style.top = pos.y + 'px';
    ne.style.setProperty('--r', (dock ? 0 : rot(p) * 180 / Math.PI) + 'deg');
  }
}

function blob(x, y, r, seed) {
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = i / 64 * Math.PI * 2;
    const rr = r * (1 + 0.09 * Math.sin(5 * a + seed) + 0.05 * Math.sin(11 * a + 2 * seed) + 0.03 * Math.sin(19 * a));
    i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}
function drawEl(el, x, y, w, h) {
  try {
    const m = ctx.drawElementImage(el, x, y, w, h);
    if (m && m.is2D !== undefined) el.style.transform = m.toString();
  } catch (e) { needRetry = true; }
}
const parsePts = v => typeof v === 'string' ? v.split(' ').map(p => p.split(',').map(Number)).filter(p => p.length === 2 && isFinite(p[0]) && isFinite(p[1])) : [];
const okColour = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#3b2412';

// plain parchment until the map picture is added
function parchment() {
  const g = ctx.createRadialGradient(cw * 0.5, mh * 0.45, 0, cw * 0.5, mh * 0.5, cw * 0.7);
  g.addColorStop(0, '#f6ead0'); g.addColorStop(0.6, '#e8d3a6'); g.addColorStop(1, '#c9a86f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, cw, mh);
  // compass rose
  const cx = cw - 70 * Math.max(sc, 0.6), cy = 70 * Math.max(sc, 0.6), r = 44 * Math.max(sc, 0.6);
  ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = 'rgba(90,61,34,.55)'; ctx.fillStyle = 'rgba(90,61,34,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.14, 0); ctx.lineTo(-r * 0.14, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.save(); ctx.fillStyle = 'rgba(90,61,34,.8)'; ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(11, 15 * Math.max(sc, 0.75))}px "Cinzel", serif`; ctx.fillText('N', cx, cy - r - 4);
  ctx.font = `italic ${Math.max(14, 26 * sc)}px "IM Fell English", serif`; ctx.fillStyle = 'rgba(90,61,34,.75)';
  ctx.fillText('The full map is still being inked', cw / 2, mh - Math.max(18, 40 * sc));
  // kingdom names under their seals
  ctx.font = `600 ${Math.max(11, 17 * sc)}px "Cinzel", serif`; ctx.fillStyle = 'rgba(58,34,16,.85)';
  for (const p of PLACES) ctx.fillText(p.name, p.x * sc, p.y * sc + 18 + Math.max(13, 22 * sc));
  ctx.restore();
}

function drawRoute(r) {
  const pts = (Array.isArray(r.pts) ? r.pts : parsePts(r.pts)).map(p => [p[0] * sc, p[1] * sc]);
  if (pts.length < 2 || r.k === 'brush') return;
  const w = Math.max(3, 5.5 * sc), c = okColour(r.c);
  const path = () => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  path(); ctx.strokeStyle = 'rgba(250,240,215,.55)'; ctx.lineWidth = w + 4; ctx.setLineDash(r.k === 'pen' ? [] : [0.1, w * 2.3]); ctx.stroke();
  path(); ctx.strokeStyle = c; ctx.lineWidth = r.k === 'pen' ? w : w * 1.35; ctx.stroke();
  ctx.setLineDash([]);
  if (r.k !== 'pen') for (const P of [pts[0], pts[pts.length - 1]]) {
    ctx.beginPath(); ctx.arc(P[0], P[1], w * 1.9, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(250,240,215,.8)'; ctx.stroke();
  }
  ctx.restore();
}
function drawBrush() {
  // painted-in colour (only when the map picture is there)
  const all = routes.filter(r => r.k === 'brush');
  if (!all.length || !img || !faded) return;
  const layer = document.createElement('canvas'); layer.width = cv.width; layer.height = Math.round(mh * dpr);
  const k = layer.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0);
  k.lineCap = 'round'; k.lineJoin = 'round'; k.shadowColor = '#000'; k.shadowBlur = 10 * dpr;
  for (const r of all) {
    const pts = (Array.isArray(r.pts) ? r.pts : parsePts(r.pts)).map(p => [p[0] * sc, p[1] * sc]);
    if (!pts.length) continue;
    k.lineWidth = (Math.min(200, Math.max(10, +r.w || 70))) * sc;
    k.beginPath(); k.moveTo(pts[0][0], pts[0][1]); for (const P of pts.slice(1)) k.lineTo(P[0], P[1]); k.lineTo(pts[pts.length - 1][0] + 0.1, pts[pts.length - 1][1]); k.stroke();
  }
  k.shadowBlur = 0; k.globalCompositeOperation = 'source-in'; k.drawImage(img, 0, 0, cw, mh);
  ctx.drawImage(layer, 0, 0, cw, mh);
}

function render(now) {
  needRetry = false; now = now || performance.now();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (dock) { ctx.fillStyle = '#efe0bd'; ctx.fillRect(0, mh, cw, ch - mh); }
  if (img && faded) {
    ctx.drawImage(faded, 0, 0, cw, mh);
    PLACES.forEach((p, i) => {
      if (!visited.has(p.id)) return;
      ctx.save(); blob(p.x * sc, p.y * sc, 210 * sc + 30, 1.7 + i); ctx.clip(); ctx.drawImage(img, 0, 0, cw, mh); ctx.restore();
    });
    drawBrush();
  } else parchment();
  for (const r of routes) drawRoute(r);
  // a gold ring around kingdoms the party has visited
  for (const p of PLACES) if (visited.has(p.id)) {
    ctx.save(); ctx.strokeStyle = 'rgba(168,120,44,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x * sc, p.y * sc, 24, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  if (!HIC) { loop(); return; }

  for (const p of PLACES) drawEl(pinEl[p.id], p.x * sc - 18, p.y * sc - 18, 36, 36);
  if (shown) {
    const p = PLACES.find(q => q.id === shown), el = noteEl[shown];
    if (el.style.width !== NW() + 'px') el.style.width = NW() + 'px';
    const pos = notePos(p);
    const q = reduce ? 1 : Math.min(1, (now - openT0) / 320), o = 1 - (1 - q) ** 3;
    tilt.x += (tilt.tx - tilt.x) * 0.15; tilt.y += (tilt.ty - tilt.y) * 0.15;
    const cx = pos.x + pos.w / 2, cy = pos.y + pos.h / 2;
    ctx.save(); ctx.strokeStyle = 'rgba(70,40,15,' + 0.8 * o + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(p.x * sc, p.y * sc); ctx.lineTo(pos.ox, pos.oy); ctx.stroke(); ctx.restore();
    ctx.save();
    ctx.translate(pos.ox, pos.oy); ctx.rotate(dock ? 0 : rot(p) * o); ctx.scale(0.6 + 0.4 * o, 0.25 + 0.75 * o); ctx.translate(-pos.ox, -pos.oy);
    ctx.translate(cx, cy); ctx.transform(1, tilt.y * 0.07, tilt.x * 0.07, 1, 0, 0); ctx.translate(-cx, -cy);
    ctx.globalAlpha = o;
    const flick = reduce ? 1 : 0.85 + 0.15 * Math.sin(now / 260);
    ctx.save(); ctx.shadowColor = 'rgba(255,200,90,' + 0.85 * flick + ')'; ctx.shadowBlur = 30 * dpr; ctx.fillStyle = 'rgba(255,214,120,.9)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(pos.x - 3, pos.y - 3, pos.w + 6, pos.h + 6, 6) : ctx.rect(pos.x - 3, pos.y - 3, pos.w + 6, pos.h + 6); ctx.fill(); ctx.restore();
    drawEl(el, pos.x, pos.y, pos.w, pos.h);
    ctx.restore();
  }
  loop();
}
wrap.addEventListener('pointermove', e => {
  if (!shown) return;
  const r = wrap.getBoundingClientRect(), pos = notePos(PLACES.find(q => q.id === shown));
  tilt.tx = Math.max(-1, Math.min(1, (e.clientX - r.left - (pos.x + pos.w / 2)) / pos.w));
  tilt.ty = Math.max(-1, Math.min(1, (e.clientY - r.top - (pos.y + pos.h / 2)) / pos.h));
  kick();
});
wrap.addEventListener('pointerleave', () => { tilt.tx = 0; tilt.ty = 0; kick(); });

const usePaint = HIC && typeof cv.requestPaint === 'function';
if (usePaint) cv.addEventListener('paint', () => render(performance.now()));
let queued = false;
function loop() {
  if (!(needRetry || (shown && !reduce)) || queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; usePaint ? cv.requestPaint() : render(performance.now()); });
}
function kick() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; usePaint ? cv.requestPaint() : render(performance.now()); }); }
if (document.fonts) document.fonts.ready.then(kick);
}
