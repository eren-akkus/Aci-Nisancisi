let currentLang = 'tr';

function toggleLang() {
  currentLang = currentLang === 'tr' ? 'en' : 'tr';
  document.getElementById('lang-toggle').textContent = currentLang === 'tr' ? '🌐 EN' : '🌐 TR';
  applyLang();
}

function applyLang() {
  document.querySelectorAll('[data-tr]').forEach(el => {
    const val = el.getAttribute('data-' + currentLang);
    if (val !== null) {
      if (val.includes('<b>')) el.innerHTML = val;
      else el.textContent = val;
    }
  });
  const isLight = document.body.classList.contains('light');
  document.getElementById('theme-label').textContent = currentLang === 'tr' ? (isLight ? 'Aydınlık' : 'Karanlık') : (isLight ? 'Light' : 'Dark');
}

let gameMode = 360;
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
let CX, CY, R;

function setupCanvas() {
  if (gameMode === 360) {
    canvas.width = 600; canvas.height = 600;
    CX = 300; CY = 300; R = 270;
    document.getElementById('game-area').className = 'mode360';
  } else {
    canvas.width = 760; canvas.height = 410;
    CX = 380; CY = 400; R = 370;
    document.getElementById('game-area').className = 'mode180';
  }
}

let state = {
  targets: [], specialIdx: 0,
  score: 0, level: 1, lives: 3, streak: 0,
  tolerance: 15, shooting: false,
  enemyMoving: false, enemyTarget: null,
  showHint: false, hintAngle: null,
  choices: [], selectedChoice: null
};

function startGame(mode) {
  gameMode = mode;
  const intro = document.getElementById('intro-screen');
  intro.classList.add('hide');
  setTimeout(() => {
    intro.style.display = 'none';
    document.getElementById('game-screen').classList.add('active');
    setupCanvas();
    newRound();
  }, 600);
}

document.getElementById('back-btn').addEventListener('click', () => {
  if (state.shooting) return;
  state.score = 0; state.level = 1; state.lives = 3; state.streak = 0;
  state.targets = []; state.shooting = false; state.enemyTarget = null;
  document.getElementById('game-screen').classList.remove('active');
  const intro = document.getElementById('intro-screen');
  intro.style.display = 'flex';
  intro.classList.remove('hide');
  intro.style.animation = 'none';
  setTimeout(() => { intro.style.animation = ''; }, 10);
});

function generateChoices(correctAngle, tolerance) {
  const choices = new Set();
  choices.add(correctAngle);
  let attempts = 0;
  while (choices.size < 6 && attempts < 600) {
    let offset;
    if (choices.size < 3) {
      offset = (Math.floor(Math.random() * 4) + 2) * (tolerance + 5) * (Math.random() > 0.5 ? 1 : -1);
    } else {
      offset = Math.floor(Math.random() * (180 * 0.4)) + 20;
      if (Math.random() > 0.5) offset = -offset;
    }
    let candidate = correctAngle + offset;
    if (gameMode === 180) candidate = Math.max(5, Math.min(175, candidate));
    else candidate = ((candidate % 360) + 360) % 360;
    candidate = Math.round(candidate);
    const tooClose = [...choices].some(c => {
      const d = Math.abs(c - candidate);
      const dd = gameMode === 360 ? Math.min(d, 360 - d) : d;
      return dd < (tolerance + 8);
    });
    if (!tooClose && candidate !== correctAngle) choices.add(candidate);
    attempts++;
  }
  return [...choices].sort(() => Math.random() - 0.5);
}

function renderChoices() {
  const grid = document.getElementById('choices-grid');
  grid.innerHTML = '';
  state.choices.forEach(angle => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.textContent = angle + '°';
    btn.dataset.angle = angle;
    btn.addEventListener('click', () => shoot(angle));
    grid.appendChild(btn);
  });
}

function generateNewRound(level, mode) {
  const numTargets = Math.min(4 + level, 9);
  const minGap = Math.max(20, 40 - level * 3);
  const angles = [];
  let attempts = 0;

  while (angles.length < numTargets && attempts < 1000) {
    const a = mode === 180
      ? Math.floor(Math.random() * 171) + 5
      : Math.floor(Math.random() * 360);

    const ok = angles.every(x => {
      if (mode === 180) return Math.abs(a - x) >= minGap;
      const d = Math.abs(a - x);
      return Math.min(d, 360 - d) >= minGap;
    });

    if (ok) angles.push(a);
    attempts++;
  }

  const colors = ['#ff4444', '#4488ff', '#44ff88', '#ffaa00',
                  '#ff44ff', '#44ffff', '#ff8800', '#8844ff', '#88ff44'];
  colors.sort(() => Math.random() - 0.5);

  const specialIdx = Math.floor(Math.random() * angles.length);
  const targets = angles.map((angle, i) => ({
    angle,
    color: i === specialIdx ? '#FFD700' : colors[i % colors.length]
  }));

  const tolerance = Math.max(6, 18 - level * 2);
  return { targets, special_idx: specialIdx, tolerance, level };
}

function newRound() {
  state.shooting = false; state.enemyMoving = false;
  state.showHint = false; state.hintAngle = null; state.selectedChoice = null;

  const data = generateNewRound(state.level, gameMode);
  state.targets = data.targets;
  state.specialIdx = data.special_idx;
  state.tolerance = data.tolerance;

  const correctAngle = state.targets[state.specialIdx].angle;
  state.choices = generateChoices(correctAngle, state.tolerance);
  renderChoices();
  document.getElementById('message').textContent = '';
  document.getElementById('message').className = '';
  draw();
}

function polarToXY(angle, radius) {
  let rad;
  if (gameMode === 360) {
    rad = (angle - 90) * Math.PI / 180;
    return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
  } else {
    rad = Math.PI - (angle * Math.PI / 180);
    return { x: CX + radius * Math.cos(rad), y: CY - radius * Math.sin(rad) };
  }
}

function getThemeColors() {
  const isDark = document.body.classList.contains('dark');
  return {
    isDark,
    canvasBg1: isDark ? '#0d0d2b' : '#e8f5f0',
    canvasBg2: isDark ? '#050510' : '#c8e8e0',
    protractorEdge: isDark ? '#00ffcc' : '#008866',
    tickMajor: isDark ? '#00ffccbb' : '#00997acc',
    tickMinor: isDark ? '#ffffff55' : '#00000033',
    accentLine: isDark ? '#00ffcc' : '#00997a',
    labelOuter: isDark ? '#ffffffdd' : '#223322dd',
    labelInner: isDark ? '#00ffccbb' : '#006655bb',
    baseline: isDark ? '#00ffcc88' : '#00997a88',
    centerDot: isDark ? '#00ffcc' : '#00997a',
    protractorFill: isDark ? '#10103a' : '#eaf8f2',
  };
}

function toggleTheme() {
  const body = document.body;
  const label = document.getElementById('theme-label');
  if (body.classList.contains('dark')) {
    body.classList.replace('dark', 'light');
    label.textContent = currentLang === 'tr' ? 'Aydınlık' : 'Light';
  } else {
    body.classList.replace('light', 'dark');
    label.textContent = currentLang === 'tr' ? 'Karanlık' : 'Dark';
  }
  draw();
}

function drawProtractor360(tc) {
  ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.strokeStyle = tc.accentLine + '44'; ctx.lineWidth = 2; ctx.stroke();
  [0.85, 0.7, 0.55].forEach(f => {
    ctx.beginPath(); ctx.arc(CX, CY, R * f, 0, Math.PI * 2);
    ctx.strokeStyle = tc.isDark ? '#ffffff0a' : '#0000000a'; ctx.lineWidth = 1; ctx.stroke();
  });
  for (let a = 0; a < 360; a += 10) {
    const isMajor = a % 30 === 0;
    const inner = isMajor ? R * 0.88 : R * 0.93;
    const p1 = polarToXY(a, R), p2 = polarToXY(a, inner);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = isMajor ? tc.tickMajor : tc.tickMinor;
    ctx.lineWidth = isMajor ? 2 : 1; ctx.stroke();
    if (isMajor) {
      const lp = polarToXY(a, R * 0.77);
      ctx.fillStyle = tc.labelInner; ctx.font = 'bold 12px Segoe UI';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(a + '°', lp.x, lp.y);
    }
  }
  ctx.beginPath();
  ctx.moveTo(CX - 12, CY); ctx.lineTo(CX + 12, CY);
  ctx.moveTo(CX, CY - 12); ctx.lineTo(CX, CY + 12);
  ctx.strokeStyle = tc.accentLine; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 5, 0, Math.PI * 2);
  ctx.fillStyle = tc.accentLine; ctx.fill();
}

function drawProtractor180(tc) {
  // Body fill
  ctx.beginPath();
  ctx.arc(CX, CY, R, Math.PI, 2 * Math.PI);
  ctx.lineTo(CX + R, CY); ctx.lineTo(CX - R, CY); ctx.closePath();
  const bodyGrad = ctx.createRadialGradient(CX, CY - 40, 10, CX, CY, R);
  bodyGrad.addColorStop(0, tc.isDark ? '#1a1a4a' : '#f2fbf7');
  bodyGrad.addColorStop(1, tc.isDark ? '#080820' : '#d0ecdf');
  ctx.fillStyle = bodyGrad; ctx.fill();

  // Outer arc border
  ctx.beginPath(); ctx.arc(CX, CY, R, Math.PI, 2 * Math.PI);
  ctx.strokeStyle = tc.protractorEdge; ctx.lineWidth = 3; ctx.stroke();

  // Inner semicircle
  const innerR = R * 0.45;
  ctx.beginPath(); ctx.arc(CX, CY, innerR, Math.PI, 2 * Math.PI);
  ctx.strokeStyle = tc.accentLine + '44'; ctx.lineWidth = 1.5; ctx.stroke();

  // Baseline
  ctx.beginPath(); ctx.moveTo(CX - R - 6, CY); ctx.lineTo(CX + R + 6, CY);
  ctx.strokeStyle = tc.protractorEdge; ctx.lineWidth = 2.5; ctx.stroke();

  // All ticks 0–180
  for (let a = 0; a <= 180; a += 1) {
    const isMajor30 = a % 30 === 0;
    const isMajor10 = a % 10 === 0;
    const isMajor5  = a % 5 === 0;
    let tickLen;
    if (isMajor30)      tickLen = R * 0.14;
    else if (isMajor10) tickLen = R * 0.09;
    else if (isMajor5)  tickLen = R * 0.055;
    else                tickLen = R * 0.032;

    const p1 = polarToXY(a, R);
    const p2 = polarToXY(a, R - tickLen);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = isMajor10 ? tc.tickMajor : tc.tickMinor;
    ctx.lineWidth = isMajor30 ? 2.5 : isMajor10 ? 1.5 : 0.7;
    ctx.stroke();

    if (isMajor10) {
      // Outer row: left-to-right labels (0,10,20...180)
      const lp1 = polarToXY(a, R - tickLen - 13);
      ctx.save(); ctx.translate(lp1.x, lp1.y);
      ctx.fillStyle = tc.labelOuter;
      ctx.font = isMajor30 ? 'bold 11px Segoe UI' : '9px Segoe UI';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(a), 0, 0);
      ctx.restore();

      // Inner row: right-to-left labels (180,170,160...0)
      const mirror = 180 - a;
      const lp2 = polarToXY(a, R - tickLen - 26);
      ctx.save(); ctx.translate(lp2.x, lp2.y);
      ctx.fillStyle = tc.labelInner;
      ctx.font = isMajor30 ? 'bold 10px Segoe UI' : '8px Segoe UI';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(mirror), 0, 0);
      ctx.restore();
    }
  }

  // Bold "90" label at top (no line - just the label like a real protractor)
  const lp90 = polarToXY(90, R * 0.80);
  ctx.fillStyle = tc.accentLine;
  ctx.font = 'bold 16px Segoe UI';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('90', lp90.x, lp90.y);

  // Center vertical notch
  ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX, CY - 16);
  ctx.strokeStyle = tc.protractorEdge; ctx.lineWidth = 2; ctx.stroke();

  // Center hole
  ctx.beginPath(); ctx.arc(CX, CY, 7, 0, Math.PI * 2);
  ctx.strokeStyle = tc.protractorEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 3, 0, Math.PI * 2);
  ctx.fillStyle = tc.centerDot; ctx.fill();
}

function drawTarget(t, idx, alpha=1) {
  const p = polarToXY(t.angle, R * 0.60);
  const isSpecial = idx === state.specialIdx;
  ctx.save(); ctx.globalAlpha = alpha;

  if (isSpecial) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 32, 0, Math.PI * 2);
    const grd = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 32);
    grd.addColorStop(0, t.color + 'aa'); grd.addColorStop(1, 'transparent');
    ctx.fillStyle = grd; ctx.fill();
  }

  ctx.beginPath(); ctx.arc(p.x, p.y - 14, isSpecial ? 11 : 8, 0, Math.PI * 2);
  ctx.fillStyle = t.color; ctx.fill();
  if (isSpecial) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }

  ctx.beginPath(); ctx.moveTo(p.x, p.y - 4); ctx.lineTo(p.x, p.y + 12);
  ctx.strokeStyle = t.color; ctx.lineWidth = isSpecial ? 4 : 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x - 9, p.y + 2); ctx.lineTo(p.x + 9, p.y + 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + 12); ctx.lineTo(p.x - 7, p.y + 22);
  ctx.moveTo(p.x, p.y + 12); ctx.lineTo(p.x + 7, p.y + 22);
  ctx.stroke();
  ctx.restore();
}

function drawBullet(toPos, progress) {
  const bx = CX + (toPos.x - CX) * progress;
  const by = CY + (toPos.y - CY) * progress;
  const angle = Math.atan2(toPos.y - CY, toPos.x - CX);

  // Trail
  const trailLen = 0.14;
  const trailProgress = Math.max(0, progress - trailLen);
  const tx = CX + (toPos.x - CX) * trailProgress;
  const ty = CY + (toPos.y - CY) * trailProgress;
  const trailGrad = ctx.createLinearGradient(tx, ty, bx, by);
  trailGrad.addColorStop(0, 'transparent');
  trailGrad.addColorStop(1, 'rgba(255, 220, 60, 0.75)');
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by);
  ctx.strokeStyle = trailGrad; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';

  // Outer glow
  const outerGlow = ctx.createRadialGradient(bx, by, 0, bx, by, 18);
  outerGlow.addColorStop(0, 'rgba(255,230,0,0.55)');
  outerGlow.addColorStop(0.5, 'rgba(255,120,0,0.25)');
  outerGlow.addColorStop(1, 'transparent');
  ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2);
  ctx.fillStyle = outerGlow; ctx.fill();

  // Bullet body
  ctx.save();
  ctx.translate(bx, by); ctx.rotate(angle);
  // Casing
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2);
  const bGrad = ctx.createLinearGradient(-10, -4, 10, 4);
  bGrad.addColorStop(0, '#fff8c0');
  bGrad.addColorStop(0.3, '#ffd700');
  bGrad.addColorStop(0.7, '#cc8800');
  bGrad.addColorStop(1, '#884400');
  ctx.fillStyle = bGrad; ctx.fill();
  ctx.strokeStyle = '#aa6600'; ctx.lineWidth = 0.5; ctx.stroke();
  // Tip
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(6.5, -3.5); ctx.lineTo(6.5, 3.5); ctx.closePath();
  ctx.fillStyle = '#d0d0d8'; ctx.fill();
  ctx.restore();

  // Sparks
  for (let i = 0; i < 5; i++) {
    const sAngle = angle + Math.PI + (Math.random() - 0.5) * 1.5;
    const sDist = Math.random() * 10 + 3;
    const sx = bx + Math.cos(sAngle) * sDist;
    const sy = by + Math.sin(sAngle) * sDist;
    ctx.beginPath(); ctx.arc(sx, sy, Math.random() * 2.5 + 0.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,${170 + Math.floor(Math.random()*85)},0,0.75)`;
    ctx.fill();
  }
}

function drawEnemyMoving(progress) {
  if (!state.enemyTarget) return;
  const startP = polarToXY(state.enemyTarget.angle, R * 0.60);
  const ep = { x: startP.x + (CX - startP.x) * progress, y: startP.y + (CY - startP.y) * progress };
  ctx.save(); ctx.globalAlpha = 1 - progress * 0.3;
  ctx.beginPath(); ctx.arc(ep.x, ep.y - 14, 9, 0, Math.PI * 2);
  ctx.fillStyle = state.enemyTarget.color; ctx.fill();
  ctx.beginPath(); ctx.moveTo(ep.x, ep.y - 5); ctx.lineTo(ep.x, ep.y + 12);
  ctx.strokeStyle = state.enemyTarget.color; ctx.lineWidth = 3; ctx.stroke();
  const swing = Math.sin(progress * Math.PI * 6) * 11;
  ctx.beginPath(); ctx.moveTo(ep.x - 9 - swing, ep.y + 2); ctx.lineTo(ep.x + 9 + swing, ep.y + 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ep.x, ep.y + 12); ctx.lineTo(ep.x - 7 - swing, ep.y + 22);
  ctx.moveTo(ep.x, ep.y + 12); ctx.lineTo(ep.x + 7 + swing, ep.y + 22); ctx.stroke();
  ctx.fillStyle = '#ff0000'; ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('⚠', ep.x, ep.y - 25);
  ctx.restore();
}

function drawHintLine() {
  if (!state.showHint || state.hintAngle === null) return;
  const p = polarToXY(state.hintAngle, R * 0.60);
  ctx.beginPath(); ctx.setLineDash([8, 6]);
  ctx.moveTo(CX, CY); ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = '#ffff0066'; ctx.lineWidth = 2; ctx.stroke();
  ctx.setLineDash([]);
}

function draw(bulletProgress=null, enemyProgress=null) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const tc = getThemeColors();

  if (gameMode === 360) {
    const bg = ctx.createRadialGradient(CX, CY, 0, CX, CY, R);
    bg.addColorStop(0, tc.canvasBg1); bg.addColorStop(1, tc.canvasBg2);
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.fillStyle = bg; ctx.fill();
    drawProtractor360(tc);
  } else {
    drawProtractor180(tc);
  }

  drawHintLine();
  state.targets.forEach((t, i) => {
    if (enemyProgress !== null && state.enemyTarget && i === state.targets.indexOf(state.enemyTarget)) return;
    drawTarget(t, i);
  });
  if (bulletProgress !== null) {
    const special = state.targets[state.specialIdx];
    const p = polarToXY(special.angle, R * 0.60);
    drawBullet(p, bulletProgress);
  }
  if (enemyProgress !== null && state.enemyTarget) drawEnemyMoving(enemyProgress);
}

function animateBullet(callback) {
  let prog = 0;
  function step() { prog += 0.04; draw(Math.min(prog, 1), null); if (prog < 1) requestAnimationFrame(step); else callback(); }
  requestAnimationFrame(step);
}

function animateExplosion(callback) {
  let frame = 0;
  const special = state.targets[state.specialIdx];
  const p = polarToXY(special.angle, R * 0.60);
  const particles = Array.from({length: 20}, () => ({
    angle: Math.random() * Math.PI * 2,
    speed: Math.random() * 4.5 + 1.5,
    size: Math.random() * 6 + 2,
    hue: 20 + Math.random() * 50,
  }));
  function step() {
    draw(null, null);
    const alpha = 1 - frame / 26;
    const flashR = frame * 5.5 + 5;
    const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, flashR);
    grd.addColorStop(0, `rgba(255,255,200,${alpha * 0.95})`);
    grd.addColorStop(0.3, `rgba(255,160,0,${alpha * 0.8})`);
    grd.addColorStop(0.7, `rgba(255,50,0,${alpha * 0.5})`);
    grd.addColorStop(1, 'transparent');
    ctx.beginPath(); ctx.arc(p.x, p.y, flashR, 0, Math.PI * 2);
    ctx.fillStyle = grd; ctx.fill();

    particles.forEach(par => {
      const life = 1 - frame / 26;
      const px = p.x + Math.cos(par.angle) * par.speed * frame;
      const py = p.y + Math.sin(par.angle) * par.speed * frame;
      ctx.beginPath(); ctx.arc(px, py, par.size * life, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${par.hue},100%,60%,${life})`;
      ctx.fill();
    });

    if (frame > 3) {
      ctx.beginPath(); ctx.arc(p.x, p.y, frame * 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,210,50,${alpha * 0.45})`;
      ctx.lineWidth = 3; ctx.stroke();
    }
    frame++; if (frame < 30) requestAnimationFrame(step); else callback();
  }
  requestAnimationFrame(step);
}

function animateEnemy(callback) {
  let prog = 0;
  function step() { prog += 0.02; draw(null, Math.min(prog, 1)); if (prog < 1) requestAnimationFrame(step); else callback(); }
  requestAnimationFrame(step);
}

async function shoot(val) {
  if (state.shooting || state.targets.length === 0) return;

  document.querySelectorAll('.choice-btn').forEach(b => b.disabled = true);
  state.shooting = true;

  const special = state.targets[state.specialIdx];
  const diff = Math.abs(val - special.angle);
  const angDiff = gameMode === 360 ? Math.min(diff, 360 - diff) : diff;
  const hit = angDiff <= state.tolerance;

  document.querySelectorAll('.choice-btn').forEach(b => {
    const btnAngle = parseInt(b.dataset.angle);
    if (btnAngle === val) b.classList.add(hit ? 'correct' : 'wrong');
    if (!hit && btnAngle === special.angle) b.classList.add('correct');
  });

  // GitHub Pages'te sunucu olmadığı için puanı doğrudan tarayıcıda hesaplıyoruz.
  const data = {
    hit: hit,
    points: hit ? (100 + Math.max(0, Math.floor((state.tolerance - angDiff) / state.tolerance * 50)) + state.level * 20) : 0,
    diff: angDiff
  };

  if (hit) {
    // ÖNEMLİ DÜZELTME:
    // Yeni turu animasyon callback'ine bağlamıyoruz. Çünkü animasyon sırasında hata olursa
    // oyun yeşil butonda kalıyordu. Artık doğru cevap verildiği anda skor güncellenir
    // ve yeni tur kesin olarak zamanlanır.
    state.score += data.points;
    state.streak++;
    if (state.streak > 0 && state.streak % 3 === 0) {
      state.level = Math.min(state.level + 1, 5);
    }
    updateUI();

    const msg = currentLang === 'tr'
      ? `🎯 İSABET! +${data.points} puan! (${angDiff.toFixed(1)}° fark)`
      : `🎯 HIT! +${data.points} pts! (${angDiff.toFixed(1)}° off)`;
    showMessage(msg, true);

    // Animasyon çalışırsa göster, hata verirse oyunu durdurma.
    try {
      animateBullet(() => {
        try { animateExplosion(() => {}); }
        catch (err) { console.error('Patlama animasyonu hatası:', err); }
      });
    } catch (err) {
      console.error('Mermi animasyonu hatası:', err);
    }

    setTimeout(() => {
      state.shooting = false;
      newRound();
    }, 1200);
    return;
  }

  const wrongTargets = state.targets.filter((_, i) => i !== state.specialIdx);
  const wrong = wrongTargets.length > 0 ? wrongTargets.reduce((best, t) => {
    const d1raw = Math.abs(val - t.angle);
    const d2raw = Math.abs(val - best.angle);
    const d1 = gameMode === 360 ? Math.min(d1raw, 360 - d1raw) : d1raw;
    const d2 = gameMode === 360 ? Math.min(d2raw, 360 - d2raw) : d2raw;
    return d1 < d2 ? t : best;
  }, wrongTargets[0]) : null;

  state.enemyTarget = wrong;
  state.lives--;
  state.streak = 0;
  updateUI();

  const msg = currentLang === 'tr'
    ? `💥 KAÇIRDIN! Doğru açı: ${special.angle}° | Cevabın: ${val}° (${angDiff.toFixed(1)}° fark)`
    : `💥 MISSED! Correct: ${special.angle}° | Your answer: ${val}° (${angDiff.toFixed(1)}° off)`;
  showMessage(msg, false);

  if (state.lives <= 0) {
    draw();
    setTimeout(() => {
      const overMsg = currentLang === 'tr'
        ? `💀 OYUN BİTTİ! Final Puanı: ${state.score}`
        : `💀 GAME OVER! Final Score: ${state.score}`;
      showMessage(overMsg, false);
      setTimeout(() => {
        state.score = 0;
        state.level = 1;
        state.lives = 3;
        state.streak = 0;
        state.enemyTarget = null;
        state.shooting = false;
        updateUI();
        newRound();
      }, 3000);
    }, 500);
    return;
  }

  if (wrong) {
    try {
      animateEnemy(() => {
        state.enemyTarget = null;
        state.shooting = false;
        setTimeout(newRound, 800);
      });
    } catch (err) {
      console.error('Düşman animasyonu hatası:', err);
      state.enemyTarget = null;
      state.shooting = false;
      setTimeout(newRound, 800);
    }
  } else {
    state.enemyTarget = null;
    state.shooting = false;
    setTimeout(newRound, 800);
  }
}

function showMessage(msg, isHit) {
  const el = document.getElementById('message');
  el.textContent = msg; el.className = isHit ? 'msg-hit' : 'msg-miss';
}

function updateUI() {
  document.getElementById('score').textContent = state.score;
  document.getElementById('level').textContent = state.level;
  document.getElementById('lvl-num').textContent = state.level;
  const hearts = ['', '❤️', '❤️❤️', '❤️❤️❤️'];
  document.getElementById('lives').textContent = hearts[Math.max(0, state.lives)] || '💀';
  document.getElementById('streak').textContent = state.streak + (state.streak >= 3 ? ' 🔥🔥' : ' 🔥');
}

document.getElementById('hint-btn').addEventListener('click', () => {
  if (state.targets.length === 0 || state.shooting) return;
  const special = state.targets[state.specialIdx];
  let fakeAngle = special.angle + (Math.random() > 0.5 ? 30 : -30) * Math.random();
  if (gameMode === 180) fakeAngle = Math.max(5, Math.min(175, fakeAngle));
  else fakeAngle = ((fakeAngle % 360) + 360) % 360;
  state.showHint = true;
  state.hintAngle = Math.round(fakeAngle);
  if (Math.random() < 0.4) state.hintAngle = special.angle;
  state.score = Math.max(0, state.score - 5);
  updateUI(); draw();
  const msg = currentLang === 'tr'
    ? `💡 İpucu: Hedef ~${state.hintAngle}° civarında (5 puan harcandı)`
    : `💡 Hint: Target is ~${state.hintAngle}° (5 pts used)`;
  showMessage(msg, false);
});

document.getElementById('new-round-btn').addEventListener('click', () => {
  if (state.shooting) return; newRound();
});
