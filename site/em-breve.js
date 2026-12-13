const brandTrigger = document.querySelector('#brandTrigger');
const accessDialog = document.querySelector('#accessDialog');
const accessForm = document.querySelector('#accessForm');
const passwordInput = document.querySelector('#prelaunchPassword');
const passwordToggle = document.querySelector('#passwordToggle');
const accessSubmit = document.querySelector('#accessSubmit');
const accessCancel = document.querySelector('#accessCancel');
const dialogClose = document.querySelector('#dialogClose');
const authStatus = document.querySelector('#authStatus');

const clickWindowMs = 1300;
let logoClicks = [];

function setStatus(message, type = 'error') {
  authStatus.textContent = message;
  authStatus.classList.toggle('is-success', type === 'success');
}

function resetFormState() {
  accessForm.reset();
  passwordInput.type = 'password';
  passwordToggle.setAttribute('aria-pressed', 'false');
  passwordToggle.setAttribute('aria-label', 'Mostrar senha');
  setStatus('');
  accessSubmit.disabled = false;
  accessSubmit.classList.remove('is-loading');
  accessSubmit.querySelector('.submit-label').textContent = 'Acessar ambiente';
}

function openAccessDialog() {
  logoClicks = [];
  resetFormState();
  accessDialog.showModal();
  requestAnimationFrame(() => passwordInput.focus());
}

function closeAccessDialog() {
  accessDialog.close();
  resetFormState();
  brandTrigger.focus({ preventScroll: true });
}

brandTrigger.addEventListener('click', () => {
  const now = Date.now();
  logoClicks = logoClicks.filter((clickedAt) => now - clickedAt <= clickWindowMs);
  logoClicks.push(now);

  if (logoClicks.length >= 3) {
    openAccessDialog();
  }
});

passwordToggle.addEventListener('click', () => {
  const showPassword = passwordInput.type === 'password';
  passwordInput.type = showPassword ? 'text' : 'password';
  passwordToggle.setAttribute('aria-pressed', String(showPassword));
  passwordToggle.setAttribute('aria-label', showPassword ? 'Ocultar senha' : 'Mostrar senha');
  passwordInput.focus({ preventScroll: true });
});

accessCancel.addEventListener('click', closeAccessDialog);
dialogClose.addEventListener('click', closeAccessDialog);

accessDialog.addEventListener('click', (event) => {
  if (event.target === accessDialog) {
    closeAccessDialog();
  }
});

accessDialog.addEventListener('close', () => {
  if (document.activeElement !== brandTrigger) {
    resetFormState();
  }
});

accessForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('');

  if (!passwordInput.value) {
    setStatus('Informe a senha de acesso.');
    passwordInput.focus();
    return;
  }

  accessSubmit.disabled = true;
  accessSubmit.classList.add('is-loading');
  accessSubmit.querySelector('.submit-label').textContent = 'Validando acesso';

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch('/api/prelaunch-login', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: passwordInput.value }),
      signal: controller.signal,
    });

    const result = await response.json().catch(() => ({}));

    if (response.ok) {
      setStatus('Acesso autorizado. Abrindo ambiente…', 'success');
      window.location.replace('/');
      return;
    }

    if (response.status === 429) {
      const retrySeconds = Number(result.retryAfter || response.headers.get('Retry-After') || 60);
      const retryMinutes = Math.max(1, Math.ceil(retrySeconds / 60));
      setStatus(`Muitas tentativas. Tente novamente em ${retryMinutes} min.`);
    } else if (response.status === 503) {
      setStatus('O acesso privado está temporariamente indisponível.');
    } else {
      setStatus('Senha incorreta. Verifique e tente novamente.');
    }

    passwordInput.select();
  } catch (error) {
    setStatus(error.name === 'AbortError' ? 'A validação demorou demais. Tente novamente.' : 'Não foi possível conectar. Tente novamente.');
  } finally {
    window.clearTimeout(timeout);
    accessSubmit.disabled = false;
    accessSubmit.classList.remove('is-loading');
    accessSubmit.querySelector('.submit-label').textContent = 'Acessar ambiente';
  }
});

const canvas = document.querySelector('#particleField');
const context = canvas.getContext('2d', { alpha: true });
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let animationFrame = 0;
let width = 0;
let height = 0;
let pixelRatio = 1;

document.querySelectorAll('.access-card button').forEach((button) => {
  let glowFrame = 0;
  let glowX = 50;
  let glowY = 50;

  button.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = button.getBoundingClientRect();
    glowX = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
    glowY = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100));

    if (!glowFrame) {
      glowFrame = window.requestAnimationFrame(() => {
        button.style.setProperty('--glow-x', `${glowX}%`);
        button.style.setProperty('--glow-y', `${glowY}%`);
        glowFrame = 0;
      });
    }
  });

  button.addEventListener('pointerleave', () => {
    window.cancelAnimationFrame(glowFrame);
    glowFrame = 0;
    button.style.removeProperty('--glow-x');
    button.style.removeProperty('--glow-y');
  });
});

function resizeCanvas() {
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function drawRibbon({ start, end, curve, direction, spread, phase, bands, columns, time }) {
  const flow = reducedMotion.matches ? 0 : time * 0.000018;
  const waveMotion = reducedMotion.matches ? 0 : time * 0.00105;
  const shimmerMotion = reducedMotion.matches ? 0 : time * 0.0021;

  for (let band = 0; band < bands; band += 1) {
    const bandPosition = bands === 1 ? 0 : band / (bands - 1);
    const bandOffset = (bandPosition - 0.5) * (width < 640 ? spread * 0.72 : spread);
    const bandFade = Math.pow(Math.sin(Math.PI * (0.04 + bandPosition * 0.92)), 0.55);

    for (let column = 0; column < columns; column += 1) {
      const baseProgress = columns === 1 ? 0 : column / (columns - 1);
      const progress = (baseProgress + flow + band * 0.0018) % 1;
      const edgeFade = Math.pow(Math.sin(Math.PI * progress), 0.48);
      const bend = Math.sin(progress * Math.PI);
      const drift = Math.sin(progress * 10 + band * 0.48 + waveMotion + phase);
      const crossDrift = Math.cos(progress * 6.5 - band * 0.31 - waveMotion * 0.72 + phase);
      const shimmer = 0.72 + Math.sin(progress * 22 - shimmerMotion + band * 0.83 + phase) * 0.28;

      const x = width * (start.x + (end.x - start.x) * progress)
        + direction.x * bandOffset
        + bend * curve.x
        + drift * 5.5
        + crossDrift * 2.2;
      const y = height * (start.y + (end.y - start.y) * progress)
        + direction.y * bandOffset
        + bend * curve.y
        + drift * 7.5
        + crossDrift * 2.8;
      const alpha = Math.max(0, edgeFade * bandFade * shimmer * 0.78);
      const warmMix = (Math.sin(progress * 11 + band * 0.52 + phase) + 1) / 2;
      const highlight = (column + band * 3) % 23 === 0 ? 0.32 : 0;
      const radius = 0.58 + warmMix * 0.72 + highlight;

      context.beginPath();
      context.fillStyle = warmMix > 0.5
        ? `rgba(236, 190, 138, ${alpha})`
        : `rgba(196, 119, 75, ${alpha * 0.92})`;
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function drawTopField(time, compact) {
  const rows = compact ? 23 : 32;
  const columns = compact ? 58 : 82;
  const startX = compact ? 0.48 : 0.53;
  const fieldWidth = compact ? 0.68 : 0.59;
  const waveMotion = reducedMotion.matches ? 0 : time * 0.001;
  const shimmerMotion = reducedMotion.matches ? 0 : time * 0.002;

  for (let row = 0; row < rows; row += 1) {
    const rowProgress = rows === 1 ? 0 : row / (rows - 1);
    const innerEdgeFade = rowProgress > 0.76
      ? Math.pow((1 - rowProgress) / 0.24, 0.58)
      : 1;

    for (let column = 0; column < columns; column += 1) {
      const baseProgress = columns === 1 ? 0 : column / (columns - 1);
      const localMotion = reducedMotion.matches
        ? 0
        : Math.sin(time * 0.00022 + row * 0.16) * 0.0035;
      const progress = Math.max(0, Math.min(1, baseProgress + localMotion));
      const shallowInset = Math.sin(Math.PI * progress);
      const innerEdge = height * (
        -0.04
        + Math.pow(progress, 1.48) * (compact ? 0.51 : 0.49)
        - shallowInset * (compact ? 0.025 : 0.035)
      );
      const outerEdge = -height * 0.09;
      const wave = Math.sin(progress * 11.5 + row * 0.46 + waveMotion);
      const crossWave = Math.cos(progress * 6.8 - row * 0.28 - waveMotion * 0.7);
      const shimmer = 0.72 + Math.sin(progress * 23 - shimmerMotion + row * 0.81) * 0.28;
      const fieldFade = Math.min(1, Math.max(0, (progress - 0.04) / 0.16));
      const topPresence = 0.68 + Math.sin(Math.PI * Math.min(1, rowProgress * 1.35)) * 0.32;

      const x = width * (startX + fieldWidth * progress)
        - rowProgress * (compact ? 15 : 30)
        + wave * 3.6
        + crossWave * 1.8;
      const y = outerEdge + (innerEdge - outerEdge) * rowProgress
        + wave * (compact ? 4.2 : 6.2)
        + crossWave * 2.2;
      const alpha = Math.max(0, innerEdgeFade * shimmer * topPresence * fieldFade * 0.78);
      const warmMix = (Math.sin(progress * 12 + row * 0.54 + 0.7) + 1) / 2;
      const highlight = (column + row * 3) % 29 === 0 ? 0.34 : 0;
      const radius = 0.52 + warmMix * 0.7 + highlight;

      context.beginPath();
      context.fillStyle = warmMix > 0.48
        ? `rgba(236, 190, 138, ${alpha})`
        : `rgba(196, 119, 75, ${alpha * 0.9})`;
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function drawParticles(time = 0) {
  context.clearRect(0, 0, width, height);
  const compact = width < 640;

  drawTopField(time, compact);

  drawRibbon({
    start: { x: compact ? -0.36 : -0.2, y: compact ? 0.48 : 0.43 },
    end: compact ? { x: 0.68, y: 1.2 } : { x: 0.47, y: 1.18 },
    curve: compact ? { x: 46, y: 26 } : { x: 94, y: 38 },
    direction: { x: 0.56, y: -0.48 },
    spread: compact ? 320 : 450,
    phase: 3.1,
    bands: compact ? 21 : 30,
    columns: compact ? 66 : 94,
    time,
  });

  if (!reducedMotion.matches && !document.hidden) {
    animationFrame = window.requestAnimationFrame(drawParticles);
  }
}

function restartParticles() {
  window.cancelAnimationFrame(animationFrame);
  resizeCanvas();
  drawParticles(performance.now());
}

window.addEventListener('resize', restartParticles, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.cancelAnimationFrame(animationFrame);
  } else {
    restartParticles();
  }
});
reducedMotion.addEventListener('change', restartParticles);
restartParticles();
