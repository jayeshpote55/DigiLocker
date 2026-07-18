/* Handles login.html and register.html forms */

document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, skip straight to dashboard
  if (localStorage.getItem('sv_token')) {
    window.location.href = '/dashboard.html';
    return;
  }

  const toggleBtn = document.getElementById('toggle-password');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const input = document.getElementById('password');
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  }

  const registerForm = document.getElementById('register-form');
  if (registerForm) setupRegisterForm(registerForm);

  const loginForm = document.getElementById('login-form');
  if (loginForm) setupLoginForm(loginForm);
});

function showFieldError(fieldId, show) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  field.classList.toggle('has-error', show);
}

function setupRegisterForm(form) {
  const passwordInput = document.getElementById('password');
  const meter = document.getElementById('strength-meter');
  const hint = document.getElementById('strength-hint');

  passwordInput.addEventListener('input', () => {
    const val = passwordInput.value;
    let score = 0;
    if (val.length >= 8) score++;
    if (/\d/.test(val) && /[a-zA-Z]/.test(val)) score++;
    if (val.length >= 12 || /[^a-zA-Z0-9]/.test(val)) score++;

    meter.classList.remove('weak', 'fair', 'strong');
    if (val.length === 0) {
      hint.textContent = 'Use 8+ characters with a number.';
    } else if (score <= 1) {
      meter.classList.add('weak');
      hint.textContent = 'Weak — add a number and more length.';
    } else if (score === 2) {
      meter.classList.add('fair');
      hint.textContent = 'Fair — a symbol or extra length helps.';
    } else {
      meter.classList.add('strong');
      hint.textContent = 'Strong password.';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fullName = document.getElementById('fullName').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;

    let valid = true;
    showFieldError('field-fullName', false);
    showFieldError('field-email', false);
    showFieldError('field-password', false);

    if (!fullName) {
      showFieldError('field-fullName', true);
      valid = false;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      showFieldError('field-email', true);
      valid = false;
    }
    if (password.length < 8 || !/\d/.test(password)) {
      showFieldError('field-password', true);
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById('submit-btn');
    btn.disabled = true;
    btn.textContent = 'Creating your vault…';

    try {
      const data = await API.post('/auth/register', { fullName, email, phone, password });
      saveSession(data.token, data.user);
      toast('Vault created. Welcome in!', 'success');
      window.location.href = '/dashboard.html';
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Create my vault';
    }
  });
}

function setupLoginForm(form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    let valid = true;
    showFieldError('field-email', false);
    showFieldError('field-password', false);

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      showFieldError('field-email', true);
      valid = false;
    }
    if (!password) {
      showFieldError('field-password', true);
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById('submit-btn');
    btn.disabled = true;
    btn.textContent = 'Logging in…';

    try {
      const data = await API.post('/auth/login', { email, password });
      saveSession(data.token, data.user);
      toast(`Welcome back, ${data.user.fullName.split(' ')[0]}.`, 'success');
      window.location.href = '/dashboard.html';
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Log in';
    }
  });
}
