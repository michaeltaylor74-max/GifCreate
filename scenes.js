// Bobo's built-in pictures: sunny Australian scenes drawn on the spot, so there is nothing to download.
// Every scene is drawn in a 720 x 720 space and scaled to whatever size is asked for.
const EMOJI = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const S = 720;
const TAU = Math.PI * 2;
let P = 0; // where we are in the loop, 0 to 1. Everything below repeats cleanly as P wraps round.
const osc = (k = 1, ph = 0) => Math.sin(TAU * P * k + ph);
// Characters that move more than the gentle default: [how far, how many times per loop]
const LIVELY = { '🏃': [2.6, 2], '✈️': [2.2, 1], '🏄': [2.4, 1], '🔥': [1.6, 2], '🚗': [1, 2], '🚙': [1, 2], '🚐': [1, 2],
  '🚶': [1.6, 2], '🚶‍♀️': [1.6, 2], '🐕': [2.2, 2], '🦘': [3, 1], '🐦': [2.2, 1], '⏰': [1.6, 4], '🌭': [1.2, 2], '🐬': [3, 1], '😎': [1.5, 1], '💤': [2, 1], '💨': [2, 2], '💦': [2, 2] };

function sky(c, stops, y1 = S) {
  const g = c.createLinearGradient(0, 0, 0, y1);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  c.fillStyle = g; c.fillRect(0, 0, S, S);
}
function band(c, y, col, col2) {
  if (col2) { const g = c.createLinearGradient(0, y, 0, S); g.addColorStop(0, col); g.addColorStop(1, col2); c.fillStyle = g; }
  else c.fillStyle = col;
  c.fillRect(0, y, S, S - y);
}
function sun(c, x, y, r, col = '#FFD84D', glow = 'rgba(255,216,77,.35)') {
  c.save(); c.translate(x, y); c.rotate((P * TAU) / 12); c.fillStyle = glow;
  for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(-r * 0.16, 0); c.lineTo(0, -r * (2.1 + 0.15 * osc(2))); c.lineTo(r * 0.16, 0); c.fill(); }
  c.restore();
  c.fillStyle = glow; c.beginPath(); c.arc(x, y, r * (1.6 + 0.12 * osc(1)), 0, 7); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
function cloud(c, x, y, s, col = '#FFFFFF') {
  x += 18 * osc(1, x * 0.01); c.fillStyle = col;
  for (const [dx, dy, r] of [[0, 0, 40], [45, -18, 50], [95, 0, 42], [48, 12, 46]]) {
    c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill();
  }
}
function hills(c, y, amp, col, phase = 0, freq = 1) {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, S);
  for (let x = 0; x <= S; x += 12) c.lineTo(x, y - Math.sin((x / S) * Math.PI * 2 * freq + phase) * amp);
  c.lineTo(S, S); c.fill();
}
function wave(c, y, amp, col, phase = 0) {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, S);
  for (let x = 0; x <= S; x += 8) c.lineTo(x, y + 3 * osc(1, phase) + Math.sin(x / 38 + phase + TAU * P) * amp);
  c.lineTo(S, S); c.fill();
}
function em(c, ch, x, y, size, rot = 0, flip = false) {
  const [mv, k] = LIVELY[ch] || [1, 1]; const ph = x * 0.013 + y * 0.007;
  y -= Math.abs(Math.sin(Math.PI * P * k + ph)) * size * 0.07 * mv - size * 0.035 * mv;
  rot += osc(k, ph + 1) * 0.05 * mv;
  c.save(); c.translate(x, y); c.rotate(rot); if (flip) c.scale(-1, 1);
  c.font = `${size}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#000'; c.fillText(ch, 0, 0); c.restore();
}
function gum(c, x, y, h, leaf = '#5E9E6B') {
  c.strokeStyle = '#E9E2D3'; c.lineWidth = h * 0.07; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + h * 0.08, y - h * 0.5, x - h * 0.04, y - h); c.stroke();
  c.lineWidth = h * 0.035;
  c.beginPath(); c.moveTo(x + h * 0.03, y - h * 0.55); c.lineTo(x + h * 0.28, y - h * 0.82); c.stroke();
  c.fillStyle = leaf;
  for (const [dx, dy, r] of [[-0.05, -1.02, 0.24], [0.28, -0.86, 0.19], [-0.26, -0.9, 0.17], [0.1, -1.15, 0.18]]) {
    c.beginPath(); c.ellipse(x + dx * h, y + dy * h, r * h * 1.25, r * h * 0.8, 0, 0, 7); c.fill();
  }
}
function rand(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function rain(c, n, col = 'rgba(255,255,255,.55)') {
  const r = rand(7); c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = r() * S, y = (r() * S + P * S * 2) % S; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9, y + 30); c.stroke(); }
}
function road(c, yTop, col = '#4A4E5A') {
  c.fillStyle = col; c.beginPath(); c.moveTo(S * 0.47, yTop); c.lineTo(S * 0.53, yTop); c.lineTo(S * 0.95, S); c.lineTo(S * 0.05, S); c.fill();
  c.fillStyle = '#FFE28A';
  for (let i = 0; i < 6; i++) {
    const t0 = ((i + P * 2) % 6) / 6, t1 = t0 + 0.09;
    const y0 = yTop + (S - yTop) * t0 * t0, y1 = yTop + (S - yTop) * Math.min(1, t1) ** 2;
    const w0 = 3 + 14 * t0, w1 = 3 + 14 * t1;
    c.beginPath(); c.moveTo(S / 2 - w0 / 2, y0); c.lineTo(S / 2 + w0 / 2, y0); c.lineTo(S / 2 + w1 / 2, y1); c.lineTo(S / 2 - w1 / 2, y1); c.fill();
  }
}
const SKY_DAY = ['#2F9BEF', '#8FD3FF', '#D8F2FF'];

export const SCENES = [
  { id: 'beach-day', name: 'Beach day', cat: 'Beach', draw(c) {
    sky(c, SKY_DAY, 420); sun(c, 590, 120, 62); cloud(c, 90, 120, 0.8); cloud(c, 330, 70, 0.55);
    wave(c, 380, 8, '#1E9AD6'); wave(c, 430, 9, '#38B8E8', 2); wave(c, 480, 8, '#8BE0F5', 4);
    band(c, 520, '#F7DFA5', '#EBC77E'); wave(c, 512, 6, '#F7DFA5', 1);
    em(c, '⛱️', 190, 520, 230); em(c, '🩴', 470, 640, 80, 0.4); em(c, '🐚', 600, 600, 60); em(c, '🧺', 330, 630, 90);
  } },
  { id: 'surfs-up', name: "Surf's up", cat: 'Beach', draw(c) {
    sky(c, ['#19A4E0', '#9FE2FF'], 300); sun(c, 120, 110, 55); cloud(c, 440, 90, 0.7);
    wave(c, 250, 22, '#0F7DBE'); wave(c, 330, 26, '#1E9AD6', 1.5); wave(c, 430, 26, '#3CC0EA', 3);
    wave(c, 540, 22, '#9BE8F7', 5); wave(c, 630, 14, '#E9FBFF', 2);
    em(c, '🏄', 370, 360, 220, -0.12); em(c, '🐬', 600, 300, 100, -0.3);
  } },
  { id: 'beach-sunset', name: 'Sunset swim', cat: 'Beach', draw(c) {
    sky(c, ['#6A3FA0', '#F0627A', '#FFB45C', '#FFE08A'], 430); sun(c, 360, 400, 95, '#FFF1B0', 'rgba(255,241,176,.35)');
    wave(c, 410, 6, '#7A4FA8'); wave(c, 470, 8, '#A85E9E', 2); wave(c, 540, 8, '#E08A8C', 4);
    band(c, 610, '#5B3B58', '#3D2942'); wave(c, 600, 6, '#5B3B58', 1);
    em(c, '🌴', 110, 440, 300, -0.08); em(c, '🌴', 640, 480, 230, 0.1, true);
  } },
  { id: 'sandcastle', name: 'Sandcastle crew', cat: 'Beach', draw(c) {
    sky(c, SKY_DAY, 300); sun(c, 600, 100, 50); wave(c, 250, 8, '#1E9AD6'); wave(c, 300, 8, '#7FDDF5', 3);
    band(c, 340, '#F9E4B0', '#E9C377'); wave(c, 332, 6, '#F9E4B0', 2);
    em(c, '🏰', 360, 440, 250); em(c, '🦀', 130, 600, 100, -0.2); em(c, '🪣', 590, 590, 110); em(c, '⭐', 250, 650, 60); em(c, '🕶️', 470, 660, 80, 0.2);
  } },
  { id: 'fish-chips', name: 'Fish and chips', cat: 'Beach', draw(c) {
    sky(c, ['#38A8F0', '#BCE8FF'], 380); cloud(c, 80, 90, 0.7); cloud(c, 430, 140, 0.6);
    wave(c, 330, 8, '#1E9AD6'); wave(c, 380, 8, '#6CD3F0', 2); band(c, 430, '#F7DFA5', '#EBC77E');
    em(c, '🍟', 360, 540, 240); em(c, '🐦', 130, 250, 110); em(c, '🐦', 590, 200, 90, 0, true); em(c, '🐦', 600, 600, 100, 0, true); em(c, '👀', 130, 590, 90);
  } },
  { id: 'gum-trees', name: 'Among the gum trees', cat: 'Bush', draw(c) {
    sky(c, ['#5BB7F2', '#D6F0FF'], 460); sun(c, 110, 110, 55); hills(c, 420, 40, '#A9C98A', 0.5); hills(c, 500, 30, '#86B26C', 2, 1.5);
    band(c, 560, '#C9A66B', '#B08A4E'); gum(c, 160, 600, 430); gum(c, 560, 620, 380, '#6FA873'); gum(c, 380, 570, 250, '#7FB57F');
    em(c, '🦘', 380, 610, 150); em(c, '🦜', 600, 250, 70);
  } },
  { id: 'campfire', name: 'Campfire night', cat: 'Bush', draw(c) {
    sky(c, ['#0E1433', '#27306B', '#5A4B8A'], 520); const r = rand(11); c.fillStyle = '#FFFFFF';
    for (let i = 0; i < 70; i++) { c.globalAlpha = 0.55 + 0.45 * Math.sin(TAU * P * 2 + i); c.beginPath(); c.arc(r() * S, r() * 430, 1 + r() * 2.2, 0, 7); c.fill(); }
    c.globalAlpha = 1; em(c, '🌙', 590, 110, 100); hills(c, 470, 35, '#1D2B3A', 1); band(c, 540, '#2A3324', '#1B2118');
    c.fillStyle = 'rgba(255,170,60,.28)'; c.beginPath(); c.arc(360, 600, 190 * (1 + 0.07 * osc(3)), 0, 7); c.fill();
    em(c, '⛺', 170, 520, 210); em(c, '🔥', 380, 590, 150); em(c, '🪵', 380, 665, 90); em(c, '🌲', 620, 470, 230);
  } },
  { id: 'koala', name: 'Koala spotting', cat: 'Bush', draw(c) {
    sky(c, ['#7CCBFA', '#E4F6FF']); sun(c, 610, 100, 50);
    c.fillStyle = '#6FA873'; for (const [x, y, rx, ry] of [[150, 130, 230, 120], [470, 220, 250, 110], [120, 380, 200, 100], [600, 420, 190, 110]]) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#E9E2D3'; c.lineWidth = 60; c.lineCap = 'round'; c.beginPath(); c.moveTo(300, 760); c.quadraticCurveTo(330, 400, 280, -40); c.stroke();
    c.lineWidth = 34; c.beginPath(); c.moveTo(310, 470); c.quadraticCurveTo(470, 420, 640, 330); c.stroke();
    em(c, '🐨', 400, 350, 210); em(c, '🌿', 590, 290, 90, 0.5); em(c, '🌿', 130, 560, 100, -0.4);
  } },
  { id: 'bush-walk', name: 'Bush walk', cat: 'Bush', draw(c) {
    sky(c, ['#58B4F0', '#CFEFFF'], 380); sun(c, 560, 110, 55); cloud(c, 90, 110, 0.6);
    hills(c, 360, 50, '#9CC388', 1); hills(c, 430, 35, '#7BAE6A', 3, 1.4); band(c, 470, '#8DBB6F', '#6E9F55');
    c.fillStyle = '#D9B67C'; c.beginPath(); c.moveTo(330, 470); c.quadraticCurveTo(470, 560, 250, 720); c.lineTo(520, 720); c.quadraticCurveTo(600, 560, 372, 470); c.fill();
    gum(c, 110, 560, 330); gum(c, 640, 600, 300, '#6FA873');
    em(c, '🚶', 380, 590, 190); em(c, '🥾', 560, 660, 80, -0.2); em(c, '🦎', 190, 650, 80);
  } },
  { id: 'plane', name: 'Wheels up', cat: 'Trips', draw(c) {
    sky(c, ['#1877D9', '#5FB8F7', '#C9ECFF']); sun(c, 610, 110, 60);
    cloud(c, 40, 520, 1.3); cloud(c, 330, 600, 1.5); cloud(c, 560, 500, 1.1); cloud(c, 120, 220, 0.6); cloud(c, 470, 300, 0.5);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 10; c.setLineDash([26, 20]); c.beginPath(); c.moveTo(-20, 470); c.quadraticCurveTo(150, 420, 290, 320); c.stroke(); c.setLineDash([]);
    em(c, '✈️', 390, 260, 260);
  } },
  { id: 'airport-dash', name: 'Airport dash', cat: 'Trips', draw(c) {
    sky(c, ['#DDEBFA', '#F4F8FF'], 470);
    c.fillStyle = '#9CCBF2'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(40 + i * 170, 80, 140, 260, 16); c.fill(); }
    em(c, '🛫', 290, 210, 150); band(c, 470, '#C9CED8', '#AEB4C1');
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 8; c.lineCap = 'round';
    for (const y of [520, 570, 620]) { c.beginPath(); c.moveTo(380, y); c.lineTo(520 + (y % 90), y); c.stroke(); }
    em(c, '🏃', 280, 540, 220, 0, true); em(c, '🧳', 520, 610, 130, 0.25); em(c, '🕐', 610, 400, 100);
  } },
  { id: 'road-trip', name: 'Road trip', cat: 'Trips', draw(c) {
    sky(c, ['#3AA5F0', '#BFE8FF'], 380); sun(c, 590, 110, 58); cloud(c, 70, 100, 0.7);
    hills(c, 360, 45, '#A8C98C', 0.4); hills(c, 400, 20, '#8FB873', 2.4, 1.6); band(c, 400, '#DDB877', '#C99C55');
    road(c, 395); em(c, '🚗', 360, 590, 190); em(c, '🌵', 110, 520, 120); em(c, '🪧', 620, 500, 100);
  } },
  { id: 'caravan', name: 'Are we there yet?', cat: 'Trips', draw(c) {
    sky(c, ['#FFB36B', '#FFD9A0', '#FFF0CF'], 420); sun(c, 150, 330, 80, '#FFF3C4', 'rgba(255,243,196,.4)');
    hills(c, 400, 40, '#C98B62', 1); hills(c, 450, 25, '#A86E4B', 3, 1.5); band(c, 480, '#5A5F6C', '#444853');
    c.fillStyle = '#FFE28A'; for (let x = 20; x < S; x += 120) c.fillRect(x, 590, 70, 10);
    em(c, '🚙', 250, 540, 180, 0, true); em(c, '🚐', 490, 530, 200, 0, true); em(c, '💤', 300, 400, 70);
  } },
  { id: 'sausage-rain', name: 'Sausages in the rain', cat: 'Family classics', draw(c) {
    sky(c, ['#5B6676', '#8C97A6', '#B9C2CC'], 470); cloud(c, 20, 110, 1.2, '#6C7786'); cloud(c, 300, 80, 1.4, '#7A8594'); cloud(c, 540, 130, 1.1, '#6C7786');
    band(c, 470, '#6FA06A', '#55834F');
    c.fillStyle = '#2B2B33'; c.beginPath(); c.roundRect(210, 440, 300, 70, 14); c.fill(); c.fillRect(240, 510, 16, 150); c.fillRect(464, 510, 16, 150);
    c.fillStyle = '#FF8A3D'; c.fillRect(226, 452, 268, 10);
    em(c, '🌭', 290, 415, 90, -0.2); em(c, '🌭', 370, 410, 90, 0.1); em(c, '🌭', 450, 415, 90, 0.3);
    em(c, '☔', 130, 430, 200); em(c, '😁', 132, 590, 90); em(c, '💨', 360, 330, 80, -1.2);
    rain(c, 90);
  } },
  { id: 'running-late', name: 'Running late (again)', cat: 'Family classics', draw(c) {
    sky(c, ['#FFE9A8', '#FFD27A', '#FFB86B']);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 12; c.lineCap = 'round';
    for (const [y, x0, x1] of [[380, 40, 250], [450, 10, 200], [520, 60, 230], [590, 30, 180]]) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
    em(c, '⏰', 520, 200, 230, 0.2); em(c, '🏃', 400, 500, 280, 0, true); em(c, '👟', 150, 660, 80); em(c, '🥪', 600, 620, 90, 0.4); em(c, '💦', 560, 420, 70);
  } },
  { id: 'morning-walk', name: "Let's go for a walk", cat: 'Family classics', draw(c) {
    sky(c, ['#58B8F5', '#C5ECFF', '#FFF3C9'], 430); sun(c, 130, 130, 62); cloud(c, 420, 100, 0.7);
    hills(c, 410, 30, '#9ACB84', 0.8); band(c, 440, '#84C06E', '#69A655');
    c.fillStyle = '#E7D2A6'; c.beginPath(); c.moveTo(0, 560); c.quadraticCurveTo(360, 500, 720, 580); c.lineTo(720, 690); c.quadraticCurveTo(360, 610, 0, 680); c.fill();
    em(c, '🌳', 620, 400, 220); em(c, '🚶‍♀️', 250, 540, 190); em(c, '🚶', 390, 545, 190); em(c, '🐕', 540, 600, 120, 0, true); em(c, '🌼', 90, 660, 60); em(c, '🌼', 660, 680, 50);
  } },
  { id: 'sunny-arvo', name: 'Sunny arvo', cat: 'Family classics', draw(c) {
    sky(c, ['#1E90E8', '#7CCBFA', '#D9F3FF'], 500); sun(c, 360, 240, 130);
    em(c, '😎', 360, 245, 190); cloud(c, 40, 380, 0.8); cloud(c, 500, 420, 0.9);
    band(c, 520, '#7DC46B', '#5FA650'); em(c, '🧢', 160, 610, 110, -0.2); em(c, '🧴', 360, 620, 110); em(c, '🍉', 560, 620, 120, 0.2);
  } },
];

export const SCENE_CATS = ['All', 'Beach', 'Bush', 'Trips', 'Family classics'];

// Draw a scene into an existing square canvas at a given point in its loop.
export function renderScene(scene, cv, phase = 0) {
  const c = cv.getContext('2d'); P = ((phase % 1) + 1) % 1;
  c.setTransform(cv.width / S, 0, 0, cv.height / S, 0, 0); c.globalAlpha = 1; c.setLineDash([]);
  scene.draw(c);
}
export function drawScene(scene, size, phase = 0) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  renderScene(scene, cv, phase);
  return cv;
}
