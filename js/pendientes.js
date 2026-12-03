let PEN = [];
const F = { q: '', division: '', prioridad: '' };
let dragId = null;

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('pendientes.html');
  if (!p) return;

  fillSelect('#fDivision', STATE.divisiones, { placeholder: 'Todas las divisiones' });
  fillSelect('#fPrioridad', optsOf(PRIORIDADES), { placeholder: 'Todas' });
  fillSelect('#p_estado', optsOf(ESTADOS_P), { placeholder: null });
  fillSelect('#p_prioridad', optsOf(PRIORIDADES), { placeholder: null });
  fillSelect('#p_division', STATE.divisiones, { placeholder: 'Selecciona división' });
  fillSelect('#p_asignado', STATE.usuarios, { value: 'id', label: 'nombre', placeholder: 'Sin asignar' });

  if (!canWrite()) document.getElementById('btnNueva').hidden = true;
  document.getElementById('btnNueva').addEventListener('click', () => abrir(null));
  document.getElementById('q').addEventListener('input', e => { F.q = e.target.value.toLowerCase(); render(); });
  document.getElementById('fDivision').addEventListener('change', e => { F.division = e.target.value; render(); });
  document.getElementById('fPrioridad').addEventListener('change', e => { F.prioridad = e.target.value; render(); });
  bindForm('#formPendiente', guardar);

  cargarGestionesSelect();
  cargar();
});

async function cargarGestionesSelect() {
  try {
    const g = await DB.gestiones();
    fillSelect('#p_gestion', g.map(x => ({ id: x.id, nombre: (x.codigo || '') + ' · ' + x.titulo })), { placeholder: 'Sin gestión' });
  } catch (e) { }
}

async function cargar() {
  loading(true);
  try {
    PEN = await DB.pendientes();
    render();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

function render() {
  const list = PEN.filter(x => {
    const t = [x.titulo, x.descripcion].join(' ').toLowerCase();
    return (!F.q || t.includes(F.q)) && (!F.division || x.division_id === F.division) && (!F.prioridad || x.prioridad === F.prioridad);
  });

  const hoy = new Date(new Date().toDateString());
  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="k-ico k-blue"><i class="fa-solid fa-list-check"></i></div><div class="k-val">${PEN.length}</div><div class="k-lab">Pendientes totales</div></div>
    <div class="kpi"><div class="k-ico k-yellow"><i class="fa-solid fa-hourglass-half"></i></div><div class="k-val">${PEN.filter(x => x.estado === 'pendiente').length}</div><div class="k-lab">Sin iniciar</div></div>
    <div class="kpi"><div class="k-ico k-orange"><i class="fa-solid fa-spinner"></i></div><div class="k-val">${PEN.filter(x => x.estado === 'en_proceso').length}</div><div class="k-lab">En proceso</div></div>
    <div class="kpi"><div class="k-ico k-red"><i class="fa-solid fa-triangle-exclamation"></i></div><div class="k-val">${PEN.filter(x => x.fecha_limite && new Date(x.fecha_limite) < hoy && x.estado !== 'completado').length}</div><div class="k-lab">Fuera de plazo</div></div>`;

  document.getElementById('kanban').innerHTML = ESTADOS_P.map(st => {
    const items = list.filter(x => x.estado === st);
    return `
    <div class="kcol" data-estado="${st}">
      <div class="kcol-head"><i class="fa-solid ${st === 'completado' ? 'fa-circle-check' : st === 'bloqueado' ? 'fa-ban' : 'fa-circle-dot'}"></i>${cap(st)}<span class="n">${items.length}</span></div>
      ${items.map(x => {
        const ex = fmt.expires(x.fecha_limite);
        return `<div class="kcard" draggable="true" data-id="${x.id}">
          <h5>${esc(x.titulo)}</h5>
          <p>${esc((x.descripcion || 'Sin descripción').slice(0, 90))}</p>
          <div class="kf">
            ${prioBadge(x.prioridad)}
            <span class="badge-soft ${ex.cls}">${esc(ex.txt)}</span>
            <span class="ms-auto">
              ${canWrite() ? `<button class="btn btn-sm p-0 border-0" onclick="abrir('${x.id}')" title="Editar"><i class="fa-solid fa-pen" style="color:#6B7699"></i></button>` : ''}
              ${canWrite() ? `<button class="btn btn-sm p-0 ms-2 border-0" onclick="eliminar('${x.id}')" title="Eliminar"><i class="fa-solid fa-trash" style="color:#d62d42"></i></button>` : ''}
            </span>
          </div>
        </div>`;
      }).join('') || '<p class="empty-sm">Sin tarjetas</p>'}
    </div>`;
  }).join('');

  document.querySelectorAll('.kcard').forEach(c => {
    c.addEventListener('dragstart', () => { dragId = c.dataset.id; c.style.opacity = '.5'; });
    c.addEventListener('dragend', () => { c.style.opacity = '1'; dragId = null; });
  });
  document.querySelectorAll('.kcol').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag'); });
    col.addEventListener('dragleave', () => col.classList.remove('drag'));
    col.addEventListener('drop', async e => {
      e.preventDefault();
      col.classList.remove('drag');
      if (!dragId || !canWrite()) return;
      await mover(dragId, col.dataset.estado);
    });
  });
}

async function mover(id, estado) {
  const x = PEN.find(i => i.id === id);
  if (!x || x.estado === estado) return;
  try {
    await sb.from('pendientes').update({ estado }).eq('id', id).then(ok);
    toast('Pendiente movido a ' + cap(estado));
    await cargar();
  } catch (e) { toastErr(e); }
}

function abrir(id) {
  const f = document.getElementById('formPendiente');
  f.reset();
  document.getElementById('p_id').value = '';
  document.getElementById('mTitle').textContent = 'Nuevo pendiente';
  document.getElementById('p_estado').value = 'pendiente';
  document.getElementById('p_prioridad').value = 'media';
  if (miDivision()) document.getElementById('p_division').value = miDivision();
  if (id) {
    const x = PEN.find(i => i.id === id);
    if (!x) return;
    document.getElementById('mTitle').textContent = 'Editar pendiente';
    document.getElementById('p_id').value = x.id;
    document.getElementById('p_titulo').value = x.titulo || '';
    document.getElementById('p_estado').value = x.estado || 'pendiente';
    document.getElementById('p_prioridad').value = x.prioridad || 'media';
    document.getElementById('p_division').value = x.division_id || '';
    document.getElementById('p_limite').value = x.fecha_limite || '';
    document.getElementById('p_gestion').value = x.gestion_id || '';
    document.getElementById('p_asignado').value = x.asignado_a || '';
    document.getElementById('p_descripcion').value = x.descripcion || '';
  }
  new bootstrap.Modal(document.getElementById('modalPendiente')).show();
}

async function guardar() {
  const id = document.getElementById('p_id').value;
  const gid = document.getElementById('p_gestion').value || null;
  let division = document.getElementById('p_division').value || null;
  if (!division && gid) {
    try {
      const { data } = await sb.from('gestiones').select('division_id').eq('id', gid).maybeSingle();
      if (data) division = data.division_id;
    } catch (e) { }
  }
  const payload = {
    titulo: document.getElementById('p_titulo').value.trim(),
    estado: document.getElementById('p_estado').value,
    prioridad: document.getElementById('p_prioridad').value,
    division_id: division,
    fecha_limite: document.getElementById('p_limite').value || null,
    gestion_id: gid,
    asignado_a: document.getElementById('p_asignado').value || null,
    descripcion: document.getElementById('p_descripcion').value.trim() || null
  };
  if (!payload.titulo) { toast('El título es obligatorio', 'warning'); return; }
  loading(true);
  try {
    if (id) await sb.from('pendientes').update(payload).eq('id', id).then(ok);
    else { payload.created_by = STATE.user.id; await sb.from('pendientes').insert(payload).then(ok); }
    closeModal('#modalPendiente');
    toast(id ? 'Pendiente actualizado' : 'Pendiente creado');
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

async function eliminar(id) {
  if (!await confirmar('¿Eliminar este pendiente?')) return;
  loading(true);
  try {
    await sb.from('pendientes').delete().eq('id', id).then(ok);
    toast('Pendiente eliminado');
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}






