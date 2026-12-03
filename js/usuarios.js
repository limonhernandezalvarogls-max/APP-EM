let USR = [];
let FQ = '', FROL = '';

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('usuarios.html');
  if (!p) return;
  if (!isAdmin()) { location.replace('dashboard.html'); return; }

  fillSelect('#u_division', STATE.divisiones, { placeholder: 'Sin división' });
  fillSelect('#e_division', STATE.divisiones, { placeholder: 'Sin división' });
  if (!isSuper()) {
    const op = document.querySelector('#u_rol option[value="super_admin"]');
    if (op) op.remove();
    const op2 = document.querySelector('#e_rol option[value="super_admin"]');
    if (op2) op2.remove();
    document.getElementById('u_division').value = miDivision() || '';
  }

  document.getElementById('btnNuevo').addEventListener('click', () => {
    document.getElementById('formUsuario').reset();
    document.getElementById('u_password').value = 'Escuela2026!';
    if (miDivision()) document.getElementById('u_division').value = miDivision();
    new bootstrap.Modal(document.getElementById('modalUsuario')).show();
  });
  document.getElementById('q').addEventListener('input', e => { FQ = e.target.value.toLowerCase(); render(); });
  document.getElementById('fRol').addEventListener('change', e => { FROL = e.target.value; render(); });
  bindForm('#formUsuario', crear);
  bindForm('#formEditar', editar);

  cargar();
});

async function cargar() {
  loading(true);
  try {
    USR = await DB.usuarios();
    render();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

function render() {
  const list = USR.filter(u => {
    const d = u.divisiones ? u.divisiones.nombre : '';
    const t = [u.nombre, u.apellidos, u.email, d].join(' ').toLowerCase();
    return (!FQ || t.includes(FQ)) && (!FROL || u.rol === FROL);
  });

  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="k-ico k-blue"><i class="fa-solid fa-users"></i></div><div class="k-val">${USR.length}</div><div class="k-lab">Usuarios</div></div>
    <div class="kpi"><div class="k-ico k-blue2"><i class="fa-solid fa-user-shield"></i></div><div class="k-val">${USR.filter(u => u.rol === 'super_admin').length}</div><div class="k-lab">Super Admin</div></div>
    <div class="kpi"><div class="k-ico k-orange"><i class="fa-solid fa-user-tie"></i></div><div class="k-val">${USR.filter(u => u.rol === 'admin_division').length}</div><div class="k-lab">Admin División</div></div>
    <div class="kpi"><div class="k-ico k-green"><i class="fa-solid fa-user-check"></i></div><div class="k-val">${USR.filter(u => u.activo).length}</div><div class="k-lab">Activos</div></div>`;

  document.getElementById('tbody').innerHTML = list.map(u => `
    <tr>
      <td>
        <div class="d-flex align-items-center gap-2">
          <span class="avatar" style="width:32px;height:32px;font-size:11.5px">${esc(initials(u.nombre + ' ' + (u.apellidos || '')))}</span>
          <div><div class="t-title">${esc((u.nombre || '') + ' ' + (u.apellidos || ''))}</div><div class="t-sub">${esc(u.telefono || '—')}</div></div>
        </div>
      </td>
      <td>${esc(u.email || '—')}</td>
      <td><span class="chip">${esc(ROL_LABEL[u.rol] || u.rol)}</span></td>
      <td>${esc(u.divisiones ? u.divisiones.nombre : '—')}</td>
      <td>${u.activo ? '<span class="badge-soft st-activa">Activo</span>' : '<span class="badge-soft st-inactiva">Inactivo</span>'}</td>
      <td class="text-end">
        <button class="btn btn-ghost btn-sm" onclick="abrirEditar('${u.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>
      </td>
    </tr>`).join('') || emptyRow(6);
}

async function crear() {
  const email = document.getElementById('u_email').value.trim();
  const password = document.getElementById('u_password').value;
  const nombre = document.getElementById('u_nombre').value.trim();
  const apellidos = document.getElementById('u_apellidos').value.trim();
  const rolv = document.getElementById('u_rol').value;
  const division_id = document.getElementById('u_division').value || null;

  loading(true);
  try {
    const { data: { session: adminSession } } = await sb.auth.getSession();
    const res = await sb.auth.signUp({
      email, password,
      options: { data: { nombre, apellidos, rol: rolv, division_id: division_id || '' } }
    });
    if (res.error) throw res.error;
    if (adminSession) {
      await sb.auth.setSession({ access_token: adminSession.access_token, refresh_token: adminSession.refresh_token });
    }
    try {
      await sb.from('profiles').update({ rol: rolv, division_id, nombre, apellidos }).eq('email', email);
    } catch (e) { }
    closeModal('#modalUsuario');
    await Swal.fire({
      icon: 'success',
      title: 'Usuario creado',
      html: `<p class="mb-1">${esc(email)}</p><small class="text-muted">Si la confirmación por email está activa, el usuario deberá confirmar su cuenta antes de acceder.</small>`,
      confirmButtonColor: '#061AB1'
    });
    await loadCatalogos(true);
    await cargar();
  } catch (e) {
    toastErr(e.message && e.message.includes('already') ? new Error('Ese email ya está registrado') : e);
  } finally { loading(false); }
}

function abrirEditar(id) {
  const u = USR.find(x => x.id === id);
  if (!u) return;
  if (!isSuper() && u.rol === 'super_admin') { toast('Solo un Super Admin puede editar este usuario', 'warning'); return; }
  document.getElementById('e_id').value = u.id;
  document.getElementById('e_nombre').value = u.nombre || '';
  document.getElementById('e_apellidos').value = u.apellidos || '';
  document.getElementById('e_rol').value = u.rol || 'usuario';
  document.getElementById('e_division').value = u.division_id || '';
  document.getElementById('e_activo').checked = !!u.activo;
  new bootstrap.Modal(document.getElementById('modalEditar')).show();
}

async function editar() {
  const id = document.getElementById('e_id').value;
  const payload = {
    nombre: document.getElementById('e_nombre').value.trim(),
    apellidos: document.getElementById('e_apellidos').value.trim(),
    rol: document.getElementById('e_rol').value,
    division_id: document.getElementById('e_division').value || null,
    activo: document.getElementById('e_activo').checked
  };
  loading(true);
  try {
    await sb.from('profiles').update(payload).eq('id', id).then(ok);
    closeModal('#modalEditar');
    toast('Usuario actualizado');
    await loadCatalogos(true);
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}
