import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.esm.js';
import { SCENES, SCENE_CATS, drawScene, renderScene } from './scenes.js';
import { GIPHY_KEY } from './config.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- Content: kept funny and kind ---------- */
const CAPTIONS = [
  'Sausages in the rain. Tradition.', 'Rain can\'t stop the sizzle', 'Running late. As is tradition.',
  'We said 9. It\'s 9:47.', 'Five minutes away (not in the car yet)', 'Are we there yet?',
  'Let\'s go for a walk!', 'Just a quick walk (two hours later)', 'Beach day = best day', 'Sun\'s out, thongs out',
  'Another day in paradise', 'Forgot the sunscreen. Again.', 'Sand in everything. Worth it.',
  'Gone bush. Back whenever.', 'Wheels up, worries down', 'Who packed the snacks? Legend.',
  'Absolute legend behaviour', 'Certified good egg', 'You make my day', 'Best. Day. Ever.', 'Sending a big hug',
];
const WORD_STICKERS = [
  { text: 'LEGEND', color: '#FFC93C' }, { text: "You've got this!", color: '#2EC4A6' },
  { text: 'Beach o\'clock', color: '#7FD6FF' }, { text: 'Running late!', color: '#FF7A5C' },
  { text: 'Snag time', color: '#FFC93C' }, { text: "Let's go for a walk", color: '#2EC4A6' },
  { text: 'Road trip!', color: '#A592FF' }, { text: 'Big hugs', color: '#FF8FB1' },
  { text: 'So proud of you', color: '#FF8FB1' }, { text: 'Love ya', color: '#A592FF' },
];
const STICKERS = {
  Beach: ['🏖️', '🌊', '🏄', '☀️', '🩴', '🐚', '🦀', '🕶️', '🍦', '🐬', '⛱️', '🧴', '🐠', '🩳', '👙', '🌴'],
  Bush: ['🦘', '🐨', '🌳', '🏕️', '🔥', '🥾', '🦜', '🦎', '🌿', '🪵', '🐍', '🕷️', '🦉', '🌙', '⭐', '🪃'],
  Trips: ['✈️', '🚗', '🧳', '🗺️', '⛽', '🚙', '🚐', '🎒', '📸', '🛫', '🧭', '🚦', '🛣️', '🎧', '🥤', '💤'],
  Family: ['🌭', '☔', '⏰', '🏃', '🚶', '🐕', '🥪', '☕', '🧢', '💨', '🌧️', '👟', '🍉', '🧺', '🫶', '❤️'],
  Happy: ['😂', '🤣', '😄', '😎', '🥳', '🤩', '😇', '🙃', '😜', '🤪', '🥹', '😍', '🤗', '😴', '👏', '🙌'],
  Party: ['🎉', '🎊', '🎈', '🎂', '🎁', '🏆', '🥇', '✨', '💥', '💯', '👑', '🎵', '👍', '💪', '💛', '🌈'],
};
const FONTS = {
  Bold: '900 100px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  Meme: '700 100px Impact, "Arial Narrow Bold", "Roboto Condensed", sans-serif-condensed, sans-serif',
  Round: '700 100px "Arial Rounded MT Bold", ui-rounded, "Varela Round", system-ui, sans-serif',
  Handwritten: '700 100px "Marker Felt", "Chalkboard SE", "Comic Sans MS", casual, cursive',
  Fancy: 'italic 700 100px Georgia, "Times New Roman", serif',
};
const STYLES = ['Outline', 'Plain', 'Label'];
const COLORS = ['#FFFFFF', '#1B1626', '#FFC93C', '#FF7A5C', '#FF8FB1', '#A592FF', '#7FD6FF', '#2EC4A6'];
const ANIMS = ['None', 'Bounce', 'Wiggle', 'Pulse', 'Spin', 'Float'];
const ASPECTS = { Original: null, Square: 1, Tall: 4 / 5, Story: 9 / 16, Wide: 16 / 9 };
const EFFECTS = ['None', 'Confetti', 'Hearts', 'Sparkles', 'Bubbles', 'Rain', 'Sunbeams'];
const MOTIONS = ['None', 'Slow zoom', 'Sway', 'Bounce', 'Shake'];
const TAU = Math.PI * 2;
const SIZES = { Small: 320, Medium: 480, Large: 640 };
const MAX_VIDEO = 6; // seconds
const PREVIEW_LONG = 720;

/* ---------- State ---------- */
const state = {
  media: null,          // {type:'photos', frames:[canvas], frameDur} | {type:'video', el, start, end, w, h}
  aspect: 'Original', zoom: 1, panX: 0, panY: 0, effect: 'None', motion: 'None',
  layers: [], selected: null, nextId: 1,
  size: 'Medium', exporting: false, recording: false,
  t0: performance.now(), result: null,
};
const stage = $('stage');
const sctx = stage.getContext('2d');

/* ---------- Helpers ---------- */
let toastTimer;
function toast(msg, ms = 3200) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function chips(container, options, isOn, onPick, render) {
  container.textContent = '';
  for (const opt of options) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.value = opt;
    if (render) render(b, opt); else b.textContent = opt;
    b.setAttribute('aria-pressed', String(isOn(opt)));
    b.addEventListener('click', () => { onPick(opt); refreshChips(container, isOn); });
    container.appendChild(b);
  }
}
function refreshChips(container, isOn) {
  for (const b of container.children) b.setAttribute('aria-pressed', String(isOn(b.dataset.value)));
}
const selectedLayer = () => state.layers.find((l) => l.id === state.selected) || null;

function mediaSize() {
  const m = state.media;
  if (!m) return { w: 1, h: 1 };
  if (m.type === 'video') return { w: m.w, h: m.h };
  return { w: m.frames[0].width, h: m.frames[0].height };
}
function currentRatio() {
  const fixed = ASPECTS[state.aspect];
  if (fixed) return fixed;
  const { w, h } = mediaSize();
  return clamp(w / h, 0.5, 2);
}
function dimsFor(longSide) {
  const r = currentRatio();
  let w = r >= 1 ? longSide : longSide * r;
  let h = r >= 1 ? longSide / r : longSide;
  return { w: Math.max(2, Math.round(w / 2) * 2), h: Math.max(2, Math.round(h / 2) * 2) };
}
function duration() {
  const m = state.media;
  if (!m) return 2;
  if (m.type === 'video') return Math.max(0.3, m.end - m.start);
  return m.frames.length > 1 ? m.frames.length * m.frameDur : 2;
}
function resizeStage() {
  const { w, h } = dimsFor(PREVIEW_LONG);
  if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
}

/* ---------- Drawing ---------- */
// Position within a repeating cycle of roughly `period` seconds that always fits the GIF a whole number of times.
function loopPhase(t, period) {
  const dur = duration();
  const p = (t / dur) * Math.max(1, Math.round(dur / period));
  return p - Math.floor(p);
}
function seeded(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function motionState(t) {
  const p = loopPhase(t, 2.4), s = Math.sin(TAU * p);
  switch (state.motion) {
    case 'Slow zoom': return { s: 1 + 0.07 * (1 - Math.cos(TAU * p)) };
    case 'Sway': return { s: 1.1, rot: 0.035 * s };
    case 'Bounce': return { s: 1.08, dy: 0.03 - Math.abs(Math.sin(TAU * p)) * 0.06 };
    case 'Shake': return { s: 1.06, dx: Math.sin(TAU * p * 6) * 0.012, dy: Math.cos(TAU * p * 5) * 0.008 };
    default: return null;
  }
}
function drawMedia(ctx, W, H, t) {
  const m = state.media;
  ctx.fillStyle = '#1B1626'; ctx.fillRect(0, 0, W, H);
  if (!m) return;
  let src, mw, mh;
  if (m.type === 'video') { src = m.el; mw = m.w; mh = m.h; }
  else {
    const i = m.frames.length > 1 ? Math.min(m.frames.length - 1, Math.floor(t / m.frameDur + 1e-6)) : 0;
    src = m.frames[i]; mw = src.width; mh = src.height;
    if (src.scene) renderScene(src.scene, src, loopPhase(t, 2));
  }
  const s = Math.max(W / mw, H / mh) * state.zoom;
  const dw = mw * s, dh = mh * s;
  const x = (W - dw) / 2 + state.panX * (dw - W) / 2;
  const y = (H - dh) / 2 + state.panY * (dh - H) / 2;
  const mo = motionState(t);
  ctx.save();
  if (mo) {
    ctx.translate(W / 2 + (mo.dx || 0) * W, H / 2 + (mo.dy || 0) * H);
    ctx.rotate(mo.rot || 0); ctx.scale(mo.s, mo.s); ctx.translate(-W / 2, -H / 2);
  }
  try { ctx.drawImage(src, x, y, dw, dh); } catch { /* video not ready yet */ }
  ctx.restore();
}
const CONFETTI = ['#FF7A5C', '#FFC93C', '#2EC4A6', '#7FD6FF', '#A592FF', '#FF8FB1'];
function drawEffect(ctx, W, H, t) {
  const fx = state.effect;
  if (fx === 'None') return;
  const p = loopPhase(t, 2.6), r = seeded(42);
  ctx.save();
  if (fx === 'Sunbeams') {
    ctx.translate(W * 0.86, H * 0.1); ctx.rotate((p * TAU) / 10);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 1.2);
    g.addColorStop(0, 'rgba(255,236,150,.6)'); g.addColorStop(1, 'rgba(255,236,150,0)');
    ctx.fillStyle = g;
    for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-W * 0.14, W * 1.3); ctx.lineTo(W * 0.14, W * 1.3); ctx.fill(); }
    ctx.restore(); return;
  }
  const n = { Confetti: 42, Hearts: 14, Sparkles: 18, Bubbles: 16, Rain: 70 }[fx];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const x0 = r(), y0 = r(), k = 1 + Math.floor(r() * 2), ph = r() * TAU, sz = r();
    const fall = ((y0 + p * k) % 1) * 1.2 - 0.1;
    const sway = Math.sin(TAU * p * 2 + ph);
    if (fx === 'Confetti') {
      ctx.save(); ctx.translate((x0 + 0.03 * sway) * W, fall * H); ctx.rotate(TAU * p * k * 2 + ph);
      ctx.fillStyle = CONFETTI[i % CONFETTI.length]; const w = W * (0.018 + 0.012 * sz); ctx.fillRect(-w / 2, -w / 4, w, w / 2); ctx.restore();
    } else if (fx === 'Hearts') {
      ctx.globalAlpha = Math.min(1, fall * 4 + 0.4);
      ctx.font = `${W * (0.05 + 0.05 * sz)}px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillText(i % 3 ? '❤️' : '💛', (x0 + 0.03 * sway) * W, (1 - fall) * H);
    } else if (fx === 'Sparkles') {
      const tw = Math.max(0, Math.sin(TAU * p * k + ph)); if (tw < 0.05) continue;
      ctx.font = `${W * (0.04 + 0.06 * sz) * tw}px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillText('✨', x0 * W, y0 * H);
    } else if (fx === 'Bubbles') {
      const rad = W * (0.015 + 0.03 * sz); const bx = (x0 + 0.025 * sway) * W, by = (1 - fall) * H;
      ctx.lineWidth = Math.max(1.5, W * 0.004); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.arc(bx, by, rad, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(bx - rad * 0.35, by - rad * 0.35, rad * 0.18, 0, TAU); ctx.fill();
    } else {
      const ry = ((y0 + p * k * 2) % 1) * 1.2 - 0.1;
      ctx.strokeStyle = 'rgba(225,240,255,.75)'; ctx.lineWidth = Math.max(1.5, W * 0.004); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0 * W, ry * H); ctx.lineTo(x0 * W - W * 0.012, ry * H + W * 0.045); ctx.stroke();
    }
  }
  ctx.restore();
}

function setFont(ctx, L, px) {
  if (L.kind === 'sticker') ctx.font = `${px}px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
  else ctx.font = FONTS[L.font].replace('100px', `${px}px`);
}
function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = line + ' ' + words[i];
      if (ctx.measureText(test).width <= maxW) line = test; else { out.push(line); line = words[i]; }
    }
    out.push(line);
  }
  return out;
}
function layout(ctx, L, W) {
  const px = Math.max(4, L.size * W);
  setFont(ctx, L, px);
  if (L.kind === 'sticker') return { px, w: px * 1.2, h: px * 1.2, lines: [L.text], lh: px };
  const pad = L.style === 'Label' ? px * 0.35 : px * 0.12;
  const lines = wrapLines(ctx, L.text || ' ', W * 0.92 - pad * 2);
  const lh = px * 1.15;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width), px * 0.5) + pad * 2;
  return { px, w, h: lines.length * lh + pad * 2, lines, lh, pad };
}
function animState(L, t, dur, W) {
  const f = L.size * W;
  const cyc = Math.max(1, Math.round(dur / 0.9));
  const p = (t / dur) * cyc;
  const s = Math.sin(p * 2 * Math.PI);
  switch (L.anim) {
    case 'Bounce': return { dy: -Math.abs(Math.sin(p * Math.PI)) * f * 0.5 };
    case 'Wiggle': return { rot: s * 0.22 };
    case 'Pulse': return { scale: 1 + 0.15 * s };
    case 'Spin': return { rot: (t / dur) * 2 * Math.PI * Math.max(1, Math.round(dur / 2)) };
    case 'Float': {
      const q = (t / dur) * Math.max(1, Math.round(dur / 1.8)) * 2 * Math.PI;
      return { dy: Math.sin(q) * f * 0.2, rot: Math.cos(q) * 0.06 };
    }
    default: return {};
  }
}
function drawLayer(ctx, L, W, H, t, dur, showSelection) {
  const lay = layout(ctx, L, W);
  const a = animState(L, t, dur, W);
  ctx.save();
  ctx.translate(L.x * W + (a.dx || 0), L.y * H + (a.dy || 0));
  ctx.rotate(L.rot + (a.rot || 0));
  if (a.scale) ctx.scale(a.scale, a.scale);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (L.kind === 'sticker') {
    ctx.fillStyle = '#000';
    ctx.fillText(L.text, 0, lay.px * 0.06);
  } else {
    const dark = L.color === '#1B1626';
    if (L.style === 'Label') {
      ctx.fillStyle = L.color;
      const r = Math.min(lay.h / 2, lay.px * 0.6);
      ctx.beginPath(); ctx.roundRect(-lay.w / 2, -lay.h / 2, lay.w, lay.h, r); ctx.fill();
    }
    const y0 = -((lay.lines.length - 1) * lay.lh) / 2;
    lay.lines.forEach((line, i) => {
      const y = y0 + i * lay.lh;
      if (L.style === 'Outline') {
        ctx.lineJoin = 'round'; ctx.lineWidth = lay.px * 0.16;
        ctx.strokeStyle = dark ? '#FFFFFF' : '#1B1626';
        ctx.strokeText(line, 0, y);
        ctx.fillStyle = L.color;
      } else if (L.style === 'Label') {
        ctx.fillStyle = dark ? '#FFFFFF' : '#1B1626';
      } else {
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = lay.px * 0.12; ctx.shadowOffsetY = lay.px * 0.04;
        ctx.fillStyle = L.color;
      }
      ctx.fillText(line, 0, y);
    });
  }
  ctx.restore();
  if (showSelection) {
    ctx.save();
    ctx.translate(L.x * W, L.y * H); ctx.rotate(L.rot);
    ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF';
    ctx.strokeRect(-lay.w / 2 - 6, -lay.h / 2 - 6, lay.w + 12, lay.h + 12);
    ctx.lineDashOffset = 9; ctx.strokeStyle = '#6A4BE8';
    ctx.strokeRect(-lay.w / 2 - 6, -lay.h / 2 - 6, lay.w + 12, lay.h + 12);
    ctx.restore();
  }
}
function render(ctx, W, H, t, forOutput) {
  drawMedia(ctx, W, H, t);
  drawEffect(ctx, W, H, t);
  const dur = duration();
  for (const L of state.layers) drawLayer(ctx, L, W, H, t, dur, !forOutput && L.id === state.selected);
}

/* ---------- Preview loop ---------- */
function previewTime() {
  const m = state.media, dur = duration();
  if (m && m.type === 'video') return clamp(m.el.currentTime - m.start, 0, dur);
  return ((performance.now() - state.t0) / 1000) % dur;
}
function tick() {
  requestAnimationFrame(tick);
  if (!state.media || state.exporting) return;
  const m = state.media;
  if (m.type === 'video') {
    const v = m.el;
    if (v.currentTime >= m.end - 0.03 || v.currentTime < m.start - 0.15 || v.ended) v.currentTime = m.start;
    if (v.paused && !document.hidden) v.play().catch(() => {});
  }
  render(sctx, stage.width, stage.height, previewTime(), state.recording);
}

/* ---------- Loading media ---------- */
async function photoToCanvas(file) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    src = await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img); img.onerror = () => rej(new Error('bad image'));
      img.src = URL.createObjectURL(file);
    });
  }
  const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
  const k = Math.min(1, 1600 / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  if (src.close) src.close();
  return c;
}
function loadVideo(file) {
  return new Promise((res, rej) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    const fail = setTimeout(() => rej(new Error('timeout')), 20000);
    v.onloadeddata = () => { clearTimeout(fail); res(v); };
    v.onerror = () => { clearTimeout(fail); rej(new Error('bad video')); };
    v.src = URL.createObjectURL(file);
    v.load();
  });
}
function releaseMedia() {
  const m = state.media;
  if (m && m.type === 'video') { m.el.pause(); URL.revokeObjectURL(m.el.src); m.el.removeAttribute('src'); m.el.load(); }
}
async function handleFiles(files) {
  const list = [...files];
  if (!list.length) return;
  const appending = state.appendMode && state.media && state.media.type === 'photos';
  state.appendMode = false;
  if (appending) {
    const m = state.media;
    const photos = list.filter((f) => f.type.startsWith('image/') || !f.type).slice(0, 12 - m.frames.length);
    if (!photos.length) { toast('Only photos can be added here.'); return; }
    try { for (const p of photos) m.frames.push(await photoToCanvas(p)); }
    catch { toast('Sorry, I couldn\'t open one of those photos.'); }
    state.t0 = performance.now(); syncTrimUI();
    return;
  }
  const video = list.find((f) => f.type.startsWith('video/'));
  try {
    if (video) {
      const el = await loadVideo(video);
      let d = el.duration;
      if (!isFinite(d) || d <= 0) d = MAX_VIDEO;
      releaseMedia();
      state.media = { type: 'video', el, w: el.videoWidth, h: el.videoHeight, total: d, start: 0, end: Math.min(d, state.wholeClip ? MAX_VIDEO : 3) };
      state.wholeClip = false;
      if (list.length > 1) toast('I used the video. Photos and videos can\'t be mixed just yet.');
    } else {
      const photos = list.filter((f) => f.type.startsWith('image/') || !f.type).slice(0, 12);
      if (!photos.length) throw new Error('none');
      const frames = [];
      for (const p of photos) frames.push(await photoToCanvas(p));
      releaseMedia();
      state.media = { type: 'photos', frames, frameDur: 0.6 };
      if (list.length > 12) toast('I used the first 12 photos.');
    }
  } catch {
    toast('Sorry, I couldn\'t open that one. Try a different photo or video.');
    return;
  }
  openEditor();
}
const picked = []; // chosen pictures in order: {key, kind:'scene'|'web', scene?, src?}
function webToCanvas(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        x.getImageData(0, 0, 1, 1); // throws if the site doesn't allow its picture to be reused
        res(c);
      } catch (e) { rej(e); }
    };
    img.onerror = () => rej(new Error('load failed'));
    img.src = src;
  });
}
async function usePicked() {
  if (!picked.length) return;
  const btn = $('useScenes');
  btn.disabled = true; btn.textContent = 'Getting your pictures…';
  const frames = []; let missed = 0;
  for (const it of picked) {
    try { frames.push(it.kind === 'scene' ? Object.assign(drawScene(it.scene, 720), { scene: it.scene }) : await webToCanvas(it.src)); }
    catch { missed++; }
  }
  btn.disabled = false;
  if (!frames.length) { toast('Those pictures wouldn\'t load. Check your internet, or try different ones.'); syncPickBar(); return; }
  if (missed) toast(missed === 1 ? 'One picture wouldn\'t load, so I left it out.' : `${missed} pictures wouldn't load, so I left them out.`);
  releaseMedia();
  state.media = { type: 'photos', frames, frameDur: 0.8 };
  openEditor();
}
function goHome() {
  releaseMedia(); state.media = null; state.layers = []; state.selected = null;
  $('editor').hidden = true; $('home').hidden = false; syncPickBar(); window.scrollTo(0, 0);
}
function syncPickBar() {
  $('pickBar').hidden = !picked.length || $('home').hidden;
  $('useScenes').textContent = picked.length === 1 ? 'Use this picture' : `Use these ${picked.length} pictures`;
  for (const b of document.querySelectorAll('.scene')) {
    const i = picked.findIndex((p) => p.key === b.dataset.key);
    b.setAttribute('aria-pressed', String(i >= 0));
    const badge = b.querySelector('.badge'); if (badge) badge.textContent = i >= 0 ? String(i + 1) : '';
  }
}
function togglePick(item) {
  const i = picked.findIndex((p) => p.key === item.key);
  if (i >= 0) picked.splice(i, 1);
  else if (picked.length >= 12) { toast('Twelve pictures is the most one GIF can hold.'); return; }
  else picked.push(item);
  syncPickBar();
}
function pictureTile(item, picture, name, credit) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'scene'; b.dataset.key = item.key;
  const badge = document.createElement('span'); badge.className = 'badge';
  const label = document.createElement('span'); label.className = 'label'; label.textContent = name;
  if (credit) { const c = document.createElement('small'); c.textContent = credit; label.appendChild(c); }
  b.append(picture, badge, label);
  b.onclick = () => togglePick(item);
  return b;
}
function fillScenes(cat) {
  const grid = $('sceneGrid'); grid.textContent = '';
  for (const sc of SCENES) {
    if (cat !== 'All' && sc.cat !== cat) continue;
    const thumb = drawScene(sc, 240); thumb.setAttribute('aria-hidden', 'true');
    grid.appendChild(pictureTile({ key: 'scene:' + sc.id, kind: 'scene', scene: sc }, thumb, sc.name));
  }
  syncPickBar();
}

/* ---------- Real photos from the web ---------- */
const WEB_THEMES = {
  "Let's go for a walk": 'family walking path', 'Beach day': 'australia beach sunny', "Surf's up": 'surfing wave',
  'Beach sunset': 'beach sunset', 'Fish and chips': 'fish and chips', 'Gum trees': 'eucalyptus forest australia',
  'Koalas': 'koala', 'Kangaroos': 'kangaroo', 'Campfire': 'campfire night', 'Bush walk': 'bushwalking track australia',
  'Wheels up': 'aeroplane wing window clouds', 'Airport': 'airport terminal', 'Road trip': 'outback road australia',
  'Caravan': 'caravan camping', 'Sausage sizzle': 'sausages barbecue', 'Rainy day': 'rain umbrella',
  'Running late': 'alarm clock', 'Sunny day': 'blue sky sunshine',
};
const strip = (html) => { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').trim(); };
const short = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
async function searchOpenverse(q) {
  const r = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=20`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('openverse ' + r.status);
  const j = await r.json();
  return (j.results || []).filter((x) => x.thumbnail).map((x) => ({
    key: 'web:ov:' + x.id, kind: 'web', src: x.thumbnail, title: x.title || 'Photo',
    credit: [x.creator, x.license ? 'CC ' + String(x.license).toUpperCase() : ''].filter(Boolean).join(' · '),
  }));
}
async function searchCommons(q) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20' +
    `&gsrsearch=${encodeURIComponent('filetype:bitmap ' + q)}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatafilter=Artist|LicenseShortName`;
  const r = await fetch(u);
  if (!r.ok) throw new Error('commons ' + r.status);
  const j = await r.json();
  return Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index).map((p) => {
    const ii = (p.imageinfo || [])[0] || {}; const md = ii.extmetadata || {};
    if (!ii.thumburl || !/jpeg|png|webp/.test(ii.mime || '')) return null;
    return {
      key: 'web:wc:' + p.pageid, kind: 'web', src: ii.thumburl,
      title: String(p.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
      credit: [strip(md.Artist && md.Artist.value), md.LicenseShortName && md.LicenseShortName.value].filter(Boolean).join(' · '),
    };
  }).filter(Boolean);
}
let searchRun = 0;
async function webSearch(q) {
  q = q.trim(); if (!q) return;
  const run = ++searchRun, grid = $('webGrid'), status = $('webStatus');
  grid.textContent = ''; status.textContent = 'Looking for photos…';
  let items = [];
  for (const provider of [searchOpenverse, searchCommons]) {
    try { items = await provider(q); if (items.length) break; } catch { /* try the next source */ }
  }
  if (run !== searchRun) return;
  if (!items.length) {
    status.textContent = navigator.onLine === false ? 'You look to be offline. Real photos need the internet.' : 'No photos found for that. Try different words.';
    return;
  }
  status.textContent = items.length === 1 ? 'One photo found. Tap it if you like it.' : `${items.length} photos. Tap the ones you like.`;
  for (const it of items) {
    const img = new Image();
    img.crossOrigin = 'anonymous'; img.loading = 'lazy'; img.alt = it.title; img.src = it.src;
    const tile = pictureTile(it, img, short(it.title, 40), short(it.credit, 48));
    img.onerror = () => tile.remove();
    grid.appendChild(tile);
  }
  syncPickBar();
}
function setMode(mode) {
  for (const [id, name] of [['modeCartoon', 'cartoon'], ['modeReal', 'real'], ['modeTrend', 'trend']]) $(id).setAttribute('aria-pressed', String(mode === name));
  $('cartoonPane').hidden = mode !== 'cartoon'; $('realPane').hidden = mode !== 'real'; $('trendPane').hidden = mode !== 'trend';
  if (mode === 'real' && !$('webGrid').children.length && !$('webStatus').textContent) pickTheme("Let's go for a walk");
  if (mode === 'trend' && !$('trendGrid').children.length && !$('trendStatus').textContent) trendSearch('');
}

/* ---------- Trending GIFs (GIPHY) ---------- */
let trendRun = 0;
async function trendSearch(q) {
  q = q.trim();
  const run = ++trendRun, grid = $('trendGrid'), status = $('trendStatus');
  grid.textContent = ''; status.textContent = q ? 'Looking for GIFs…' : 'Finding what\'s trending…';
  let data = [];
  try {
    const base = 'https://api.giphy.com/v1/gifs/';
    const r = await fetch((q ? `${base}search?q=${encodeURIComponent(q)}&` : `${base}trending?`) + `api_key=${encodeURIComponent(GIPHY_KEY)}&limit=24&rating=g`);
    if (r.status === 429) { if (run === trendRun) status.textContent = 'Trending has had a busy hour. Try again a bit later.'; return; }
    if (!r.ok) throw new Error('giphy ' + r.status);
    data = (await r.json()).data || [];
  } catch {
    if (run === trendRun) status.textContent = navigator.onLine === false ? 'You look to be offline. Trending needs the internet.' : 'Couldn\'t reach the GIF library just now. Try again shortly.';
    return;
  }
  if (run !== trendRun) return;
  const items = data.map((g) => {
    const im = g.images || {};
    const mp4 = (im.original && im.original.mp4) || (im.fixed_height && im.fixed_height.mp4) || (im.original_mp4 && im.original_mp4.mp4);
    const still = (im.fixed_width && (im.fixed_width.webp || im.fixed_width.url)) || (im.preview_gif && im.preview_gif.url);
    return mp4 && still ? { mp4, still, title: (g.title || 'GIF').replace(/\s*GIF( by .*)?$/i, '') || 'GIF' } : null;
  }).filter(Boolean);
  if (!items.length) { status.textContent = 'No GIFs found for that. Try different words.'; return; }
  status.textContent = q ? `${items.length} GIFs. Tap one to make it yours.` : 'Trending right now. Tap one to make it yours.';
  for (const it of items) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'scene trend';
    const img = new Image(); img.loading = 'lazy'; img.alt = it.title; img.src = it.still;
    const label = document.createElement('span'); label.className = 'label'; label.textContent = short(it.title, 40);
    b.append(img, label);
    b.onclick = () => openTrending(it, b);
    grid.appendChild(b);
  }
}
async function openTrending(it, tile) {
  if (state.loadingTrend) return;
  state.loadingTrend = true; tile.classList.add('busy'); toast('Getting that one ready…', 8000);
  try {
    const r = await fetch(it.mp4);
    if (!r.ok) throw new Error('fetch ' + r.status);
    const blob = await r.blob();
    state.wholeClip = true; state.appendMode = false;
    await handleFiles([new File([blob], 'trending.mp4', { type: blob.type || 'video/mp4' })]);
    $('toast').hidden = true;
  } catch { toast('That one wouldn\'t open. Try another.'); }
  state.loadingTrend = false; tile.classList.remove('busy');
}
let webTheme = '';
function pickTheme(name) {
  webTheme = name; refreshChips($('webThemes'), (o) => o === webTheme);
  $('webQ').value = ''; webSearch(WEB_THEMES[name]);
}
function buildStrip() {
  const m = state.media, strip = $('strip'); strip.textContent = '';
  m.frames.forEach((f, i) => {
    const cell = document.createElement('div'); cell.className = 'cell';
    const t = document.createElement('canvas'); t.width = t.height = 120;
    const k = Math.max(120 / f.width, 120 / f.height);
    t.getContext('2d').drawImage(f, (120 - f.width * k) / 2, (120 - f.height * k) / 2, f.width * k, f.height * k);
    cell.appendChild(t);
    if (m.frames.length > 1) {
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', `Remove picture ${i + 1}`);
      x.onclick = () => { m.frames.splice(i, 1); state.t0 = performance.now(); resizeStage(); syncTrimUI(); };
      cell.appendChild(x);
    }
    strip.appendChild(cell);
  });
  if (m.frames.length < 12) {
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'cell add'; add.textContent = '+ My photos';
    add.onclick = () => { state.appendMode = true; $('file').click(); };
    strip.appendChild(add);
  }
}
function openEditor() {
  Object.assign(state, { aspect: 'Original', zoom: 1, panX: 0, panY: 0, effect: 'None', motion: 'None', layers: [], selected: null, t0: performance.now() });
  refreshChips($('fxChips'), (o) => o === state.effect); refreshChips($('motionChips'), (o) => o === state.motion);
  $('home').hidden = true; $('editor').hidden = false; $('pickBar').hidden = true;
  resizeStage(); syncTrimUI(); syncLayerUI(); showTab('trim');
  refreshChips($('aspectChips'), (o) => o === state.aspect);
  $('zoom').value = 1;
  window.scrollTo(0, 0);
}

/* ---------- Trim UI ---------- */
function syncTrimUI() {
  const m = state.media;
  $('videoTrim').hidden = m.type !== 'video';
  $('photoTrim').hidden = m.type !== 'photos';
  if (m.type === 'video') {
    for (const id of ['trimStart', 'trimEnd']) $(id).max = m.total.toFixed(1);
    $('trimStart').value = m.start; $('trimEnd').value = m.end;
    updateTrimLabels();
  } else {
    $('frameDur').value = m.frameDur; $('durOut').textContent = m.frameDur.toFixed(1) + 's';
    $('durField').hidden = m.frames.length < 2; buildStrip();
  }
}
function updateTrimLabels() {
  const m = state.media;
  $('startOut').textContent = m.start.toFixed(1) + 's';
  $('endOut').textContent = m.end.toFixed(1) + 's';
  $('lenNote').textContent = `Your GIF will be ${(m.end - m.start).toFixed(1)} seconds long (up to ${MAX_VIDEO}).`;
}
function onTrim(which) {
  const m = state.media;
  let s = parseFloat($('trimStart').value), e = parseFloat($('trimEnd').value);
  if (which === 'start') {
    s = clamp(s, 0, m.total - 0.5);
    if (e < s + 0.5) e = Math.min(m.total, s + 0.5);
    if (e > s + MAX_VIDEO) e = s + MAX_VIDEO;
  } else {
    e = clamp(e, 0.5, m.total);
    if (s > e - 0.5) s = Math.max(0, e - 0.5);
    if (s < e - MAX_VIDEO) s = e - MAX_VIDEO;
  }
  m.start = s; m.end = e;
  $('trimStart').value = s; $('trimEnd').value = e;
  m.el.currentTime = which === 'start' ? s : Math.max(s, e - 0.6);
  updateTrimLabels();
}

/* ---------- Layers ---------- */
function addLayer(props) {
  const n = state.layers.length;
  const L = Object.assign({
    id: state.nextId++, kind: 'text', text: '', x: 0.5, y: 0.5, size: 0.1, rot: 0,
    anim: 'None', font: 'Bold', style: 'Outline', color: '#FFFFFF',
  }, props);
  if (props.y === undefined) {
    L.y = L.kind === 'text' ? [0.84, 0.16, 0.5][n % 3] : 0.3 + ((n * 37) % 40) / 100;
    if (L.kind === 'sticker') L.x = 0.25 + ((n * 53) % 50) / 100;
  }
  state.layers.push(L); state.selected = L.id; syncLayerUI();
  return L;
}
function syncLayerUI() {
  const L = selectedLayer();
  $('layerCard').hidden = !L;
  if (!L) return;
  $('layerTitle').textContent = L.kind === 'text' ? 'Text' : 'Sticker ' + L.text;
  $('textOnly').hidden = L.kind !== 'text';
  if (document.activeElement !== $('layerText')) $('layerText').value = L.text;
  $('layerSize').value = Math.round(L.size * 100);
  let deg = Math.round((L.rot * 180) / Math.PI); deg = ((deg + 180) % 360 + 360) % 360 - 180;
  $('layerRot').value = deg;
  refreshChips($('fontChips'), (o) => o === L.font);
  refreshChips($('styleChips'), (o) => o === L.style);
  refreshChips($('colorChips'), (o) => o === L.color);
  refreshChips($('animChips'), (o) => o === L.anim);
}
function withLayer(fn) { const L = selectedLayer(); if (L) fn(L); }

/* ---------- Touch: drag, pinch, rotate ---------- */
const pointers = new Map();
let gesture = null;
function canvasPoint(e) {
  const r = stage.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * stage.width, y: ((e.clientY - r.top) / r.height) * stage.height };
}
function hitTest(p) {
  for (let i = state.layers.length - 1; i >= 0; i--) {
    const L = state.layers[i];
    const lay = layout(sctx, L, stage.width);
    const dx = p.x - L.x * stage.width, dy = p.y - L.y * stage.height;
    const c = Math.cos(-L.rot), s = Math.sin(-L.rot);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    const pad = 14;
    if (Math.abs(lx) <= Math.max(lay.w / 2, 30) + pad && Math.abs(ly) <= Math.max(lay.h / 2, 30) + pad) return L;
  }
  return null;
}
function startPinch() {
  const [a, b] = [...pointers.values()];
  const L = selectedLayer();
  gesture = {
    mode: 'pinch', dist: Math.hypot(b.x - a.x, b.y - a.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x),
    L, size: L ? L.size : 0, rot: L ? L.rot : 0, zoom: state.zoom,
  };
}
stage.addEventListener('pointerdown', (e) => {
  if (state.exporting || state.recording) return;
  stage.setPointerCapture(e.pointerId);
  const p = canvasPoint(e); pointers.set(e.pointerId, p);
  if (pointers.size === 2) { startPinch(); return; }
  const L = hitTest(p);
  if (L) {
    if (state.selected !== L.id) { state.selected = L.id; syncLayerUI(); }
    gesture = { mode: 'layer', L, p, x: L.x, y: L.y };
  } else {
    if (state.selected) { state.selected = null; syncLayerUI(); }
    gesture = { mode: 'bg', p, panX: state.panX, panY: state.panY };
  }
});
stage.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId) || !gesture) return;
  const p = canvasPoint(e); pointers.set(e.pointerId, p);
  const W = stage.width, H = stage.height;
  if (gesture.mode === 'pinch' && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const k = (Math.hypot(b.x - a.x, b.y - a.y) || 1) / gesture.dist;
    const dAng = Math.atan2(b.y - a.y, b.x - a.x) - gesture.ang;
    if (gesture.L) {
      gesture.L.size = clamp(gesture.size * k, 0.03, 0.6);
      gesture.L.rot = gesture.rot + dAng;
      syncLayerUI();
    } else {
      state.zoom = clamp(gesture.zoom * k, 1, 3); $('zoom').value = state.zoom;
    }
  } else if (gesture.mode === 'layer') {
    gesture.L.x = clamp(gesture.x + (p.x - gesture.p.x) / W, 0, 1);
    gesture.L.y = clamp(gesture.y + (p.y - gesture.p.y) / H, 0, 1);
  } else if (gesture.mode === 'bg') {
    const { w: mw, h: mh } = mediaSize();
    const s = Math.max(W / mw, H / mh) * state.zoom;
    const ex = mw * s - W, ey = mh * s - H;
    if (ex > 1) state.panX = clamp(gesture.panX + (2 * (p.x - gesture.p.x)) / ex, -1, 1);
    if (ey > 1) state.panY = clamp(gesture.panY + (2 * (p.y - gesture.p.y)) / ey, -1, 1);
  }
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) gesture = null;
  else if (gesture && gesture.mode === 'pinch') gesture = null; // one finger left: wait for a fresh touch
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);

/* ---------- Export ---------- */
function seekVideo(v, time) {
  return new Promise((res) => {
    if (Math.abs(v.currentTime - time) < 0.001) { res(); return; }
    let done = false;
    const finish = () => { if (done) return; done = true; v.removeEventListener('seeked', finish); res(); };
    v.addEventListener('seeked', finish);
    setTimeout(finish, 1500);
    v.currentTime = time;
  });
}
const nextFrame = () => new Promise((r) => setTimeout(r, 0));

async function makeGif() {
  if (state.exporting || !state.media) return;
  const m = state.media;
  state.exporting = true; state.selected = null; syncLayerUI();
  $('makeBtn').disabled = true; $('makeBtn').textContent = 'Making it…';
  $('progress').hidden = false; $('progressBar').style.width = '0%';
  try {
    const { w: W, h: H } = dimsFor(SIZES[state.size]);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const dur = duration();
    const animated = state.layers.some((l) => l.anim !== 'None') || state.effect !== 'None' || state.motion !== 'None' ||
      (m.type === 'photos' && m.frames.some((f) => f.scene));
    let times, delay;
    if (m.type === 'photos' && !animated) {
      times = m.frames.map((_, i) => i * m.frameDur + 0.001); delay = m.frameDur * 1000;
    } else {
      const fps = Math.min(10, 80 / dur);
      const n = Math.max(2, Math.round(dur * fps));
      times = Array.from({ length: n }, (_, i) => (i * dur) / n); delay = (dur * 1000) / n;
    }
    if (m.type === 'video') m.el.pause();
    const gif = GIFEncoder();
    for (let i = 0; i < times.length; i++) {
      if (m.type === 'video') await seekVideo(m.el, Math.min(m.start + times[i], m.total - 0.01));
      render(ctx, W, H, times[i], true);
      const { data } = ctx.getImageData(0, 0, W, H);
      const palette = quantize(data, 256, { format: 'rgb565' });
      gif.writeFrame(applyPalette(data, palette, 'rgb565'), W, H, { palette, delay: Math.round(delay) });
      $('progressBar').style.width = Math.round(((i + 1) / times.length) * 100) + '%';
      await nextFrame();
    }
    gif.finish();
    const blob = new Blob([gif.bytes()], { type: 'image/gif' });
    showResult(blob, W, H);
  } catch (err) {
    console.error(err);
    toast('Something went wrong making the GIF. Try the Small size.');
  } finally {
    if (m.type === 'video') m.el.currentTime = m.start;
    state.exporting = false; state.t0 = performance.now();
    $('makeBtn').disabled = false; $('makeBtn').textContent = 'Make my GIF';
    $('progress').hidden = true;
  }
}
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function videoMime() {
  if (!window.MediaRecorder || !stage.captureStream) return null;
  return ['video/mp4;codecs=avc1', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || null;
}
function showResult(blob, W, H) {
  if (state.result) URL.revokeObjectURL(state.result.url);
  state.result = { blob, url: URL.createObjectURL(blob) };
  $('resultImg').src = state.result.url;
  const mb = blob.size / 1048576;
  $('resultInfo').textContent = `${W} × ${H}, ${mb < 0.1 ? Math.round(blob.size / 1024) + ' KB' : mb.toFixed(1) + ' MB'}` +
    (mb > 12 ? '. That\'s big for WhatsApp. Try the Small size or a shorter trim.' : '');
  $('resultTip').textContent = isIOS
    ? 'To keep it in Photos: tap Share, then Save Image.'
    : 'Tap Share, then pick WhatsApp and choose who gets it.';
  $('shareVideo').hidden = !videoMime();
  $('resultDlg').showModal();
}
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function shareBlob(blob, name) {
  const file = new File([blob], name, { type: blob.type.split(';')[0] });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  download(blob, name);
  toast('Sharing isn\'t available in this browser, so I saved it instead. You can attach it in WhatsApp.', 5000);
}
const fileName = (ext) => `bobos-gif-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.${ext}`;

async function recordVideo() {
  const mime = videoMime();
  if (!mime || state.recording) return null;
  const m = state.media, dur = duration();
  const loops = Math.max(1, Math.ceil(3 / dur));
  state.recording = true; state.selected = null; syncLayerUI();
  try {
    if (m.type === 'video') await seekVideo(m.el, m.start);
    state.t0 = performance.now();
    const stream = stage.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2500000 });
    const parts = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const stopped = new Promise((r) => { rec.onstop = r; });
    rec.start();
    await new Promise((r) => setTimeout(r, dur * loops * 1000));
    rec.stop(); await stopped;
    stream.getTracks().forEach((t) => t.stop());
    return new Blob(parts, { type: 'video/mp4' });
  } finally { state.recording = false; }
}

/* ---------- Tabs ---------- */
function showTab(name) {
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== 'panel-' + name;
}

/* ---------- Wire up ---------- */
function init() {
  $('pickBtn').onclick = () => { state.appendMode = false; $('file').click(); };
  $('changeBtn').onclick = goHome;
  let sceneCat = 'All';
  chips($('sceneCats'), SCENE_CATS, (o) => o === sceneCat, (o) => { sceneCat = o; fillScenes(o); });
  fillScenes(sceneCat);
  $('useScenes').onclick = usePicked;
  $('modeCartoon').onclick = () => setMode('cartoon');
  $('modeReal').onclick = () => setMode('real');
  $('modeTrend').onclick = () => setMode('trend');
  $('modeTrend').hidden = !GIPHY_KEY;
  $('trendForm').onsubmit = (e) => { e.preventDefault(); $('trendQ').blur(); trendSearch($('trendQ').value); };
  chips($('fxChips'), EFFECTS, (o) => o === state.effect, (o) => { state.effect = o; });
  chips($('motionChips'), MOTIONS, (o) => o === state.motion, (o) => { state.motion = o; });
  chips($('webThemes'), Object.keys(WEB_THEMES), (o) => o === webTheme, pickTheme);
  $('webForm').onsubmit = (e) => {
    e.preventDefault(); webTheme = ''; refreshChips($('webThemes'), () => false);
    $('webQ').blur(); webSearch($('webQ').value);
  };
  $('clearScenes').onclick = () => { picked.length = 0; syncPickBar(); };
  $('file').onchange = (e) => { handleFiles(e.target.files); e.target.value = ''; };
  for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => showTab(b.dataset.tab);

  // Trim
  $('trimStart').oninput = () => onTrim('start');
  $('trimEnd').oninput = () => onTrim('end');
  $('frameDur').oninput = (e) => {
    state.media.frameDur = parseFloat(e.target.value);
    $('durOut').textContent = state.media.frameDur.toFixed(1) + 's';
  };
  chips($('aspectChips'), Object.keys(ASPECTS), (o) => o === state.aspect, (o) => {
    state.aspect = o; state.panX = 0; state.panY = 0; resizeStage();
  });
  $('zoom').oninput = (e) => { state.zoom = parseFloat(e.target.value); };

  // Text
  const addTyped = () => {
    const v = $('newText').value.trim();
    if (!v) { $('newText').focus(); return; }
    addLayer({ kind: 'text', text: v }); $('newText').value = ''; $('newText').blur();
  };
  $('addText').onclick = addTyped;
  $('newText').onkeydown = (e) => { if (e.key === 'Enter') addTyped(); };
  $('surprise').onclick = () => addLayer({ kind: 'text', text: CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)] });

  // Stickers
  let cat = 'Beach';
  const fillGrid = () => {
    const grid = $('stickerGrid'); grid.textContent = '';
    for (const em of STICKERS[cat]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = em; b.setAttribute('aria-label', 'Add sticker ' + em);
      b.onclick = () => addLayer({ kind: 'sticker', text: em, size: 0.22, anim: 'Bounce' });
      grid.appendChild(b);
    }
  };
  chips($('stickerCats'), Object.keys(STICKERS), (o) => o === cat, (o) => { cat = o; fillGrid(); });
  fillGrid();
  for (const w of WORD_STICKERS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = w.text;
    b.style.background = w.color; b.style.borderColor = w.color; b.style.color = '#1B1626';
    b.onclick = () => addLayer({ kind: 'text', text: w.text, style: 'Label', color: w.color, font: 'Round', size: 0.08, rot: -0.1, anim: 'Wiggle', y: 0.3 + Math.random() * 0.4 });
    $('wordStickers').appendChild(b);
  }

  // Selected layer controls
  $('layerText').oninput = (e) => withLayer((L) => { L.text = e.target.value; });
  $('layerSize').oninput = (e) => withLayer((L) => { L.size = parseInt(e.target.value, 10) / 100; });
  $('layerRot').oninput = (e) => withLayer((L) => { L.rot = (parseInt(e.target.value, 10) * Math.PI) / 180; });
  chips($('fontChips'), Object.keys(FONTS), () => false, (o) => withLayer((L) => { L.font = o; }));
  chips($('styleChips'), STYLES, () => false, (o) => withLayer((L) => { L.style = o; }));
  chips($('colorChips'), COLORS, () => false, (o) => withLayer((L) => { L.color = o; }), (b, o) => {
    b.style.background = o; b.setAttribute('aria-label', 'Colour ' + o);
  });
  chips($('animChips'), ANIMS, () => false, (o) => withLayer((L) => { L.anim = o; }));
  for (const id of ['fontChips', 'styleChips', 'colorChips', 'animChips']) $(id).addEventListener('click', syncLayerUI);
  $('layerDone').onclick = () => { state.selected = null; syncLayerUI(); };
  $('layerDelete').onclick = () => {
    state.layers = state.layers.filter((l) => l.id !== state.selected); state.selected = null; syncLayerUI();
  };
  $('layerFront').onclick = () => withLayer((L) => {
    state.layers = state.layers.filter((l) => l !== L).concat(L);
  });

  // Share
  chips($('sizeChips'), Object.keys(SIZES), (o) => o === state.size, (o) => { state.size = o; });
  $('makeBtn').onclick = makeGif;
  $('shareGif').onclick = () => state.result && shareBlob(state.result.blob, fileName('gif'));
  $('saveGif').onclick = () => { if (state.result) { download(state.result.blob, fileName('gif')); toast('Saved! Look in your downloads or files.'); } };
  $('closeResult').onclick = () => $('resultDlg').close();
  $('shareVideo').onclick = async () => {
    const btn = $('shareVideo');
    if (state.video) { shareBlob(state.video, fileName('mp4')); return; }
    btn.disabled = true; btn.textContent = 'Recording a few seconds…';
    try {
      const blob = await recordVideo();
      if (!blob || !blob.size) throw new Error('empty');
      state.video = blob; btn.textContent = 'Video ready. Tap to share';
    } catch {
      toast('Couldn\'t make the video on this phone. The GIF still works.');
      btn.textContent = 'Send as a short video instead';
    }
    btn.disabled = false;
  };
  $('resultDlg').addEventListener('close', () => {
    state.video = null; $('shareVideo').textContent = 'Send as a short video instead';
  });

  // Install / help
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
  $('installBtn').onclick = async () => { if (installEvt) { installEvt.prompt(); installEvt = null; $('installBtn').hidden = true; } };
  $('helpBtn').onclick = () => $('helpDlg').showModal();
  $('closeHelp').onclick = () => $('helpDlg').close();
  $('shareApp').onclick = async () => {
    const data = { title: "Bobo's GIFs", text: 'Make funny, kind GIFs from your own photos:', url: location.href.split('#')[0] };
    if (navigator.share) { try { await navigator.share(data); } catch { /* cancelled */ } }
    else { try { await navigator.clipboard.writeText(data.url); toast('Link copied!'); } catch { toast(data.url, 6000); } }
  };

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  requestAnimationFrame(tick);
}
init();

// Small hook so the app can be checked automatically.
window.__bobo = { state, makeGif, addLayer, handleFiles, picked };
