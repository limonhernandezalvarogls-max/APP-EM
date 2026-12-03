let AG = [];
const FILT = { q: '', division: '', estado: '' };

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('agencias.html');
  if (!p) return;
  const params = new URLSearchParams(location.search);
  if (params.get('division')) FILT.division = params.get('division');

  fillSelect('#fDivision', STATE.divisiones, { placeholder: 'Todas las divisiones' });
  fillSelect('#a_division', STATE.divisiones, { placeholder: 'Selecciona división' });
  document.getElementById('fDivision').value = FILT.division;

  if (!canWrite()) document.getElementById('btnNueva').hidden = true;

  document.getElementById('q').addEventListener('input', e => { FILT.q = e.target.value.toLowerCase(); render(); });
  document.getElementById('fDivision').addEventListener('change', e => { FILT.division = e.target.value; render(); });
  document.getElementById('fEstado').addEventListener('change', e => { FILT.estado = e.target.value; render(); });
  document.getElementById('btnClear').addEventListener('click', () => {
    FILT.q = ''; FILT.division = ''; FILT.estado = '';
    document.getElementById('q').value = '';
    document.getElementById('fDivision').value = '';
    document.getElementById('fEstado').value = '';
    render();
  });
  document.getElementById('btnNueva').addEventListener('click', () => abrir(null));
  document.getElementById('btnExport').addEventListener('click', exportar);
  bindForm('#formAgencia', guardar);
  cargar();
});

async function cargar() {
  loading(true);
  try {
    AG = await DB.agencias();
    render();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

function render() {
  const list = AG.filter(a => {
    const t = [a.nombre, a.codigo, a.ciudad, a.provincia, a.responsable, a.email].join(' ').toLowerCase();
    return (!FILT.q || t.includes(FILT.q))
      && (!FILT.division || a.division_id === FILT.division)
      && (!FILT.estado || a.estado === FILT.estado);
  });

  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="k-ico k-blue"><i class="fa-solid fa-store"></i></div><div class="k-val">${AG.length}</div><div class="k-lab">Agencias totales</div></div>
    <div class="kpi"><div class="k-ico k-green"><i class="fa-solid fa-circle-check"></i></div><div class="k-val">${AG.filter(a => a.estado === 'activa').length}</div><div class="k-lab">Activas</div></div>
    <div class="kpi"><div class="k-ico k-orange"><i class="fa-solid fa-person-digging"></i></div><div class="k-val">${AG.filter(a => a.estado === 'en_apertura').length}</div><div class="k-lab">En apertura</div></div>
    <div class="kpi"><div class="k-ico k-blue2"><i class="fa-solid fa-clipboard-list"></i></div><div class="k-val">${fmt.num(AG.reduce((s, a) => s + Number(a.total_gestiones || 0), 0))}</div><div class="k-lab">Gestiones vinculadas</div></div>`;

  document.getElementById('tbody').innerHTML = list.map(a => `
    <tr>
      <td>
        <div class="t-title">${esc(a.nombre)}</div>
        <div class="t-sub">${esc(a.email || 'Sin email')}</div>
      </td>
      <td><span class="chip">${esc(a.codigo)}</span></td>
      <td>${esc(a.division_nombre || '—')}</td>
      <td>${esc([a.ciudad, a.provincia].filter(Boolean).join(' · ') || '—')}</td>
      <td>${esc(a.responsable || '—')}</td>
      <td><b>${a.total_gestiones || 0}</b></td>
      <td>${badge(a.estado)}</td>
      <td class="text-end">
        <button class="btn btn-ghost btn-sm" onclick="verGestiones('${a.id}')" title="Gestiones"><i class="fa-solid fa-list-check"></i></button>
        ${canWrite() ? `<button class="btn btn-ghost btn-sm" onclick="abrir('${a.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>` : ''}
        ${isAdmin() ? `<button class="btn btn-ghost btn-sm text-danger" onclick="eliminar('${a.id}')" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : ''}
      </td>
    </tr>`).join('') || emptyRow(8);

  document.getElementById('btnExport').onclick = exportar;
}

function verGestiones(id) { location.href = 'gestiones.html?agencia=' + id; }

function abrir(id) {
  const f = document.getElementById('formAgencia');
  f.reset();
  document.getElementById('a_id').value = '';
  document.getElementById('mTitle').textContent = 'Nueva agencia';
  fillSelect('#a_division', STATE.divisiones, { placeholder: 'Selecciona división' });
  if (miDivision()) document.getElementById('a_division').value = miDivision();
  if (id) {
    const a = AG.find(x => x.id === id);
    if (!a) return;
    document.getElementById('mTitle').textContent = 'Editar agencia';
    document.getElementById('a_id').value = a.id;
    document.getElementById('a_nombre').value = a.nombre || '';
    document.getElementById('a_codigo').value = a.codigo || '';
    document.getElementById('a_division').value = a.division_id || '';
    document.getElementById('a_estado').value = a.estado || 'activa';
    document.getElementById('a_responsable').value = a.responsable || '';
    document.getElementById('a_ciudad').value = a.ciudad || '';
    document.getElementById('a_provincia').value = a.provincia || '';
    document.getElementById('a_direccion').value = a.direccion || '';
    document.getElementById('a_telefono').value = a.telefono || '';
    document.getElementById('a_email').value = a.email || '';
  }
  new bootstrap.Modal(document.getElementById('modalAgencia')).show();
}

async function guardar() {
  const id = document.getElementById('a_id').value;
  const payload = {
    nombre: document.getElementById('a_nombre').value.trim(),
    codigo: document.getElementById('a_codigo').value.trim().toUpperCase(),
    division_id: document.getElementById('a_division').value || null,
    estado: document.getElementById('a_estado').value,
    responsable: document.getElementById('a_responsable').value.trim() || null,
    ciudad: document.getElementById('a_ciudad').value.trim() || null,
    provincia: document.getElementById('a_provincia').value.trim() || null,
    direccion: document.getElementById('a_direccion').value.trim() || null,
    telefono: document.getElementById('a_telefono').value.trim() || null,
    email: document.getElementById('a_email').value.trim() || null
  };
  if (!payload.nombre || !payload.codigo || !payload.division_id) { toast('Nombre, código y división son obligatorios', 'warning'); return; }
  loading(true);
  try {
    if (id) await sb.from('agencias').update(payload).eq('id', id).then(ok);
    else await sb.from('agencias').insert(payload).then(ok);
    closeModal('#modalAgencia');
    toast(id ? 'Agencia actualizada' : 'Agencia creada');
    await loadCatalogos(true);
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

async function eliminar(id) {
  if (!await confirmar('¿Eliminar esta agencia? Se perderán las relaciones con gestiones y eventos.')) return;
  loading(true);
  try {
    await sb.from('agencias').delete().eq('id', id).then(ok);
    toast('Agencia eliminada');
    await loadCatalogos(true);
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

function exportar() {
  const rows = [['Nombre', 'Código', 'División', 'Ciudad', 'Provincia', 'Responsable', 'Email', 'Teléfono', 'Estado', 'Gestiones']];
  AG.forEach(a => rows.push([a.nombre, a.codigo, a.division_nombre || '', a.ciudad || '', a.provincia || '', a.responsable || '', a.email || '', a.telefono || '', a.estado, a.total_gestiones || 0]));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'agencias.csv'; a.click();
  URL.revokeObjectURL(url);
  toast('Exportación generada');
}


