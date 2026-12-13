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

function drawParticles(time = 0) {
  context.clearRect(0, 0, width, height);
  const spacing = width < 640 ? 18 : 16;
  const waveCenter = height * 0.67;
  const amplitude = Math.min(68, height * 0.09);
  const speed = reducedMotion.matches ? 0 : time * 0.00012;
  const bands = width < 640 ? 8 : 11;

  for (let band = 0; band < bands; band += 1) {
    const bandOffset = (band - (bands - 1) / 2) * 13;
    const bandAlpha = 1 - Math.abs(band - (bands - 1) / 2) / (bands * 0.72);

    for (let x = -spacing; x <= width + spacing; x += spacing) {
      const normalized = x / Math.max(width, 1);
      const envelope = Math.sin(Math.PI * Math.max(0, Math.min(1, normalized)));
      const y = waveCenter
        + Math.sin(x * 0.009 + speed + band * 0.48) * amplitude * envelope
        + Math.sin(x * 0.0037 - speed * 0.72 + band) * 22
        + bandOffset;
      const shimmer = 0.46 + Math.sin(x * 0.018 + time * 0.00045 + band) * 0.22;
      const alpha = Math.max(0.025, bandAlpha * shimmer * 0.34 * envelope);
      const warmMix = (Math.sin(x * 0.004 + band) + 1) / 2;
      const radius = 0.55 + warmMix * 0.7;

      context.beginPath();
      context.fillStyle = warmMix > 0.55
        ? `rgba(222, 179, 124, ${alpha})`
        : `rgba(181, 119, 80, ${alpha})`;
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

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
