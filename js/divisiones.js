let ROWS = [];

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('divisiones.html');
  if (!p) return;
  if (isSuper()) {
    document.getElementById('btnNueva').hidden = false;
    document.getElementById('btnNueva').addEventListener('click', () => abrir(null));
  }
  bindForm('#formDivision', guardar);
  cargar();
});

async function cargar() {
  loading(true);
  try {
    const [divisiones, agencias, gestiones] = await Promise.all([DB.divisiones(), DB.agencias(), DB.gestiones()]);
    ROWS = divisiones.map(d => {
      const ags = agencias.filter(a => a.division_id === d.id);
      const ges = gestiones.filter(g => g.division_id === d.id);
      const abiertas = ges.filter(g => ['abierta', 'en_proceso', 'pendiente'].includes(g.estado)).length;
      return {
        ...d,
        n_agencias: ags.length,
        n_activas: ags.filter(a => a.estado === 'activa').length,
        n_gestiones: ges.length,
        n_abiertas: abiertas,
        pct: ges.length ? Math.round(((ges.length - abiertas) / ges.length) * 100) : 0
      };
    });
    render();
  } catch (e) {
    toastErr(e);
  } finally {
    loading(false);
  }
}

function render() {
  const tot = {
    agencias: ROWS.reduce((a, r) => a + r.n_agencias, 0),
    gestiones: ROWS.reduce((a, r) => a + r.n_gestiones, 0),
    abiertas: ROWS.reduce((a, r) => a + r.n_abiertas, 0)
  };
  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="k-ico k-blue"><i class="fa-solid fa-sitemap"></i></div><div class="k-val">${ROWS.length}</div><div class="k-lab">Divisiones activas</div></div>
    <div class="kpi"><div class="k-ico k-blue2"><i class="fa-solid fa-store"></i></div><div class="k-val">${tot.agencias}</div><div class="k-lab">Agencias en red</div></div>
    <div class="kpi"><div class="k-ico k-orange"><i class="fa-solid fa-clipboard-list"></i></div><div class="k-val">${tot.gestiones}</div><div class="k-lab">Gestiones registradas</div></div>
    <div class="kpi"><div class="k-ico k-yellow"><i class="fa-solid fa-folder-open"></i></div><div class="k-val">${tot.abiertas}</div><div class="k-lab">Gestiones abiertas</div></div>`;

  document.getElementById('cards').innerHTML = ROWS.map(r => `
    <div class="div-card" style="--blue:${esc(r.color || '#061AB1')};--x:0">
      <span style="position:absolute;left:0;top:0;bottom:0;width:5px;background:${esc(r.color || '#061AB1')}"></span>
      <div class="d-flex align-items-start">
        <div>
          <h4>${esc(r.nombre)}</h4>
          <div class="meta">${esc(r.codigo)} · ${esc(r.responsable || 'Sin responsable')}</div>
        </div>
        <div class="ms-auto">${r.activo ? '<span class="badge-soft st-activa">Activa</span>' : '<span class="badge-soft st-inactiva">Inactiva</span>'}</div>
      </div>
      <div class="div-stats">
        <div><b>${r.n_agencias}</b><small>Agencias</small></div>
        <div><b>${r.n_gestiones}</b><small>Gestiones</small></div>
        <div><b>${r.n_abiertas}</b><small>Abiertas</small></div>
      </div>
      <div class="bar"><span style="width:${r.pct}%;background:linear-gradient(90deg,${esc(r.color || '#061AB1')},#1B3BEB)"></span></div>
      <div class="meta mt-2">${r.pct}% de gestiones cerradas</div>
    </div>`).join('') || '<p class="empty-sm">Sin divisiones</p>';

  document.getElementById('tbody').innerHTML = ROWS.map(r => `
    <tr>
      <td><div class="t-title">${esc(r.nombre)}</div><div class="t-sub">${r.n_activas} agencias activas</div></td>
      <td><span class="chip">${esc(r.codigo)}</span></td>
      <td>${esc(r.responsable || '—')}</td>
      <td>${r.n_agencias}</td>
      <td>${r.n_gestiones}</td>
      <td>${r.n_abiertas}</td>
      <td>${r.activo ? '<span class="badge-soft st-activa">Activa</span>' : '<span class="badge-soft st-inactiva">Inactiva</span>'}</td>
      <td class="text-end">
        <button class="btn btn-ghost btn-sm" onclick="verAgencias('${r.id}')"><i class="fa-solid fa-store"></i></button>
        ${isSuper() ? `<button class="btn btn-ghost btn-sm" onclick="abrir('${r.id}')"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-ghost btn-sm text-danger" onclick="eliminar('${r.id}')"><i class="fa-solid fa-trash"></i></button>` : ''}
      </td>
    </tr>`).join('') || emptyRow(8);
}

function verAgencias(id) { location.href = 'agencias.html?division=' + id; }

function abrir(id) {
  const m = new bootstrap.Modal(document.getElementById('modalDivision'));
  const f = document.getElementById('formDivision');
  f.reset();
  document.getElementById('d_id').value = '';
  document.getElementById('d_color').value = '#061AB1';
  document.getElementById('d_activo').checked = true;
  if (id) {
    const r = ROWS.find(x => x.id === id);
    if (!r) return;
    document.getElementById('mTitle').textContent = 'Editar división';
    document.getElementById('d_id').value = r.id;
    document.getElementById('d_nombre').value = r.nombre || '';
    document.getElementById('d_codigo').value = r.codigo || '';
    document.getElementById('d_responsable').value = r.responsable || '';
    document.getElementById('d_color').value = r.color || '#061AB1';
    document.getElementById('d_activo').checked = !!r.activo;
  } else {
    document.getElementById('mTitle').textContent = 'Nueva división';
  }
  m.show();
}

async function guardar() {
  const id = document.getElementById('d_id').value;
  const payload = {
    nombre: document.getElementById('d_nombre').value.trim(),
    codigo: document.getElementById('d_codigo').value.trim().toUpperCase(),
    responsable: document.getElementById('d_responsable').value.trim() || null,
    color: document.getElementById('d_color').value,
    activo: document.getElementById('d_activo').checked
  };
  if (!payload.nombre || !payload.codigo) { toast('Nombre y código son obligatorios', 'warning'); return; }
  loading(true);
  try {
    if (id) await sb.from('divisiones').update(payload).eq('id', id).then(ok);
    else await sb.from('divisiones').insert(payload).then(ok);
    closeModal('#modalDivision');
    toast(id ? 'División actualizada' : 'División creada');
    await loadCatalogos(true);
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

async function eliminar(id) {
  if (!await confirmar('La división se eliminará si no tiene agencias asociadas.')) return;
  loading(true);
  try {
    await sb.from('divisiones').delete().eq('id', id).then(ok);
    toast('División eliminada');
    await loadCatalogos(true);
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}



