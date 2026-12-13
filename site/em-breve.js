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
        ? `rgba(226, 184, 132, ${alpha})`
        : `rgba(178, 112, 74, ${alpha * 0.9})`;
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function drawParticles(time = 0) {
  context.clearRect(0, 0, width, height);
  const compact = width < 640;

  drawRibbon({
    start: compact ? { x: 0.26, y: -0.16 } : { x: 0.47, y: -0.15 },
    end: { x: compact ? 1.27 : 1.14, y: compact ? 0.52 : 0.54 },
    curve: compact ? { x: -42, y: -26 } : { x: -92, y: -44 },
    direction: { x: -0.55, y: 0.48 },
    spread: compact ? 310 : 430,
    phase: 0.7,
    bands: compact ? 20 : 29,
    columns: compact ? 64 : 92,
    time,
  });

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

