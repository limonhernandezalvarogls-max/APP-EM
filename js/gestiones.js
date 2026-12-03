let GES = [];
const F = { q: '', division: '', agencia: '', tipo: '', estado: '', prioridad: '' };

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('gestiones.html');
  if (!p) return;
  const params = new URLSearchParams(location.search);
  if (params.get('agencia')) F.agencia = params.get('agencia');

  fillSelect('#fDivision', STATE.divisiones, { placeholder: 'Todas las divisiones' });
  fillSelect('#fAgencia', STATE.agencias, { placeholder: 'Todas las agencias' });
  fillSelect('#fTipo', optsOf(TIPOS), { placeholder: 'Todos los tipos' });
  fillSelect('#fEstado', optsOf(ESTADOS), { placeholder: 'Todos los estados' });
  fillSelect('#fPrioridad', optsOf(PRIORIDADES), { placeholder: 'Todas' });

  fillSelect('#g_tipo', optsOf(TIPOS), { placeholder: null });
  fillSelect('#g_estado', optsOf(ESTADOS), { placeholder: null });
  fillSelect('#g_prioridad', optsOf(PRIORIDADES), { placeholder: null });
  fillSelect('#g_division', STATE.divisiones, { placeholder: 'Selecciona división' });
  fillSelect('#g_agencia', STATE.agencias, { placeholder: 'Sin agencia' });
  fillSelect('#g_responsable', STATE.usuarios, { value: 'id', label: 'nombre', placeholder: 'Sin asignar' });

  document.getElementById('fAgencia').value = F.agencia;

  if (!canWrite()) document.getElementById('btnNueva').hidden = true;
  document.getElementById('btnNueva').addEventListener('click', () => abrir(null));
  document.getElementById('btnClear').addEventListener('click', limpiar);
  document.getElementById('btnExport').addEventListener('click', exportar);
  bindForm('#formGestion', guardar);

  const map = { q: 'q', fDivision: 'division', fAgencia: 'agencia', fTipo: 'tipo', fEstado: 'estado', fPrioridad: 'prioridad' };
  Object.entries(map).forEach(([id, key]) => {
    document.getElementById(id).addEventListener(id === 'q' ? 'input' : 'change', e => {
      F[key] = id === 'q' ? e.target.value.toLowerCase() : e.target.value;
      render();
    });
  });
  document.getElementById('g_division').addEventListener('change', cargarAgenciasForm);

  cargar();
});

function cargarAgenciasForm() {
  const div = document.getElementById('g_division').value;
  const list = div ? STATE.agencias.filter(a => a.division_id === div) : STATE.agencias;
  fillSelect('#g_agencia', list, { placeholder: 'Sin agencia' });
}

async function cargar() {
  loading(true);
  try {
    GES = await DB.gestiones();
    render();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

function render() {
  const list = GES.filter(g => {
    const t = [g.codigo, g.titulo, g.agencia_nombre, g.responsable_nombre, g.descripcion].join(' ').toLowerCase();
    return (!F.q || t.includes(F.q))
      && (!F.division || g.division_id === F.division)
      && (!F.agencia || g.agencia_id === F.agencia)
      && (!F.tipo || g.tipo === F.tipo)
      && (!F.estado || g.estado === F.estado)
      && (!F.prioridad || g.prioridad === F.prioridad);
  });

  const abiertas = GES.filter(g => ['abierta', 'en_proceso', 'pendiente'].includes(g.estado)).length;
  const vencidas = GES.filter(g => g.fecha_limite && new Date(g.fecha_limite) < new Date(new Date().toDateString()) && !['resuelta', 'cerrada'].includes(g.estado)).length;
  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="k-ico k-blue"><i class="fa-solid fa-clipboard-list"></i></div><div class="k-val">${GES.length}</div><div class="k-lab">Total gestiones</div></div>
    <div class="kpi"><div class="k-ico k-orange"><i class="fa-solid fa-folder-open"></i></div><div class="k-val">${abiertas}</div><div class="k-lab">En curso</div></div>
    <div class="kpi"><div class="k-ico k-green"><i class="fa-solid fa-circle-check"></i></div><div class="k-val">${GES.length - abiertas}</div><div class="k-lab">Resueltas / cerradas</div></div>
    <div class="kpi"><div class="k-ico k-red"><i class="fa-solid fa-triangle-exclamation"></i></div><div class="k-val">${vencidas}</div><div class="k-lab">Fuera de plazo</div></div>`;

  document.getElementById('tbody').innerHTML = list.map(g => {
    const ex = fmt.expires(g.fecha_limite);
    return `
    <tr>
      <td class="mono">${esc(g.codigo || '—')}</td>
      <td>
        <div class="t-title">${esc(g.titulo)}</div>
        <div class="t-sub">${esc((g.descripcion || '').slice(0, 64))}</div>
      </td>
      <td><div>${esc(g.agencia_nombre || '—')}</div><div class="t-sub">${esc(g.division_nombre || '')}</div></td>
      <td><span class="chip"><i class="fa-solid ${TIPO_ICON[g.tipo] || 'fa-circle'}"></i>${esc(cap(g.tipo))}</span></td>
      <td><button class="btn p-0 border-0 bg-transparent" onclick="cambiarEstado('${g.id}')">${badge(g.estado)}</button></td>
      <td>${prioBadge(g.prioridad)}</td>
      <td><span class="badge-soft ${ex.cls}">${esc(ex.txt)}</span></td>
      <td>${esc(g.responsable_nombre || '—')}</td>
      <td class="text-end">
        ${canWrite() ? `<button class="btn btn-ghost btn-sm" onclick="abrir('${g.id}')" title="Editar"><i class="fa-solid fa-pen"></i></button>` : ''}
        ${isAdmin() ? `<button class="btn btn-ghost btn-sm text-danger" onclick="eliminar('${g.id}')" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : ''}
      </td>
    </tr>`;
  }).join('') || emptyRow(9);

  document.getElementById('btnExport').onclick = exportar;
}

function limpiar() {
  Object.keys(F).forEach(k => F[k] = '');
  ['q', 'fDivision', 'fAgencia', 'fTipo', 'fEstado', 'fPrioridad'].forEach(id => document.getElementById(id).value = '');
  render();
}

function abrir(id) {
  const f = document.getElementById('formGestion');
  f.reset();
  document.getElementById('g_id').value = '';
  document.getElementById('mTitle').textContent = 'Nueva gestión';
  document.getElementById('g_tipo').value = 'incidencia';
  document.getElementById('g_estado').value = 'abierta';
  document.getElementById('g_prioridad').value = 'media';
  document.getElementById('g_fecha').value = new Date().toISOString().slice(0, 10);
  document.getElementById('g_importe').value = 0;
  if (miDivision()) document.getElementById('g_division').value = miDivision();
  cargarAgenciasForm();

  if (id) {
    const g = GES.find(x => x.id === id);
    if (!g) return;
    document.getElementById('mTitle').textContent = 'Editar gestión ' + (g.codigo || '');
    document.getElementById('g_id').value = g.id;
    document.getElementById('g_titulo').value = g.titulo || '';
    document.getElementById('g_tipo').value = g.tipo || 'incidencia';
    document.getElementById('g_estado').value = g.estado || 'abierta';
    document.getElementById('g_prioridad').value = g.prioridad || 'media';
    document.getElementById('g_division').value = g.division_id || '';
    cargarAgenciasForm();
    document.getElementById('g_agencia').value = g.agencia_id || '';
    document.getElementById('g_fecha').value = g.fecha || '';
    document.getElementById('g_limite').value = g.fecha_limite || '';
    document.getElementById('g_importe').value = g.importe || 0;
    document.getElementById('g_responsable').value = g.responsable_id || '';
    document.getElementById('g_descripcion').value = g.descripcion || '';
  }
  new bootstrap.Modal(document.getElementById('modalGestion')).show();
}

async function guardar() {
  const id = document.getElementById('g_id').value;
  const payload = {
    titulo: document.getElementById('g_titulo').value.trim(),
    tipo: document.getElementById('g_tipo').value,
    estado: document.getElementById('g_estado').value,
    prioridad: document.getElementById('g_prioridad').value,
    division_id: document.getElementById('g_division').value || null,
    agencia_id: document.getElementById('g_agencia').value || null,
    fecha: document.getElementById('g_fecha').value || new Date().toISOString().slice(0, 10),
    fecha_limite: document.getElementById('g_limite').value || null,
    importe: Number(document.getElementById('g_importe').value || 0),
    responsable_id: document.getElementById('g_responsable').value || null,
    descripcion: document.getElementById('g_descripcion').value.trim() || null
  };
  if (!payload.titulo) { toast('El título es obligatorio', 'warning'); return; }
  loading(true);
  try {
    if (id) {
      await sb.from('gestiones').update(payload).eq('id', id).then(ok);
    } else {
      payload.created_by = STATE.user.id;
      await sb.from('gestiones').insert(payload).then(ok);
    }
    closeModal('#modalGestion');
    toast(id ? 'Gestión actualizada' : 'Gestión creada');
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

async function cambiarEstado(id) {
  const g = GES.find(x => x.id === id);
  if (!g || !canWrite()) return;
  const { value } = await Swal.fire({
    title: 'Actualizar estado',
    input: 'select',
    inputOptions: Object.fromEntries(ESTADOS.map(e => [e, cap(e)])),
    inputValue: g.estado,
    showCancelButton: true,
    confirmButtonText: 'Guardar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#061AB1',
    cancelButtonColor: '#6B7699'
  });
  if (!value || value === g.estado) return;
  loading(true);
  try {
    await sb.from('gestiones').update({ estado: value }).eq('id', id).then(ok);
    toast('Estado actualizado');
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

async function eliminar(id) {
  if (!await confirmar('¿Eliminar esta gestión y sus pendientes asociados?')) return;
  loading(true);
  try {
    await sb.from('gestiones').delete().eq('id', id).then(ok);
    toast('Gestión eliminada');
    await cargar();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

function exportar() {
  const rows = [['Código', 'Título', 'Tipo', 'División', 'Agencia', 'Estado', 'Prioridad', 'Fecha', 'Límite', 'Responsable', 'Importe']];
  GES.forEach(g => rows.push([g.codigo || '', g.titulo, g.tipo, g.division_nombre || '', g.agencia_nombre || '', g.estado, g.prioridad, g.fecha || '', g.fecha_limite || '', g.responsable_nombre || '', g.importe || 0]));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'gestiones.csv'; a.click();
  URL.revokeObjectURL(url);
  toast('Exportación generada');
}




