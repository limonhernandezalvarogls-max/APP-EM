document.addEventListener('DOMContentLoaded', async () => {
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  const { data: { session } } = await sb.auth.getSession();
  if (session) { location.replace('dashboard.html'); return; }

  const pass = document.getElementById('password');
  const toggle = document.getElementById('togglePass');
  if (toggle) toggle.addEventListener('click', () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    toggle.innerHTML = `<i class="fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}"></i>`;
  });

  const forgot = document.getElementById('forgot');
  if (forgot) forgot.addEventListener('click', async () => {
    const { value: email } = await Swal.fire({
      title: 'Recuperar contraseña',
      input: 'email',
      inputLabel: 'Introduce tu correo corporativo',
      inputPlaceholder: 'nombre@escuelamanagement.es',
      showCancelButton: true,
      confirmButtonText: 'Enviar enlace',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#061AB1',
      cancelButtonColor: '#6B7699'
    });
    if (!email) return;
    try {
      await DB.reset(email);
      Swal.fire({ icon: 'success', title: 'Correo enviado', text: 'Revisa tu bandeja para restablecer la contraseña.', confirmButtonColor: '#061AB1' });
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'No se pudo enviar', text: e.message, confirmButtonColor: '#061AB1' });
    }
  });

  const form = document.getElementById('formLogin');
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = pass.value;
    if (!email || !password) {
      Swal.fire({ icon: 'warning', title: 'Datos incompletos', text: 'Introduce correo y contraseña.', confirmButtonColor: '#061AB1' });
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Validando…';
    try {
      await DB.login(email, password);
      location.replace('dashboard.html');
    } catch (e) {
      Swal.fire({
        icon: 'error',
        title: 'Acceso denegado',
        text: e.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : e.message,
        confirmButtonColor: '#061AB1'
      });
      btn.disabled = false;
      btn.innerHTML = original;
    }
  });
});
