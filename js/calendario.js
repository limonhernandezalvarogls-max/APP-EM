let CAL = null;
let EVS = [];

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('calendario.html');
  if (!p) return;

  fillSelect('#ev_division', STATE.divisiones, { placeholder: 'Sin división' });
  fillSelect('#ev_agencia', STATE.agencias, { placeholder: 'Sin agencia' });
  if (!canWrite()) document.getElementById('btnNueva').hidden = true;

  document.getElementById('btnNueva').addEventListener('click', () => abrir(null, null));
  document.getElementById('ev_division').addEventListener('change', () => {
    const d = document.getElementById('ev_division').value;
    fillSelect('#ev_agencia', d ? STATE.agencias.filter(a => a.division_id === d) : STATE.agencias, { placeholder: 'Sin agencia' });
  });
  bindForm('#formEvento', guardar);

  await cargarEventos();
  initCal();
});

async function cargarEventos() {
  try { EVS = await DB.eventos(); } catch (e) { EVS = []; }
}

function toFC(e) {
  const color = e.color || '#061AB1';
  return {
    id: e.id,
    title: e.titulo,
    start: e.inicio,
    end: e.fin || undefined,
    allDay: !!e.todo_el_dia,
    backgroundColor: color,
    borderColor: color,
    textColor: ['#FFD100', '#FFC000'].includes(color) ? '#04107a' : '#fff',
    extendedProps: e
  };
}

function initCal() {
  const el = document.getElementById('calendar');
  CAL = new FullCalendar.Calendar(el, {
    initialView: 'dayGridMonth',
    locale: 'es',
    height: 'auto',
    firstDay: 1,
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,listMonth' },
    buttonText: { today: 'Hoy', month: 'Mes', week: 'Semana', list: 'Lista' },
    events: EVS.map(toFC),
    dateClick: info => { if (canWrite()) abrir(null, info.dateStr); },
    eventClick: info => {
      info.jsEvent.preventDefault();
      const e = info.event.extendedProps;
      if (canWrite()) abrir(e.id);
      else Swal.fire({
        title: e.titulo,
        html: `<p class="mb-1">${esc(e.descripcion || 'Sin descripción')}</p>
               <small class="text-muted">${fmt.dt(e.inicio)} ${e.fin ? '→ ' + fmt.dt(e.fin) : ''}</small>`,
        confirmButtonColor: '#061AB1'
      });
    },
    eventDidMount: info => {
      const e = info.event.extendedProps;
      if (e.agencia_id) {
        const a = STATE.agencias.find(x => x.id === e.agencia_id);
        if (a) info.el.title = a.nombre;
      }
    }
  });
  CAL.render();
}

function abrir(id, fecha) {
  const f = document.getElementById('formEvento');
  f.reset();
  document.getElementById('ev_id').value = '';
  document.getElementById('mTitle').textContent = 'Nuevo evento';
  document.getElementById('ev_color').value = '#061AB1';
  document.getElementById('ev_inicio').value = fmt.dtInput(fecha ? new Date(fecha + 'T09:00') : new Date());
  document.getElementById('ev_fin').value = '';
  fillSelect('#ev_agencia', STATE.agencias, { placeholder: 'Sin agencia' });
  if (miDivision()) document.getElementById('ev_division').value = miDivision();

  if (id) {
    const e = EVS.find(x => x.id === id);
    if (!e) return;
    document.getElementById('mTitle').textContent = 'Editar evento';
    document.getElementById('ev_id').value = e.id;
    document.getElementById('ev_titulo').value = e.titulo || '';
    document.getElementById('ev_tipo').value = e.tipo || 'visita';
    document.getElementById('ev_color').value = e.color || '#061AB1';
    document.getElementById('ev_inicio').value = fmt.dtInput(e.inicio);
    document.getElementById('ev_fin').value = e.fin ? fmt.dtInput(e.fin) : '';
    document.getElementById('ev_division').value = e.division_id || '';
    if (e.division_id) fillSelect('#ev_agencia', STATE.agencias.filter(a => a.division_id === e.division_id), { placeholder: 'Sin agencia' });
    document.getElementById('ev_agencia').value = e.agencia_id || '';
    document.getElementById('ev_descripcion').value = e.descripcion || '';
    document.getElementById('ev_todo').checked = !!e.todo_el_dia;
  }
  new bootstrap.Modal(document.getElementById('modalEvento')).show();
}

async function guardar() {
  const id = document.getElementById('ev_id').value;
  const inicio = document.getElementById('ev_inicio').value;
  const fin = document.getElementById('ev_fin').value;
  if (!inicio) { toast('La fecha de inicio es obligatoria', 'warning'); return; }
  const payload = {
    titulo: document.getElementById('ev_titulo').value.trim(),
    tipo: document.getElementById('ev_tipo').value,
    color: document.getElementById('ev_color').value,
    inicio: new Date(inicio).toISOString(),
    fin: fin ? new Date(fin).toISOString() : null,
    todo_el_dia: document.getElementById('ev_todo').checked,
    division_id: document.getElementById('ev_division').value || null,
    agencia_id: document.getElementById('ev_agencia').value || null,
    descripcion: document.getElementById('ev_descripcion').value.trim() || null
  };
  if (!payload.titulo) { toast('El título es obligatorio', 'warning'); return; }
  loading(true);
  try {
    if (id) await sb.from('eventos').update(payload).eq('id', id).then(ok);
    else { payload.created_by = STATE.user.id; await sb.from('eventos').insert(payload).then(ok); }
    closeModal('#modalEvento');
    toast(id ? 'Evento actualizado' : 'Evento creado');
    await cargarEventos();
    CAL.destroy();
    initCal();
  } catch (e) { toastErr(e); } finally { loading(false); }
}

async function borrarEvento() {
  const id = document.getElementById('ev_id').value;
  if (!id) return;
  if (!await confirmar('¿Eliminar este evento del calendario?')) return;
  loading(true);
  try {
    await sb.from('eventos').delete().eq('id', id).then(ok);
    closeModal('#modalEvento');
    toast('Evento eliminado');
    await cargarEventos();
    CAL.destroy();
    initCal();
  } catch (e) { toastErr(e); } finally { loading(false); }
}





