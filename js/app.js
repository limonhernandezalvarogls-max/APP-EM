const CFG = {
  app: 'Escuela Management Operations',
  logo: 'assets/logo.png',
  logoAlt: 'https://www.genspark.ai/api/files/s/RICobPQK'
};

const ROL_LABEL = { super_admin: 'Super Admin', admin_division: 'Admin División', usuario: 'Usuario', lectura: 'Lectura' };

const NAV = [
  { href: 'dashboard.html', icon: 'fa-gauge-high', label: 'Dashboard', roles: 'all' },
  { href: 'divisiones.html', icon: 'fa-sitemap', label: 'Divisiones', roles: 'all' },
  { href: 'agencias.html', icon: 'fa-store', label: 'Agencias', roles: 'all' },
  { href: 'gestiones.html', icon: 'fa-clipboard-list', label: 'Gestiones', roles: 'all' },
  { href: 'pendientes.html', icon: 'fa-list-check', label: 'Pendientes', roles: 'all' },
  { href: 'calendario.html', icon: 'fa-calendar-days', label: 'Calendario', roles: 'all' },
  { href: 'usuarios.html', icon: 'fa-users', label: 'Usuarios', roles: ['super_admin', 'admin_division'] },
  { href: 'reportes.html', icon: 'fa-chart-pie', label: 'Reportes', roles: 'all' },
  { href: 'configuracion.html', icon: 'fa-folder-open', label: 'Documentación', roles: 'all' }
];

const ESTADOS = ['abierta', 'en_proceso', 'pendiente', 'resuelta', 'cerrada'];
const ESTADOS_P = ['pendiente', 'en_proceso', 'completado', 'bloqueado'];
const TIPOS = ['incidencia', 'tarea', 'auditoria', 'visita', 'proyecto', 'mejora'];
const PRIORIDADES = ['baja', 'media', 'alta', 'critica'];
const ESTADO_LABEL = {
  abierta: 'Abierta', en_proceso: 'En proceso', pendiente: 'Pendiente', resuelta: 'Resuelta',
  cerrada: 'Cerrada', completado: 'Completado', bloqueado: 'Bloqueado',
  activa: 'Activa', inactiva: 'Inactiva', en_apertura: 'En apertura'
};
const TIPO_ICON = {
  incidencia: 'fa-triangle-exclamation', tarea: 'fa-list-check', auditoria: 'fa-clipboard-check',
  visita: 'fa-location-dot', proyecto: 'fa-diagram-project', mejora: 'fa-arrow-trend-up',
  reunion: 'fa-people-group', formacion: 'fa-graduation-cap'
};

const STATE = { user: null, perfil: null, divisiones: [], agencias: [], usuarios: [] };

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const cap = v => String(v || '').replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());

const rol = () => (STATE.perfil && STATE.perfil.rol) || 'lectura';
const isSuper = () => rol() === 'super_admin';
const isAdmin = () => ['super_admin', 'admin_division'].includes(rol());
const canWrite = () => ['super_admin', 'admin_division', 'usuario'].includes(rol());
const miDivision = () => (STATE.perfil && STATE.perfil.division_id) || null;

const fmt = {
  date: v => v ? new Date(v).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—',
  dt: v => v ? new Date(v).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—',
  money: v => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Number(v || 0)),
  num: v => new Intl.NumberFormat('es-ES').format(Number(v || 0)),
  input: v => v ? new Date(v).toISOString().slice(0, 10) : '',
  dtInput: v => {
    const d = v ? new Date(v) : new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  },
  expires: v => {
    if (!v) return { txt: 'Sin límite', cls: 'st-cerrada' };
    const d = Math.ceil((new Date(v) - new Date(new Date().toDateString())) / 86400000);
    if (d < 0) return { txt: `Vencida ${Math.abs(d)}d`, cls: 'st-bloqueado' };
    if (d === 0) return { txt: 'Hoy', cls: 'st-pendiente' };
    return { txt: `${d}d`, cls: d <= 3 ? 'st-en_proceso' : 'st-cerrada' };
  }
};

const badge = e => `<span class="badge-soft st-${esc(e)}">${esc(ESTADO_LABEL[e] || cap(e))}</span>`;
const prioBadge = p => `<span class="prio p-${esc(p)}"><i class="fa-solid fa-circle"></i>${esc(cap(p))}</span>`;
const initials = n => String(n || 'U').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();

const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2600, timerProgressBar: true });
const toast = (msg, icon = 'success') => Toast.fire({ icon, title: msg });
const toastErr = e => Toast.fire({ icon: 'error', title: (e && e.message) || 'Se ha producido un error' });

const confirmar = async (txt = '¿Deseas continuar?') => {
  const r = await Swal.fire({
    icon: 'warning', title: 'Confirmar acción', text: txt,
    showCancelButton: true, confirmButtonText: 'Sí, continuar', cancelButtonText: 'Cancelar',
    confirmButtonColor: '#061AB1', cancelButtonColor: '#6B7699'
  });
  return r.isConfirmed;
};

let loadingEl = null;
const loading = on => {
  if (on) {
    if (loadingEl) return;
    loadingEl = document.createElement('div');
    loadingEl.className = 'loading';
    loadingEl.innerHTML = '<div class="sp"></div>';
    document.body.appendChild(loadingEl);
  } else if (loadingEl) { loadingEl.remove(); loadingEl = null; }
};

function fillSelect(sel, items, opt = {}) {
  const s = typeof sel === 'string' ? $(sel) : sel;
  if (!s) return;
  const value = opt.value || 'id';
  const label = opt.label || 'nombre';
  const ph = opt.placeholder === undefined ? 'Todas' : opt.placeholder;
  const prev = s.value;
  s.innerHTML = (ph ? `<option value="">${esc(ph)}</option>` : '') +
    items.map(i => `<option value="${esc(i[value])}">${esc(i[label])}</option>`).join('');
  if (prev && Array.from(s.options).some(o => o.value === prev)) s.value = prev;
}

const optsOf = list => list.map(v => ({ id: v, nombre: cap(v) }));

function emptyRow(cols, txt = 'Sin registros para los filtros seleccionados') {
  return `<tr><td colspan="${cols}"><div class="table-empty"><i class="fa-regular fa-folder-open"></i>${esc(txt)}</div></td></tr>`;
}

async function loadCatalogos(force = false) {
  if (!force && STATE.divisiones.length) return;
  try { STATE.divisiones = await DB.divisiones(); } catch (e) { STATE.divisiones = []; }
  try { STATE.agencias = await DB.agencias(); } catch (e) { STATE.agencias = []; }
  try { STATE.usuarios = await DB.usuarios(); } catch (e) { STATE.usuarios = []; }
}

async function initPage(active) {
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { location.replace('login.html'); return null; }
    STATE.user = session.user;
    let perfil = await DB.perfil(session.user.id);
    if (!perfil) {
      perfil = {
        id: session.user.id, email: session.user.email,
        nombre: (session.user.email || '').split('@')[0], apellidos: '',
        rol: 'usuario', division_id: null
      };
    }
    STATE.perfil = perfil;
    await loadCatalogos(true);
    renderShell(active);
    loadNotifs();
    return perfil;
  } catch (e) {
    console.error(e);
    toastErr(e);
    return null;
  }
}

function renderShell(active) {
  if ($('#sidebar')) return;
  const item = NAV.find(n => n.href === active) || NAV[0];
  document.title = `${item.label} · ${CFG.app}`;
  const p = STATE.perfil || {};
  const div = p.divisiones ? p.divisiones.nombre : (STATE.divisiones.find(d => d.id === p.division_id) || {}).nombre;
  const navItems = NAV.filter(n => n.roles === 'all' || n.roles.includes(rol()));

  const html = `
  <div class="overlay" id="overlay"></div>
  <aside class="sidebar" id="sidebar">
    <div class="sb-brand">
      <img src="${CFG.logo}" alt="Escuela Management" onerror="this.onerror=null;this.src='${CFG.logoAlt}'">
    </div>
    <div class="sb-scroll">
      <p class="sb-label">Operaciones</p>
      <nav class="sb-nav">
        ${navItems.map(n => `<a href="${n.href}" class="${n.href === active ? 'active' : ''}"><i class="fa-solid ${n.icon}"></i><span>${n.label}</span></a>`).join('')}
      </nav>
    </div>
    <div class="sb-foot">
      <div class="sb-user">
        <div class="avatar">${esc(initials(p.nombre + ' ' + (p.apellidos || '')))}</div>
        <div class="sb-user-info">
          <span>${esc((p.nombre || '') + ' ' + (p.apellidos || ''))}</span>
          <small>${esc(ROL_LABEL[p.rol] || 'Usuario')}</small>
        </div>
      </div>
      <button class="btn btn-sm w-100" style="background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25)" onclick="logout()">
        <i class="fa-solid fa-arrow-right-from-bracket me-2"></i>Cerrar sesión
      </button>
    </div>
  </aside>
  <header class="topbar">
    <button class="icon-btn d-lg-none" id="menuBtn" aria-label="Menú"><i class="fa-solid fa-bars"></i></button>
    <div>
      <h1 class="topbar-title">${esc(item.label)}</h1>
      <p class="topbar-sub">${esc(div || 'Todas las divisiones')} · ${new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </div>
    <div class="topbar-actions">
      <span class="pill d-none d-md-inline-flex"><i class="fa-solid fa-circle me-1" style="font-size:7px"></i>${esc(ROL_LABEL[p.rol] || 'Usuario')}</span>
      <div class="dropdown">
        <button class="icon-btn" data-bs-toggle="dropdown" aria-label="Notificaciones">
          <i class="fa-regular fa-bell"></i><span class="dot" id="notifDot" hidden></span>
        </button>
        <div class="dropdown-menu dropdown-menu-end notif-menu" id="notifList">
          <p class="empty-sm">Cargando…</p>
        </div>
      </div>
      <div class="dropdown">
        <button class="icon-btn" data-bs-toggle="dropdown" aria-label="Cuenta"><span class="avatar" style="width:26px;height:26px;font-size:11px">${esc(initials(p.nombre))}</span></button>
        <div class="dropdown-menu dropdown-menu-end">
          <div class="px-3 py-2">
            <div class="fw-bold small">${esc((p.nombre || '') + ' ' + (p.apellidos || ''))}</div>
            <div class="text-muted" style="font-size:11.5px">${esc(p.email || '')}</div>
          </div>
          <hr class="dropdown-divider">
          <a class="dropdown-item" href="configuracion.html"><i class="fa-solid fa-user-gear me-2"></i>Mi perfil</a>
          <a class="dropdown-item" href="reportes.html"><i class="fa-solid fa-chart-pie me-2"></i>Reportes</a>
          <hr class="dropdown-divider">
          <button class="dropdown-item text-danger" onclick="logout()"><i class="fa-solid fa-arrow-right-from-bracket me-2"></i>Cerrar sesión</button>
        </div>
      </div>
    </div>
  </header>`;

  document.body.insertAdjacentHTML('afterbegin', html);

  const btn = $('#menuBtn');
  if (btn) btn.addEventListener('click', () => {
    $('#sidebar').classList.add('open');
    $('#overlay').classList.add('show');
  });
  $('#overlay').addEventListener('click', () => {
    $('#sidebar').classList.remove('open');
    $('#overlay').classList.remove('show');
  });
}

async function loadNotifs() {
  const box = $('#notifList');
  if (!box) return;
  try {
    const data = await DB.notificaciones();
    if (!data.length) { box.innerHTML = '<p class="empty-sm">Sin notificaciones</p>'; return; }
    box.innerHTML = data.map(n => `
      <a class="notif-item ${n.leida ? '' : 'unread'}" href="${esc(n.url || '#')}" data-nid="${n.id}">
        <strong>${esc(n.titulo)}</strong>
        <span>${esc(n.mensaje || '')}</span>
        <small>${fmt.dt(n.created_at)}</small>
      </a>`).join('');
    const unread = data.filter(n => !n.leida).length;
    const dot = $('#notifDot');
    if (dot) dot.hidden = unread === 0;
    box.querySelectorAll('[data-nid]').forEach(a => a.addEventListener('click', async () => {
      try { await sb.from('notificaciones').update({ leida: true }).eq('id', a.dataset.nid); } catch (e) { }
    }));
  } catch (e) {
    box.innerHTML = '<p class="empty-sm">No disponible</p>';
  }
}

async function logout() {
  try { await DB.logout(); } catch (e) { }
  location.replace('login.html');
}

function bindForm(id, handler) {
  const f = $(id);
  if (!f) return;
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const btn = $('button[type="submit"]', f);
    if (btn) btn.disabled = true;
    try { await handler(ev); } catch (e) { toastErr(e); }
    if (btn) btn.disabled = false;
  });
}

function closeModal(id) {
  const el = $(id);
  const m = el && bootstrap.Modal.getInstance(el);
  if (m) m.hide();
}
